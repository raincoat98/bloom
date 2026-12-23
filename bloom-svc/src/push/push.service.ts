import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import * as webpush from 'web-push';
import { config } from '../config';
import { PG_POOL } from '../database/database.module';
import {
  SubscribePushDto,
  TestPushDto,
} from './dto/push.dto';
import {
  evaluateCycle,
  getTodayKst,
} from './cycle-math';

export interface PushSubscriptionRecord {
  id: string;
  user_id: string | null;
  endpoint: string;
  p256dh: string;
  auth: string;
  last_period_date: string | null;
  cycle_length: number | null;
  period_length: number | null;
  notify_period_before: boolean;
  notify_fertile_before: boolean;
  notify_symptom_reminder: boolean;
  period_time: string;
  fertile_time: string;
  symptom_time: string;
  time_zone: string;
  last_notified_period_date: string | null;
  last_notified_fertile_date: string | null;
  last_notified_symptom_date: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  data?: Record<string, unknown>;
}

const reminders = {
  period: {
    title: 'Bloom 🌸',
    body: '생리 시작 2일 전이에요. 따뜻한 차 한 잔 어떠세요? 🌸',
    url: '/',
    tag: 'bloom-period-reminder',
  },
  fertile: {
    title: 'Bloom 🌱',
    body: '내일부터 가임기가 시작돼요 🌱',
    url: '/',
    tag: 'bloom-fertile-reminder',
  },
  symptom: {
    title: 'Bloom ✨',
    body: '오늘 하루 컨디션은 어떠셨나요? 증상을 기록해 보세요 ✨',
    url: '/symptoms',
    tag: 'bloom-symptom-reminder',
  },
};

type DueSubscription = PushSubscriptionRecord & {
  revision: string;
  local_date: string;
  period_due: boolean;
  fertile_due: boolean;
  symptom_due: boolean;
};

@Injectable()
export class PushService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(PushService.name);
  private vapidPublicKey: string = '';
  private vapidPrivateKey: string = '';
  private schedulerTimer: NodeJS.Timeout | null = null;

  constructor(@Inject(PG_POOL) private readonly pool: Pool) {
    this.initVapid();
  }

  private initVapid() {
    if (config.vapidPublicKey && config.vapidPrivateKey) {
      this.vapidPublicKey = config.vapidPublicKey;
      this.vapidPrivateKey = config.vapidPrivateKey;
    } else {
      // 키가 설정되지 않은 경우 자동 생성하여 무설정 환경에서도 즉시 동작하도록 지원
      const generated = webpush.generateVAPIDKeys();
      this.vapidPublicKey = generated.publicKey;
      this.vapidPrivateKey = generated.privateKey;
      this.logger.warn(
        `[push] VAPID keys not configured in environment. Generated dynamic keys. Public key: ${this.vapidPublicKey.slice(0, 16)}...`,
      );
    }

    try {
      webpush.setVapidDetails(
        config.vapidSubject,
        this.vapidPublicKey,
        this.vapidPrivateKey,
      );
      this.logger.log(`[push] VAPID configured successfully`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(`[push] Failed to configure VAPID: ${message}`);
    }
  }

  onApplicationBootstrap() {
    const tick = () => {
      // 서버 시작 시각과 무관하게 매분 경계에 실행하고 같은 분 안에서 한 번 더 확인한다.
      this.schedulerTimer = setTimeout(tick, 30_000 - Date.now() % 30_000);
      this.dispatchScheduled().catch((err) => {
        this.logger.error(`[push] Scheduled dispatch error: ${err.message}`);
      });
    };
    tick();
  }

  onModuleDestroy() {
    if (this.schedulerTimer) {
      clearTimeout(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  getVapidPublicKey(): { publicKey: string } {
    return { publicKey: this.vapidPublicKey };
  }

  async subscribe(
    dto: SubscribePushDto,
    userId: string,
  ): Promise<{ ok: boolean; subscription: Partial<PushSubscriptionRecord> }> {
    const id = randomUUID();
    let lastPeriodDate = dto.cycleInfo?.lastPeriodDate ?? null;
    let cycleLength = dto.cycleInfo?.cycleLength ?? null;
    let periodLength = dto.cycleInfo?.periodLength ?? null;

    // 요청 본문에 주기 정보가 없다면 계정의 최신 주기 조회
    if (!lastPeriodDate || !cycleLength || !periodLength) {
      const { rows } = await this.pool.query<{
        last_period_date: string;
        cycle_length: number;
        period_length: number;
      }>(
        `SELECT to_char(last_period_date, 'YYYY-MM-DD') AS last_period_date, cycle_length, period_length
         FROM cycles
         WHERE user_id = $1
         ORDER BY saved_at DESC
         LIMIT 1`,
        [userId],
      );
      if (rows.length > 0) {
        lastPeriodDate = lastPeriodDate || rows[0].last_period_date;
        cycleLength = cycleLength || rows[0].cycle_length;
        periodLength = periodLength || rows[0].period_length;
      }
    }

    const prefs = dto.preferences;
    if (prefs?.timeZone) {
      // 브라우저와 DB의 시간대 목록이 다를 때 한 기기가 전체 발송을 막지 않게 한다.
      const zone = await this.pool.query('SELECT 1 FROM pg_timezone_names WHERE name = $1', [prefs.timeZone]);
      if (!zone.rowCount) throw new BadRequestException('지원하지 않는 시간대예요.');
    }

    const { rows } = await this.pool.query<PushSubscriptionRecord>(
      `INSERT INTO push_subscriptions (
         id, user_id, endpoint, p256dh, auth,
         last_period_date, cycle_length, period_length,
         notify_period_before, notify_fertile_before, notify_symptom_reminder,
         period_time, fertile_time, symptom_time, time_zone, updated_at
       ) VALUES (
         $1, $2, $3, $4, $5, $6, $7, $8,
         COALESCE($9, true), COALESCE($10, true), COALESCE($11, true),
         COALESCE($12::time, '09:00'), COALESCE($13::time, '09:00'),
         COALESCE($14::time, '20:00'), COALESCE($15, 'Asia/Seoul'), now()
       )
       ON CONFLICT (endpoint) DO UPDATE SET
         user_id = EXCLUDED.user_id,
         p256dh = EXCLUDED.p256dh,
         auth = EXCLUDED.auth,
         last_period_date = COALESCE(EXCLUDED.last_period_date, push_subscriptions.last_period_date),
         cycle_length = COALESCE(EXCLUDED.cycle_length, push_subscriptions.cycle_length),
         period_length = COALESCE(EXCLUDED.period_length, push_subscriptions.period_length),
         notify_period_before = COALESCE($9, push_subscriptions.notify_period_before),
         notify_fertile_before = COALESCE($10, push_subscriptions.notify_fertile_before),
         notify_symptom_reminder = COALESCE($11, push_subscriptions.notify_symptom_reminder),
         period_time = COALESCE($12, push_subscriptions.period_time),
         fertile_time = COALESCE($13, push_subscriptions.fertile_time),
         symptom_time = COALESCE($14, push_subscriptions.symptom_time),
         time_zone = COALESCE($15, push_subscriptions.time_zone),
         updated_at = now()
       RETURNING id, endpoint, notify_period_before, notify_fertile_before, notify_symptom_reminder,
                 to_char(period_time, 'HH24:MI') AS period_time, to_char(fertile_time, 'HH24:MI') AS fertile_time,
                 to_char(symptom_time, 'HH24:MI') AS symptom_time, time_zone,
                 to_char(last_period_date, 'YYYY-MM-DD') AS last_period_date, cycle_length, period_length`,
      [
        id,
        userId,
        dto.endpoint,
        dto.keys.p256dh,
        dto.keys.auth,
        lastPeriodDate,
        cycleLength,
        periodLength,
        prefs?.periodBefore,
        prefs?.fertileBefore,
        prefs?.symptomReminder,
        prefs?.periodTime,
        prefs?.fertileTime,
        prefs?.symptomTime,
        prefs?.timeZone,
      ],
    );

    return { ok: true, subscription: rows[0] };
  }

  async unsubscribe(endpoint: string, userId?: string): Promise<{ ok: boolean }> {
    if (userId) {
      await this.pool.query(
        `DELETE FROM push_subscriptions WHERE endpoint = $1 AND user_id = $2`,
        [endpoint, userId],
      );
    } else {
      await this.pool.query(
        `DELETE FROM push_subscriptions WHERE endpoint = $1`,
        [endpoint],
      );
    }
    return { ok: true };
  }

  async getStatus(
    endpoint: string,
    userId: string,
  ): Promise<{
    subscribed: boolean;
    preferences?: {
      periodBefore: boolean;
      fertileBefore: boolean;
      symptomReminder: boolean;
      periodTime: string;
      fertileTime: string;
      symptomTime: string;
      timeZone: string;
    };
    cycleInfo?: {
      lastPeriodDate?: string;
      cycleLength?: number;
      periodLength?: number;
    };
  }> {
    const { rows } = await this.pool.query<PushSubscriptionRecord>(
      `SELECT endpoint, notify_period_before, notify_fertile_before, notify_symptom_reminder,
              to_char(period_time, 'HH24:MI') AS period_time, to_char(fertile_time, 'HH24:MI') AS fertile_time,
              to_char(symptom_time, 'HH24:MI') AS symptom_time, time_zone,
              to_char(last_period_date, 'YYYY-MM-DD') AS last_period_date, cycle_length, period_length
       FROM push_subscriptions
       WHERE user_id = $1 AND (endpoint = $2 OR $2 = '')
       ORDER BY updated_at DESC
       LIMIT 1`,
      [userId, endpoint],
    );

    if (rows.length === 0) {
      return { subscribed: false };
    }

    const sub = rows[0];
    return {
      subscribed: true,
      preferences: {
        periodBefore: sub.notify_period_before,
        fertileBefore: sub.notify_fertile_before,
        symptomReminder: sub.notify_symptom_reminder,
        periodTime: sub.period_time,
        fertileTime: sub.fertile_time,
        symptomTime: sub.symptom_time,
        timeZone: sub.time_zone,
      },
      cycleInfo: {
        lastPeriodDate: sub.last_period_date || undefined,
        cycleLength: sub.cycle_length || undefined,
        periodLength: sub.period_length || undefined,
      },
    };
  }

  async sendToSubscription(
    endpoint: string,
    p256dh: string,
    auth: string,
    payload: PushPayload,
    ttl = 60,
  ): Promise<boolean> {
    // 테스트 또는 더미 엔드포인트인 경우 네트워크 호출 건너뜀
    if (
      endpoint.startsWith('mock://') ||
      endpoint.includes('example.com') ||
      endpoint.startsWith('test://')
    ) {
      this.logger.log(
        `[push] Simulated push to ${endpoint}: ${payload.title} - ${payload.body}`,
      );
      return true;
    }

    try {
      await webpush.sendNotification(
        {
          endpoint,
          keys: { p256dh, auth },
        },
        JSON.stringify(payload),
        { TTL: ttl, timeout: 10_000 },
      );
      return true;
    } catch (err: unknown) {
      const error = err as { statusCode?: number; message?: string };
      this.logger.warn(
        `[push] Send failed to ${endpoint.slice(0, 30)}... status=${error.statusCode}: ${error.message}`,
      );

      // 404 or 410 = 브라우저에서 구독이 해제되었거나 만료됨
      if (error.statusCode === 404 || error.statusCode === 410) {
        this.logger.log(`[push] Removing expired subscription: ${endpoint}`);
        await this.unsubscribe(endpoint);
      }
      return false;
    }
  }

  async sendTest(
    dto: TestPushDto,
    userId?: string,
  ): Promise<{ ok: boolean; message: string; payload: PushPayload }> {
    const { rows } = await this.pool.query<PushSubscriptionRecord>(
      `SELECT endpoint, p256dh, auth FROM push_subscriptions
       WHERE endpoint = $1 ${userId ? 'AND user_id = $2' : ''} LIMIT 1`,
      userId ? [dto.endpoint, userId] : [dto.endpoint],
    );

    if (rows.length === 0) {
      throw new BadRequestException({
        error: '구독 정보가 없어요. 먼저 알림 권한을 허용해주세요.',
      });
    }

    const sub = rows[0];
    const payload = dto.type === 'custom'
      ? {
          title: dto.title || 'Bloom 🌸',
          body: dto.body || 'Bloom 알림이 성공적으로 연결되었어요!',
          url: dto.url || '/',
          tag: 'bloom-test-notification',
        }
      : reminders[dto.type ?? 'period'];

    await this.sendToSubscription(sub.endpoint, sub.p256dh, sub.auth, payload);

    return {
      ok: true,
      message: '테스트 알림을 발송했어요.',
      payload,
    };
  }

  async dispatchScheduled(userId?: string) {
    const now = new Date();
    const targetDate = getTodayKst();
    const expiresAt = now.getTime() + 60_000 - now.getTime() % 60_000;
    const sent = { period: 0, fertile: 0, symptom: 0 };
    const { rows } = await this.pool.query<DueSubscription>(
      `SELECT s.id, s.xmin::text AS revision, s.endpoint, s.p256dh, s.auth,
              to_char(clock.local_now, 'YYYY-MM-DD') AS local_date,
              to_char(COALESCE(s.last_period_date, c.last_period_date), 'YYYY-MM-DD') AS last_period_date,
              COALESCE(s.cycle_length, c.cycle_length) AS cycle_length,
              to_char(s.last_notified_period_date, 'YYYY-MM-DD') AS last_notified_period_date,
              to_char(s.last_notified_fertile_date, 'YYYY-MM-DD') AS last_notified_fertile_date,
              to_char(s.last_notified_symptom_date, 'YYYY-MM-DD') AS last_notified_symptom_date,
              s.notify_period_before AND s.period_time = clock.local_now::time AS period_due,
              s.notify_fertile_before AND s.fertile_time = clock.local_now::time AS fertile_due,
              s.notify_symptom_reminder AND s.symptom_time = clock.local_now::time
                AND s.last_notified_symptom_date IS DISTINCT FROM clock.local_now::date
                AND NOT EXISTS (SELECT 1 FROM symptom_logs
                                WHERE user_id = s.user_id AND log_date = clock.local_now::date) AS symptom_due
       FROM push_subscriptions s
       CROSS JOIN LATERAL (
         SELECT date_trunc('minute', $1::timestamptz AT TIME ZONE s.time_zone) AS local_now
       ) clock
       LEFT JOIN LATERAL (
         SELECT last_period_date, cycle_length FROM cycles
         WHERE user_id = s.user_id AND (s.last_period_date IS NULL OR s.cycle_length IS NULL)
         ORDER BY saved_at DESC LIMIT 1
       ) c ON true
       WHERE s.user_id IS NOT NULL AND ($2::uuid IS NULL OR s.user_id = $2)
         AND ((s.notify_period_before AND s.period_time = clock.local_now::time)
           OR (s.notify_fertile_before AND s.fertile_time = clock.local_now::time)
           OR (s.notify_symptom_reminder AND s.symptom_time = clock.local_now::time))`,
      [now, userId],
    );

    // 한 기기의 느린 푸시 응답이 다른 기기의 발송을 막지 않도록 동시 요청 수를 제한한다.
    const queue = rows.values();
    const deliver = async () => {
      for (const sub of queue) {
        if (Date.now() >= expiresAt) return;
        const kinds = await this.deliverDue(sub, expiresAt);
        for (const kind of kinds) sent[kind]++;
      }
    };
    await Promise.all(Array.from({ length: Math.min(10, rows.length) }, deliver));
    return { ok: true, targetDate, evaluated: rows.length, sent };
  }

  private async deliverDue(sub: DueSubscription, expiresAt: number) {
    const kinds: (keyof typeof reminders)[] = [];
    let period = sub.last_notified_period_date;
    let fertile = sub.last_notified_fertile_date;
    if ((sub.period_due || sub.fertile_due) && sub.last_period_date && sub.cycle_length) {
      const math = evaluateCycle(sub.last_period_date, sub.cycle_length, sub.local_date);
      if (sub.period_due && math.daysUntilNextPeriod === 2 && period !== math.nextPeriodStart) {
        period = math.nextPeriodStart;
        kinds.push('period');
      }
      if (sub.fertile_due && math.daysUntilFertileWindow === 1 && fertile !== math.fertileWindowStart) {
        fertile = math.fertileWindowStart;
        kinds.push('fertile');
      }
    }
    if (sub.symptom_due) kinds.push('symptom');
    if (!kinds.length) return [];

    // 읽은 버전과 같은 행만 선점한다. 다른 실행이나 설정 변경이 먼저 반영되면 건너뛴다.
    const mark = `UPDATE push_subscriptions
                  SET last_notified_period_date = $1, last_notified_fertile_date = $2,
                      last_notified_symptom_date = $3
                  WHERE id = $4 AND xmin::text = $5 RETURNING xmin::text AS revision`;
    const claim = await this.pool.query<{ revision: string }>(mark, [
      period, fertile, sub.symptom_due ? sub.local_date : sub.last_notified_symptom_date,
      sub.id, sub.revision,
    ]);
    if (!claim.rowCount) return [];

    const payload = kinds.length === 1 ? reminders[kinds[0]] : {
      title: 'Bloom',
      body: kinds.map((kind) => reminders[kind].body).join('\n'),
      tag: 'bloom-combined-reminder',
      url: sub.symptom_due ? '/symptoms' : '/',
    };
    const remaining = expiresAt - Date.now();
    if (remaining > 0 && await this.sendToSubscription(
      sub.endpoint, sub.p256dh, sub.auth, { ...payload, tag: `${payload.tag}-${sub.local_date}` },
      Math.floor(remaining / 1000),
    )) return kinds;

    await this.pool.query(mark, [
      sub.last_notified_period_date, sub.last_notified_fertile_date, sub.last_notified_symptom_date,
      sub.id, claim.rows[0].revision,
    ]);
    return [];
  }
}

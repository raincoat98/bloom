import { Pool } from 'pg';

export function createPool(): Pool {
  // DATABASE_URL 이 있으면 그대로 쓰고, 없으면 libpq 표준 변수(PGHOST/PGUSER/...)를 씁니다.
  // compose 에서 비밀번호를 두 곳에 중복 기재하지 않기 위한 구조입니다.
  const target = process.env.DATABASE_URL
    ? { connectionString: process.env.DATABASE_URL }
    : {
        host: process.env.PGHOST || 'localhost',
        port: Number(process.env.PGPORT || 5432),
        user: process.env.PGUSER || 'bloom',
        password: process.env.PGPASSWORD || 'bloom',
        database: process.env.PGDATABASE || 'bloom',
      };

  const pool = new Pool({
    ...target,
    max: Math.max(1, Number(process.env.PG_POOL_MAX || 10)),
    ...(process.env.DATABASE_SSL === 'true' ? { ssl: { rejectUnauthorized: false } } : {}),
  });

  // 유휴 커넥션이 끊겨도 프로세스가 죽지 않게 처리
  pool.on('error', (err) => {
    console.error(`[db] idle client error: ${err.message}`);
  });

  return pool;
}

export interface Migration {
  version: number;
  sql: string;
}

/**
 * 순서대로 적용되는 스키마 마이그레이션 목록.
 * 이미 적용된 버전은 schema_migrations 로 건너뜁니다. 기존 항목은 절대 수정하지 말고
 * 새 버전을 append 하세요.
 */
export const migrations: Migration[] = [
  {
    version: 1,
    sql: `
      CREATE TABLE users (
        id uuid PRIMARY KEY,
        email text NOT NULL UNIQUE,
        password_hash text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE cycles (
        id text PRIMARY KEY,
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        last_period_date date NOT NULL,
        cycle_length integer NOT NULL,
        period_length integer NOT NULL,
        saved_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        UNIQUE (user_id, last_period_date)
      );

      CREATE INDEX idx_cycles_user_saved ON cycles (user_id, saved_at DESC);
    `,
  },
  {
    version: 2,
    sql: `
      ALTER TABLE cycles
      ADD COLUMN symptoms text[] NOT NULL DEFAULT '{}';
    `,
  },
  {
    version: 3,
    sql: `
      CREATE TABLE symptom_logs (
        id text PRIMARY KEY,
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        log_date date NOT NULL,
        symptoms text[] NOT NULL,
        saved_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL,
        UNIQUE (user_id, log_date)
      );

      INSERT INTO symptom_logs (id, user_id, log_date, symptoms, saved_at, updated_at)
      SELECT id || '-symptoms', user_id, saved_at::date, symptoms, saved_at, updated_at
      FROM (
        SELECT DISTINCT ON (user_id, saved_at::date)
          id, user_id, symptoms, saved_at, updated_at
        FROM cycles
        WHERE cardinality(symptoms) > 0
        ORDER BY user_id, saved_at::date, saved_at DESC
      ) AS latest_daily_symptoms;

      CREATE INDEX idx_symptom_logs_user_date
      ON symptom_logs (user_id, log_date DESC);

      ALTER TABLE cycles DROP COLUMN symptoms;
    `,
  },
  {
    version: 4,
    sql: `
      CREATE TABLE push_subscriptions (
        id text PRIMARY KEY,
        user_id uuid REFERENCES users(id) ON DELETE CASCADE,
        endpoint text NOT NULL UNIQUE,
        p256dh text NOT NULL,
        auth text NOT NULL,
        last_period_date date,
        cycle_length integer,
        period_length integer,
        notify_period_before boolean NOT NULL DEFAULT true,
        notify_fertile_before boolean NOT NULL DEFAULT true,
        notify_symptom_reminder boolean NOT NULL DEFAULT true,
        last_notified_period_date date,
        last_notified_fertile_date date,
        last_notified_symptom_date date,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE INDEX idx_push_subs_user ON push_subscriptions (user_id);
      CREATE INDEX idx_push_subs_endpoint ON push_subscriptions (endpoint);
    `,
  },
  {
    version: 5,
    sql: `
      ALTER TABLE push_subscriptions
        ADD COLUMN period_time time NOT NULL DEFAULT '09:00',
        ADD COLUMN fertile_time time NOT NULL DEFAULT '09:00',
        ADD COLUMN symptom_time time NOT NULL DEFAULT '20:00',
        ADD COLUMN time_zone text NOT NULL DEFAULT 'Asia/Seoul';
    `,
  },
];

export async function migrate(pool: Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version integer PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `);

  const { rows } = await pool.query<{ version: number }>('SELECT version FROM schema_migrations');
  const applied = new Set(rows.map((row) => row.version));

  for (const migration of migrations) {
    if (applied.has(migration.version)) continue;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(migration.sql);
      await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [
        migration.version,
      ]);
      await client.query('COMMIT');
      console.log(`[db] applied migration ${migration.version}`);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
}
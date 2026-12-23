import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  pushApi,
  type PushCycleInfo,
  type PushPreferences,
} from '../lib/api';
import { getAuthToken } from '../lib/token';
import {
  getCurrentPushSubscription,
  getNotificationPermission,
  getSwRegistration,
  isPushSupported,
  registerPushSubscription,
} from '../lib/push';

export type NotificationPreferences = Required<PushPreferences>;

export interface NotificationState {
  isSupported: boolean;
  permission: NotificationPermission | 'unsupported';
  isSubscribed: boolean;
  endpoint: string | null;
  preferences: NotificationPreferences;
  isLoading: boolean;
  syncFailed: boolean;
  error: string | null;
  successMessage: string | null;
  bannerDismissed: boolean;

  init: () => Promise<void>;
  enableNotifications: (cycleInfo?: PushCycleInfo, preferences?: NotificationPreferences) => Promise<boolean>;
  disableNotifications: () => Promise<boolean>;
  updatePreferences: (
    prefs: PushPreferences,
    cycleInfo?: PushCycleInfo,
  ) => Promise<boolean>;
  syncCycle: (cycleInfo: PushCycleInfo) => Promise<void>;
  sendTestPush: (
    type?: 'period' | 'fertile' | 'symptom' | 'custom',
  ) => Promise<boolean>;
  dismissBanner: () => void;
  clearMessages: () => void;
}

const DEFAULT_PREFERENCES: NotificationPreferences = {
  periodBefore: true,
  fertileBefore: true,
  symptomReminder: true,
  periodTime: '09:00',
  fertileTime: '09:00',
  symptomTime: '20:00',
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
};

async function saveSubscription(sub: PushSubscription, cycleInfo?: PushCycleInfo, preferences?: PushPreferences) {
  const keys = sub.toJSON().keys;
  if (!keys?.p256dh || !keys.auth) throw new Error('푸시 암호화 키를 가져오지 못했어요.');
  await pushApi.subscribe({
    endpoint: sub.endpoint,
    keys: { p256dh: keys.p256dh, auth: keys.auth },
    preferences,
    cycleInfo,
  });
}

export const useNotificationStore = create<NotificationState>()(
  persist(
    (set, get) => ({
      isSupported: true,
      permission: 'default',
      isSubscribed: false,
      endpoint: null,
      preferences: DEFAULT_PREFERENCES,
      isLoading: false,
      syncFailed: false,
      error: null,
      successMessage: null,
      bannerDismissed: false,

      init: async () => {
        const supported = isPushSupported();
        const permission = getNotificationPermission();

        const token = getAuthToken();
        const check = supported && permission === 'granted' && !!token;
        set({
          isSupported: supported, permission, isSubscribed: false, endpoint: null,
          isLoading: check, syncFailed: false, error: null, successMessage: null,
        });
        if (!check) return;

        try {
          const sub = await getCurrentPushSubscription();
          if (!sub || getAuthToken() !== token) return;
          const status = await pushApi.getStatus(sub.endpoint);
          if (getAuthToken() !== token || !status.subscribed) return;
          const preferences = { ...DEFAULT_PREFERENCES, ...status.preferences };
          set({ isSubscribed: true, endpoint: sub.endpoint, preferences });
          if (preferences.timeZone !== DEFAULT_PREFERENCES.timeZone) {
            const timeZone = DEFAULT_PREFERENCES.timeZone;
            await saveSubscription(sub, status.cycleInfo, { timeZone });
            if (getAuthToken() === token) set({ preferences: { ...preferences, timeZone } });
          }
        } catch {
          if (getAuthToken() === token) {
            set({ syncFailed: true, error: '알림 설정을 동기화하지 못했어요. 연결을 확인하고 다시 시도해 주세요.' });
          }
        } finally {
          if (getAuthToken() === token) set({ isLoading: false });
        }
      },

      enableNotifications: async (cycleInfo, preferences = get().preferences) => {
        const token = getAuthToken();
        if (!token) {
          set({
            error: '알림 기능은 로그인 후 이용하실 수 있어요.',
          });
          return false;
        }

        if (!isPushSupported()) {
          set({
            error:
              '현재 브라우저에서는 알림을 지원하지 않아요. 모바일에서는 홈 화면에 추가 후 열어주세요.',
          });
          return false;
        }

        set({ isLoading: true, error: null, successMessage: null });

        try {
          // 1. 브라우저 알림 권한 요청
          const permissionResult = await Notification.requestPermission();
          set({ permission: permissionResult });

          if (permissionResult !== 'granted') {
            set({
              isLoading: false,
              error:
                permissionResult === 'denied'
                  ? '알림 권한이 차단되어 있어요. 브라우저 사이트 설정에서 알림을 허용해주세요.'
                  : '알림 권한이 승인되지 않았어요.',
            });
            return false;
          }

          // 2. 서버의 VAPID 공개키 조회
          const { publicKey } = await pushApi.getVapidPublicKey();

          // 3. 브라우저 PushManager 구독 생성
          const sub = await registerPushSubscription(publicKey);
          if (!sub) {
            throw new Error('서비스워커 구독을 생성할 수 없어요.');
          }

          const next = { ...preferences, timeZone: DEFAULT_PREFERENCES.timeZone };
          await saveSubscription(sub, cycleInfo, next);
          set({
            isSubscribed: true,
            endpoint: sub.endpoint,
            preferences: next,
            isLoading: false,
            successMessage: '알림이 켜졌어요.',
          });
          return true;
        } catch {
          set({
            isLoading: false,
            permission: getNotificationPermission(),
            error: '알림을 켜지 못했어요. 기기와 브라우저의 알림 권한, 인터넷 연결을 확인한 뒤 다시 시도해 주세요.',
          });
          return false;
        }
      },

      disableNotifications: async () => {
        set({ isLoading: true, error: null, successMessage: null });
        const endpoint = get().endpoint;

        try {
          if (endpoint) {
            // 서버나 이 브라우저 중 한쪽만 해제돼도 더 이상 전달되지 않는다.
            const [serverRemoved, browserRemoved] = await Promise.all([
              pushApi.unsubscribe(endpoint).then(({ ok }) => ok, () => false),
              getCurrentPushSubscription().then((sub) =>
                sub?.endpoint === endpoint && sub.unsubscribe().catch(() => false),
              ),
            ]);
            if (!serverRemoved && !browserRemoved) {
              set({ isLoading: false, error: '알림을 끄지 못했어요. 연결을 확인하고 다시 시도해 주세요.' });
              return false;
            }
          }

          set({
            isSubscribed: false,
            endpoint: null,
            isLoading: false,
            successMessage: '알림이 꺼졌어요.',
          });
          return true;
        } catch {
          set({ isLoading: false, error: '알림을 끄지 못했어요. 연결을 확인하고 다시 시도해 주세요.' });
          return false;
        }
      },

      updatePreferences: async (prefs, cycleInfo) => {
        const { preferences, isSubscribed, endpoint, isLoading } = get();
        if (isLoading) return false;
        const next = { ...preferences, ...prefs, timeZone: DEFAULT_PREFERENCES.timeZone };
        if (!isSubscribed) {
          set({ preferences: next, error: null });
          return true;
        }
        set({ isLoading: true, error: null, successMessage: null });
        try {
          const sub = await getCurrentPushSubscription();
          if (!sub || sub.endpoint !== endpoint) {
            set({ isSubscribed: false, endpoint: null, error: '구독이 만료됐어요. 알림을 다시 켜 주세요.' });
            return false;
          }
          await saveSubscription(sub, cycleInfo, next);
          set({ preferences: next, successMessage: '알림 설정을 저장했어요.' });
          return true;
        } catch {
          set({ error: '알림 설정을 저장하지 못했어요. 연결을 확인하고 다시 저장해 주세요.' });
          return false;
        } finally {
          set({ isLoading: false });
        }
      },

      syncCycle: async (cycleInfo) => {
        const { isSubscribed, endpoint } = get();
        if (!isSubscribed || !endpoint) return;
        try {
          const sub = await getCurrentPushSubscription();
          if (sub?.endpoint === endpoint && get().endpoint === endpoint) {
            await saveSubscription(sub, cycleInfo);
          }
        } catch {
          // 백그라운드 싱크 실패 무시
        }
      },

      sendTestPush: async (
        type: 'period' | 'fertile' | 'symptom' | 'custom' = 'period',
      ) => {
        const { endpoint, isSubscribed } = get();
        set({ isLoading: true, error: null, successMessage: null });

        if (!isSubscribed || !endpoint) {
          // 구독이 안 되어 있더라도 로컬 알림 권한이 있으면 로컬 알림으로 시연
          if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            const messages = {
              period: {
                title: 'Bloom 🌸',
                body: '생리 시작 2일 전이에요. 따뜻한 차 한 잔 어떠세요? 🌸',
              },
              fertile: {
                title: 'Bloom 🌱',
                body: '내일부터 가임기가 시작돼요 🌱',
              },
              symptom: {
                title: 'Bloom ✨',
                body: '오늘 하루 컨디션은 어떠셨나요? 증상을 기록해 보세요 ✨',
              },
              custom: {
                title: 'Bloom 🌸',
                body: 'Bloom 알림이 성공적으로 연결되었어요!',
              },
            };
            const msg = messages[type];
            try {
              const reg = await getSwRegistration();
              if (reg) {
                await reg.showNotification(msg.title, {
                  body: msg.body,
                  icon: '/pwa-192.png',
                  badge: '/favicon.svg',
                });
              } else {
                new Notification(msg.title, {
                  body: msg.body,
                  icon: '/pwa-192.png',
                });
              }
              set({
                isLoading: false,
                successMessage: '테스트 알림이 전송되었어요!',
              });
              return true;
            } catch {
              // 폴백 실패 시 계속
            }
          }

          set({
            isLoading: false,
            error: '먼저 알림을 켜주세요.',
          });
          return false;
        }

        try {
          await pushApi.sendTest({ endpoint, type });
          set({
            isLoading: false,
            successMessage: '테스트 알림이 전송되었어요! 상단 알림을 확인해 보세요 ✨',
          });
          return true;
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : '테스트 알림 전송에 실패했어요.';
          set({ isLoading: false, error: msg });
          return false;
        }
      },

      dismissBanner: () => {
        set({ bannerDismissed: true });
      },

      clearMessages: () => {
        set({ error: null, successMessage: null });
      },
    }),
    {
      name: 'bloom-notifications',
      merge: (stored, current) => {
        const cache = stored as Partial<NotificationState> | undefined;
        return {
          ...current,
          preferences: { ...DEFAULT_PREFERENCES, ...cache?.preferences, timeZone: DEFAULT_PREFERENCES.timeZone },
          bannerDismissed: cache?.bannerDismissed ?? false,
        };
      },
      partialize: (state) => ({
        preferences: state.preferences,
        bannerDismissed: state.bannerDismissed,
      }),
    },
  ),
);

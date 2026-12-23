import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as ApiModule from '../lib/api';
import { setAuthToken } from '../lib/token';

const mockApi = vi.hoisted(() => ({
  getVapidPublicKey: vi.fn(),
  subscribe: vi.fn(),
  unsubscribe: vi.fn(),
  getStatus: vi.fn(),
  sendTest: vi.fn(),
}));

vi.mock('../lib/api', async () => {
  const actual = await vi.importActual<typeof ApiModule>('../lib/api');
  return {
    ...actual,
    pushApi: mockApi,
  };
});

import { useNotificationStore } from './notificationStore';

beforeEach(() => {
  localStorage.clear();
  setAuthToken('mock-auth-token');
  useNotificationStore.setState({
    isSupported: true,
    permission: 'default',
    isSubscribed: false,
    endpoint: null,
    preferences: {
      periodBefore: true,
      fertileBefore: true,
      symptomReminder: true,
      periodTime: '09:00',
      fertileTime: '09:00',
      symptomTime: '20:00',
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
    isLoading: false,
    error: null,
    successMessage: null,
    bannerDismissed: false,
  });
  vi.clearAllMocks();
});

describe('notificationStore', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('preserves disabled reminders when loading an older local schedule', async () => {
    localStorage.setItem('bloom-notifications', JSON.stringify({
      state: { preferences: { periodBefore: false, symptomReminder: false } }, version: 0,
    }));
    await useNotificationStore.persist.rehydrate();
    expect(useNotificationStore.getState().preferences).toMatchObject({
      periodBefore: false, symptomReminder: false, fertileTime: '09:00', symptomTime: '20:00',
    });
  });

  it('restores the device schedule, keeps failed edits out of the saved times and allows retry', async () => {
    const sub = {
      endpoint: 'https://example.com/device',
      toJSON: () => ({ keys: { p256dh: 'key', auth: 'auth' } }),
    };
    vi.stubGlobal('Notification', { permission: 'granted' });
    vi.stubGlobal('PushManager', {});
    vi.stubGlobal('navigator', {
      serviceWorker: { getRegistration: async () => ({ pushManager: { getSubscription: async () => sub } }) },
    });
    mockApi.getStatus.mockResolvedValueOnce({
      subscribed: true, preferences: { periodTime: '10:32', fertileBefore: false },
    });
    const store = useNotificationStore.getState();
    await store.init();
    mockApi.subscribe.mockRejectedValueOnce(new Error('offline'));
    expect(await store.updatePreferences({ periodTime: '12:15' })).toBe(false);
    expect(useNotificationStore.getState().preferences.periodTime).toBe('10:32');
    expect(useNotificationStore.getState().error).toContain('저장하지 못했어요');
    mockApi.subscribe.mockResolvedValueOnce({ ok: true });
    expect(await store.updatePreferences({ periodTime: '12:15' })).toBe(true);
    const saved = JSON.parse(localStorage.getItem('bloom-notifications') ?? '{}');
    expect(saved.state.preferences).toMatchObject({ periodTime: '12:15', fertileBefore: false });
    expect(mockApi.subscribe.mock.lastCall?.[0].preferences).toEqual(saved.state.preferences);
    mockApi.getStatus.mockResolvedValueOnce({ subscribed: false });
    await store.init();
    expect(useNotificationStore.getState().isSubscribed).toBe(false);
  });

  it('requires login before enabling notifications', async () => {
    setAuthToken(null);
    const success = await useNotificationStore.getState().enableNotifications();

    expect(success).toBe(false);
    expect(useNotificationStore.getState().error).toBe(
      '알림 기능은 로그인 후 이용하실 수 있어요.',
    );
  });

  it('updates preferences and persists to localStorage', async () => {
    await useNotificationStore.getState().updatePreferences({ periodBefore: false });

    expect(useNotificationStore.getState().preferences.periodBefore).toBe(false);
    expect(useNotificationStore.getState().preferences.fertileBefore).toBe(true);

    const stored = JSON.parse(localStorage.getItem('bloom-notifications') ?? '{}');
    expect(stored.state.preferences.periodBefore).toBe(false);
  });

  it('dismisses banner and persists dismissal', () => {
    expect(useNotificationStore.getState().bannerDismissed).toBe(false);

    useNotificationStore.getState().dismissBanner();

    expect(useNotificationStore.getState().bannerDismissed).toBe(true);
    const stored = JSON.parse(localStorage.getItem('bloom-notifications') ?? '{}');
    expect(stored.state.bannerDismissed).toBe(true);
  });

  it('does not report that notifications are off when neither side confirmed removal', async () => {
    useNotificationStore.setState({ isSubscribed: true, endpoint: 'https://example.com/device' });
    mockApi.unsubscribe.mockRejectedValueOnce(new Error('offline'));
    expect(await useNotificationStore.getState().disableNotifications()).toBe(false);
    expect(useNotificationStore.getState().isSubscribed).toBe(true);
    expect(useNotificationStore.getState().error).toContain('끄지 못했어요');
  });

  it('handles disableNotifications cleanly', async () => {
    useNotificationStore.setState({
      isSubscribed: true,
      endpoint: 'https://example.com/sub/123',
    });
    mockApi.unsubscribe.mockResolvedValueOnce({ ok: true });

    const success = await useNotificationStore.getState().disableNotifications();

    expect(success).toBe(true);
    expect(useNotificationStore.getState().isSubscribed).toBe(false);
    expect(useNotificationStore.getState().endpoint).toBeNull();
    expect(mockApi.unsubscribe).toHaveBeenCalledWith('https://example.com/sub/123');
  });

  it('handles test push notification when subscribed', async () => {
    useNotificationStore.setState({
      isSubscribed: true,
      endpoint: 'https://example.com/sub/123',
    });
    mockApi.sendTest.mockResolvedValueOnce({
      ok: true,
      message: '발송 완료',
      payload: {},
    });

    const success = await useNotificationStore.getState().sendTestPush('period');

    expect(success).toBe(true);
    expect(mockApi.sendTest).toHaveBeenCalledWith({
      endpoint: 'https://example.com/sub/123',
      type: 'period',
    });
    expect(useNotificationStore.getState().successMessage).toContain('테스트 알림');
  });

  it('requires subscribing before sending test push when no local permission', async () => {
    useNotificationStore.setState({
      isSubscribed: false,
      endpoint: null,
    });

    const success = await useNotificationStore.getState().sendTestPush('period');

    expect(success).toBe(false);
    expect(useNotificationStore.getState().error).toBe('먼저 알림을 켜주세요.');
  });
});

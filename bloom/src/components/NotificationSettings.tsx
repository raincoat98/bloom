import { useState, type FormEvent } from 'react';
import { Bell, BellRing, Check, Moon, Info } from 'lucide-react';
import { useCycleStore } from '../store/cycleStore';
import { useNotificationStore, type NotificationPreferences } from '../store/notificationStore';
import { useI18n } from '../i18n';

const reminders = [
  { key: 'periodBefore', time: 'periodTime', title: '생리 시작 2일 전 알림', color: 'var(--rose-dot)' },
  { key: 'fertileBefore', time: 'fertileTime', title: '가임기 시작 1일 전 알림', color: 'var(--leaf-dot)' },
  { key: 'symptomReminder', time: 'symptomTime', title: '컨디션 및 증상 기록 리마인더', color: 'var(--iris-dot)' },
] as const;

export default function NotificationSettings() {
  const { t } = useI18n();
  const {
    isSupported, permission, isSubscribed, preferences, isLoading, error, successMessage, syncFailed,
    enableNotifications, disableNotifications, updatePreferences, clearMessages, init,
  } = useNotificationStore();
  const [draft, setDraft] = useState<NotificationPreferences | null>(null);
  const values = draft ?? preferences;
  const times = reminders.filter(({ key }) => values[key]).map(({ time }) => values[time]);
  const night = times.some((time) => time && (time < '07:00' || time >= '22:00'));
  const dirty = reminders.some(({ key, time }) => values[key] !== preferences[key] || values[time] !== preferences[time]);
  const blocked = !isSupported || permission === 'denied';
  const BellIcon = isSubscribed ? BellRing : Bell;

  function change(patch: Partial<NotificationPreferences>) {
    clearMessages();
    setDraft({ ...values, ...patch });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading || blocked || syncFailed || !times.length) return;
    const { lastPeriodDate, cycleLength, periodLength } = useCycleStore.getState();
    const cycleInfo = { lastPeriodDate, cycleLength, periodLength };
    const saved = isSubscribed
      ? await updatePreferences(values, cycleInfo)
      : await enableNotifications(cycleInfo, values);
    if (saved) setDraft(null);
  }

  return (
    <section className="paper" aria-labelledby="reminder-title">
      <div className="flex items-center gap-3">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[var(--hover)] text-[var(--berry)]">
          <BellIcon size={21} aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <h2 id="reminder-title" className="text-lg font-extrabold">{t('주기 알림')}</h2>
            <span className={`text-sm font-bold ${isSubscribed ? 'text-[var(--leaf-ink)]' : 'text-[var(--muted)]'}`}>
              {t(isLoading ? '처리 중' : syncFailed ? '확인 필요' : isSubscribed ? '켜짐' : '꺼짐')}
            </span>
          </div>
          <p className="break-words text-sm text-[var(--muted)]">
            {t('알림 시간대: {zone}', { zone: values.timeZone })}
          </p>
        </div>
        {isSubscribed && (
          <button type="button" className="min-h-11 max-w-[35%] text-sm font-bold text-[var(--berry)] hover:underline disabled:opacity-50"
            disabled={isLoading} onClick={async () => { if (await disableNotifications()) setDraft(null); }}>
            {t('모두 끄기')}
          </button>
        )}
      </div>

      {blocked && (
        <p className="mt-4 text-sm text-[var(--muted)]">
          {isSupported ? t('브라우저에서 알림을 차단했어요. 사이트 설정에서 알림을 허용한 뒤 다시 확인해 주세요.')
            : t('현재 브라우저에서는 알림을 지원하지 않아요. 모바일에서는 홈 화면에 추가 후 열어주세요.')}
          {!isSupported && <span className="mt-1 block">{t('iOS 16.4 이상에서는 Safari 하단 [공유] > [홈 화면에 추가]로 앱을 설치한 후 실행하시면 알림을 받을 수 있어요.')}</span>}
        </p>
      )}
      <form onSubmit={save} aria-busy={isLoading}>
        <fieldset disabled={isLoading || blocked || syncFailed} className="mt-4 min-w-0 divide-y divide-[var(--rule)] border-y border-[var(--rule)]">
          <legend className="sr-only">{t('알림 종류와 시간')}</legend>
          {reminders.map(({ key, time, title, color }) => (
            <div key={key} className="reminder-row">
              <label htmlFor={time} className="flex min-w-0 items-baseline gap-2.5 font-bold">
                <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} />
                <span className="break-keep">
                  {t(title)}
                  {key === 'symptomReminder' && (
                    <span className="mt-0.5 block text-sm font-normal text-[var(--muted)]">{t('오늘 기록이 없을 때만 알려드려요.')}</span>
                  )}
                </span>
              </label>
              <input id={time} type="time" required disabled={!values[key]} value={values[time]}
                onChange={(event) => change({ [time]: event.target.value })} />
              <button type="button" role="switch" aria-checked={values[key]} aria-label={t(title)}
                className="reminder-switch" onClick={() => change({ [key]: !values[key], [time]: values[time] || preferences[time] })}>
                <span aria-hidden="true" />
              </button>
            </div>
          ))}
        </fieldset>
        <div className="mt-4 space-y-2 text-sm text-[var(--muted)]" aria-live="polite">
          {!times.length ? <p>{t('받을 알림을 하나 이상 선택해 주세요.')}</p> : (
            <p>{t('같은 날 같은 시간에 겹치는 알림은 한 번에 보내요.')}</p>
          )}
          {night && <p className="flex items-start gap-2 font-semibold text-[var(--rose-ink)]">
            <Moon className="mt-0.5 shrink-0" size={16} aria-hidden="true" />
            {t('밤 10시부터 아침 7시 사이에도 알림이 울릴 수 있어요.')}
          </p>}
          {successMessage && <p className="flex items-center gap-2 font-semibold text-[var(--leaf-ink)]"><Check size={16} aria-hidden="true" />{t(successMessage)}</p>}
        </div>
        {error && !blocked && <p role="alert" className="mt-3 flex items-start gap-2 text-sm text-[var(--rose-ink)]">
          <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />{t(error)}
        </p>}
        {syncFailed || blocked ? (
          <button type="button" onClick={() => void init()} className="text-link mt-2 min-h-11">{t('다시 확인')}</button>
        ) : (
          <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
            {dirty && <button type="button" disabled={isLoading} className="min-h-11 px-2 text-sm font-bold text-[var(--muted)] hover:underline"
              onClick={() => { setDraft(null); clearMessages(); }}>{t('취소')}</button>}
            <button type="submit" disabled={isLoading || !times.length || (isSubscribed && !dirty)}
              className="min-h-12 flex-1 rounded-[0.875rem] bg-primary-500 px-5 py-3 font-bold text-white enabled:hover:bg-primary-600 enabled:active:scale-[0.98] disabled:bg-[var(--rule)] disabled:text-[var(--muted)] sm:flex-none">
              {isLoading ? t('처리 중') : isSubscribed ? t('알림 설정 저장') : t('이 기기에서 알림 켜기')}
            </button>
          </div>
        )}
      </form>
    </section>
  );
}

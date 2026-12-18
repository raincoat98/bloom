import { format } from 'date-fns';
import { enUS, ja, ko, zhCN } from 'date-fns/locale';
import { Droplet, PencilLine } from 'lucide-react';
import { useI18n } from '../i18n';
import type { CyclePrediction } from '../utils/cycle';
import { useCycleStore } from '../store/cycleStore';

const locales = { en: enUS, ja, ko, zh: zhCN };

export default function ResultCard({ prediction, cycleLength, onEdit }: {
  prediction: CyclePrediction;
  cycleLength: number;
  onEdit?: () => void;
}) {
  const { t, language } = useI18n();
  const startingToday = useCycleStore((state) =>
    !state.history.length && state.lastPeriodDate === format(new Date(), 'yyyy-MM-dd'),
  );
  const { nextPeriodStart, daysUntilNextPeriod, notStartedYet, cycleDay, currentPhase } = prediction;
  return (
    <section className="forecast" aria-labelledby="forecast-label">
      <div className="forecast-copy" aria-live="polite" aria-atomic="true">
        <h2 id="forecast-label">
          <Droplet size={19} fill="currentColor" aria-hidden="true" />
          {t('다음 생리 예정일')}
        </h2>
        <strong className="countdown">D-{daysUntilNextPeriod}</strong>
        <time dateTime={format(nextPeriodStart, 'yyyy-MM-dd')}>
          {format(nextPeriodStart, language === 'ko' ? 'yyyy년 M월 d일 (EEE)' : 'PPP (EEE)', { locale: locales[language] })}
        </time>
      </div>
      <img src="/bloom.svg" width="320" height="280" className="mascot" alt="" />
      <div className="forecast-status">
        <span>{startingToday ? t('오늘 시작 기준') : notStartedYet ? t('시작 전') : t(currentPhase)}</span>
        {!notStartedYet && <b>{t('주기 {day}일째', { day: cycleDay })} / {t('{count}일', { count: cycleLength })}</b>}
        {onEdit ? (
          <button type="button" aria-haspopup="dialog" onClick={onEdit}>
            <PencilLine size={16} aria-hidden="true" />{t('주기 수정')}
          </button>
        ) : (
          <a href="#period-start"><PencilLine size={15} aria-hidden="true" />{t('주기 수정')}</a>
        )}
      </div>
    </section>
  );
}

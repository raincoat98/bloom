import { useMemo, useState } from 'react';
import { DayPicker, type DayProps } from 'react-day-picker';
import { enUS, ja, ko, zhCN } from 'date-fns/locale';
import { differenceInCalendarDays, format, isSameDay, isSameMonth } from 'date-fns';
import { ChevronRight, Droplet, Flower, Info, Sprout } from 'lucide-react';
import { useI18n } from '../i18n';
import type { CyclePrediction } from '../utils/cycle';

const locales = { en: enUS, ja, ko, zh: zhCN };
const flows = [
  { key: 'period', label: '생리 예정', icon: Droplet },
  { key: 'fertile', label: '가임기', icon: Sprout },
  { key: 'ovulation', label: '배란 예정', icon: Flower },
] as const;

export default function CycleCalendar({ prediction, cycleLength, periodLength }: {
  prediction: CyclePrediction;
  cycleLength: number;
  periodLength: number;
}) {
  const { t, language } = useI18n();
  const locale = locales[language];
  const [month, setMonth] = useState(() => new Date());
  const [target, setTarget] = useState<Date>();
  const { nextPeriodStart, nextPeriodEnd, fertileWindowStart, fertileWindowEnd, ovulationDate } = prediction;
  const anchor = nextPeriodStart.getTime();
  const modifiers = useMemo(() => {
    const position = (date: Date) => {
      const diff = differenceInCalendarDays(date, anchor);
      return ((diff % cycleLength) + cycleLength) % cycleLength;
    };
    const ovulation = cycleLength - 14;
    return {
      period: (date: Date) => position(date) < periodLength,
      fertile: (date: Date) => {
        const day = position(date);
        return day >= ovulation - 5 && day <= ovulation + 2;
      },
      ovulation: (date: Date) => position(date) === ovulation,
    };
  }, [anchor, cycleLength, periodLength]);

  const ranges = {
    period: [nextPeriodStart, nextPeriodEnd],
    fertile: [fertileWindowStart, fertileWindowEnd],
    ovulation: [ovulationDate],
  };
  const shortDate = (date: Date) => format(date, language === 'en' ? 'MMM d' : language === 'ko' ? 'M월 d일' : 'M月d日', { locale });
  const days = prediction.daysUntilOvulation;

  function changeMonth(date: Date) {
    setTarget(undefined);
    setMonth(date);
  }

  return (
    <section className="paper month-sheet" aria-label={t('나의 리듬 캘린더')}>
      <div className="relative">
        <DayPicker
          month={month}
          onMonthChange={changeMonth}
          showOutsideDays
          locale={locale}
          className="bloom-calendar bloom-cycle-calendar"
          components={{ Day: CycleDay }}
          modifiers={{ ...modifiers, target: (date) => !!target && isSameDay(date, target) }}
          modifiersClassNames={{ period: 'period', fertile: 'fertile', ovulation: 'ovulation', target: 'target-day' }}
        />
        <button type="button" className="today-link" onClick={() => changeMonth(new Date())}
          disabled={!target && isSameMonth(month, new Date())} title={t('오늘이 속한 달로 이동')}>
          {t('오늘')}
        </button>
      </div>
      <ul className="legend">
        {flows.map(({ key, label }) => <li key={key} className={key}><i />{t(label)}</li>)}
      </ul>
      <ul className="schedule">
        {flows.map(({ key, label, icon: Icon }) => {
          const [start, end] = ranges[key];
          return (
            <li key={key} className={key}>
              <button type="button" onClick={() => {
                setMonth(start);
                setTarget(start);
              }}>
                <span className="flow-icon"><Icon size={18} aria-hidden="true" /></span>
                <span>{t(key === 'period' ? '다음 생리 예정일' : key === 'ovulation' ? '배란 예정일' : label)}</span>
                {key === 'ovulation' && <small>{days === 0 ? t('오늘') : `D${days > 0 ? '-' : '+'}${Math.abs(days)}`}</small>}
                <strong>{shortDate(start)}{end && ` ~ ${shortDate(end)}`}</strong>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
      <details className="calculation-note">
        <summary><Info size={15} aria-hidden="true" />{t('예측일은 참고용이며 피임에 사용할 수 없어요.')}</summary>
        <p>{t('생리 시작 당일(1일차)부터 주기가 시작되며, 28일 주기는 시작일로부터 28일간 유지되고 다음 생리 예정일은 29일째 날이에요.')}</p>
        <p>{t('가임기')}: {t('배란일 5일 전부터 2일 후까지')}</p>
        <p>{t('안전기 (대략)')}: {shortDate(nextPeriodStart)} {t('이후')} ({t('개인차 있음, 참고용')})</p>
      </details>
    </section>
  );
}

function CycleDay({ day, modifiers, children, ...props }: DayProps) {
  const { t, language } = useI18n();
  const label = props['aria-label'] ?? format(day.date, 'PPPP', { locale: locales[language] });
  const states = flows.filter(({ key }) => modifiers[key]).map(({ label }) => t(label));
  return (
    <td {...props} aria-label={[label, ...states].join(', ')}>
      <span className="day-band"><span>{children}</span></span>
    </td>
  );
}

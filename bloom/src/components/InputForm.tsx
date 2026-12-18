import { useEffect, useMemo, useRef, useState } from 'react';
import { format } from 'date-fns';
import { Check, Minus, Plus, RotateCcw } from 'lucide-react';
import { useCycleStore } from '../store/cycleStore';
import { calculateCycleStats } from '../utils/cycle';
import { useI18n } from '../i18n';
import DatePopover from './DatePopover';

export default function InputForm() {
  const { t } = useI18n();
  const {
    lastPeriodDate, cycleLength, periodLength, history,
    setLastPeriodDate, setCycleLength, setPeriodLength, addToHistory,
  } = useCycleStore();
  const stats = useMemo(() => calculateCycleStats(history), [history]);
  const [cycleDraft, setCycleDraft] = useState<number>();
  const [periodDraft, setPeriodDraft] = useState<number>();
  const cycle = cycleDraft ?? cycleLength;
  const period = periodDraft ?? periodLength;
  const changed = cycle !== cycleLength || period !== periodLength;
  const [notice, setNotice] = useState('');
  const resetDialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 2200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  function cancelDraft() {
    setCycleDraft(undefined);
    setPeriodDraft(undefined);
  }

  function applyLengths(nextCycle: number, nextPeriod: number) {
    if (nextCycle !== cycleLength) setCycleLength(nextCycle);
    if (nextPeriod !== periodLength) setPeriodLength(nextPeriod);
    cancelDraft();
    setNotice('평균 주기 설정이 저장되었어요');
  }

  function save() {
    if (changed) applyLengths(cycle, period);
    addToHistory();
    setNotice('이력에 저장되었어요');
  }

  const average = stats.roundedAverageInterval;
  const saved = notice === '이력에 저장되었어요' && !changed;
  return (
    <section id="cycle-input" tabIndex={-1} className="paper cycle-input" aria-labelledby="cycle-title">
      <div className="flex items-center justify-between gap-2">
        <h2 id="cycle-title">{t('생리 주기 계산기')}</h2>
        <button type="button" className="reset-link" onClick={() => resetDialog.current?.showModal()}>
          <RotateCcw size={14} aria-hidden="true" />{t('초기화')}
        </button>
      </div>
      <div className="date-control">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="period-start">{t('마지막 생리 시작일')}</label>
          <button type="button" className="text-link" onClick={() => setLastPeriodDate(format(new Date(), 'yyyy-MM-dd'))}>
            {t('오늘로 설정')}
          </button>
        </div>
        <DatePopover id="period-start" value={lastPeriodDate} onChange={setLastPeriodDate} />
      </div>
      <div className="length-controls">
        <DayStepper label={t('평균 주기')} value={cycle} min={21} max={40} onChange={setCycleDraft}
          decrease={t('주기 1일 감소')} increase={t('주기 1일 증가')} />
        <DayStepper label={t('생리 기간')} value={period} min={2} max={10} onChange={setPeriodDraft}
          decrease={t('기간 1일 감소')} increase={t('기간 1일 증가')} />
      </div>
      {average !== null && (
        <div className="flex flex-wrap items-center justify-between gap-x-2 text-xs text-gray-500 dark:text-stone-400">
          <span>{t('평균 {count}일', { count: stats.averageInterval! })} {t('(직전 주기 {count}일)', { count: stats.previousInterval! })}</span>
          <button type="button" className="text-link" onClick={() => setCycleDraft(Math.min(40, Math.max(21, average)))}>
            {t('실제 기록 평균({count}일) 적용', { count: average })}
          </button>
        </div>
      )}
      {changed && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button type="button" className="reset-link" onClick={cancelDraft}>{t('취소')}</button>
          <button type="button" className="text-link" onClick={() => applyLengths(cycle, period)}>{t('평균 설정 저장')}</button>
        </div>
      )}
      <button type="button" className="save-cycle" onClick={save}>
        {saved ? <Check size={19} /> : <Plus size={19} />}
        {saved ? t(notice) : t('계산하고 기록하기')}
      </button>
      <div role="status" className={saved || !notice ? 'sr-only' : 'text-center text-sm'}>{t(notice)}</div>
      <dialog ref={resetDialog} aria-labelledby="reset-title" className="paper reset-dialog">
        <h2 id="reset-title">{t('기본값으로 초기화할까요?')}</h2>
        <p>{t('평균 주기 길이 {cycle}, 생리 기간 {period}로 다시 설정됩니다.', { cycle: t('{count}일', { count: 28 }), period: t('{count}일', { count: 5 }) })}</p>
        <p>{t('기존에 저장된 주기 이력은 삭제되지 않아요.')}</p>
        <form method="dialog" className="mt-5 grid grid-cols-2 gap-3">
          <button type="submit" className="rounded-xl bg-gray-100 text-sm font-bold dark:bg-stone-700">{t('취소')}</button>
          <button type="submit" className="save-cycle" onClick={() => applyLengths(28, 5)}>{t('초기화하기')}</button>
        </form>
      </dialog>
    </section>
  );
}

interface StepperProps {
  label: string;
  decrease: string;
  increase: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}

function DayStepper({ label, decrease, increase, value, min, max, onChange }: StepperProps) {
  const { t } = useI18n();
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className="stepper">
        <button type="button" aria-label={decrease} disabled={value <= min} onClick={() => onChange(value - 1)}><Minus size={17} /></button>
        <output>{t('{count}일', { count: value })}</output>
        <button type="button" aria-label={increase} disabled={value >= max} onClick={() => onChange(value + 1)}><Plus size={17} /></button>
      </div>
    </fieldset>
  );
}

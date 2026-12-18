import { useState, type CSSProperties } from 'react';
import { format } from 'date-fns';
import SheetDialog from './SheetDialog';
import { AlertCircle, CalendarPlus, Pencil, X } from 'lucide-react';
import type { CycleHistoryEntry } from '../store/cycleStore';
import DatePopover from './DatePopover';
import { useI18n } from '../i18n';

export interface ManualCycleModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialEntry?: CycleHistoryEntry | null;
  defaultCycleLength?: number;
  defaultPeriodLength?: number;
  existingDates?: string[];
  onSubmit: (data: {
    lastPeriodDate: string;
    cycleLength: number;
    periodLength: number;
  }) => void;
}


export default function ManualCycleModal({ isOpen, ...props }: ManualCycleModalProps) {
  if (!isOpen) return null;
  return <CycleEditor key={props.initialEntry?.id} {...props} />;
}

function CycleEditor({
  onClose,
  initialEntry,
  defaultCycleLength = 28,
  defaultPeriodLength = 5,
  existingDates = [],
  onSubmit,
}: Omit<ManualCycleModalProps, 'isOpen'>) {
  const { t } = useI18n();
  const isEdit = Boolean(initialEntry);

  const [date, setDate] = useState<string>(() => initialEntry?.lastPeriodDate ?? format(new Date(), 'yyyy-MM-dd'));
  const [cycleLength, setCycleLength] = useState<number>(
    () => initialEntry?.cycleLength ?? defaultCycleLength,
  );
  const [periodLength, setPeriodLength] = useState<number>(
    () => initialEntry?.periodLength ?? defaultPeriodLength,
  );

  const isDuplicateDate =
    existingDates.includes(date) &&
    (!initialEntry || initialEntry.lastPeriodDate !== date);

  const isUnchanged = Boolean(
    isEdit &&
      initialEntry &&
      date === initialEntry.lastPeriodDate &&
      cycleLength === initialEntry.cycleLength &&
      periodLength === initialEntry.periodLength,
  );

  const isSubmitDisabled = !date || isUnchanged;
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitDisabled) return;
    const clampedCycle = Math.min(120, Math.max(1, cycleLength));
    const clampedPeriod = Math.min(30, Math.max(1, periodLength));
    onSubmit({
      lastPeriodDate: date,
      cycleLength: clampedCycle,
      periodLength: clampedPeriod,
    });
    onClose();
  };


  return (
    <SheetDialog labelledBy="manual-cycle-modal-title" onDismiss={onClose}>
      <div className="cycle-editor">
        <div className="flex items-start justify-between gap-2 border-b border-primary-100/60 pb-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary-50 text-primary-600 ring-1 ring-primary-100 dark:bg-primary-950/70 dark:text-primary-300 dark:ring-primary-800/60">
              {isEdit ? <Pencil size={18} /> : <CalendarPlus size={18} />}
            </div>
            <div className="min-w-0">
              <h3
                id="manual-cycle-modal-title"
                className="font-display text-base font-bold text-gray-900 dark:text-white"
              >
                {isEdit ? t('주기 기록 수정') : t('주기 기록 직접 추가')}
              </h3>
              <p className="text-xs text-gray-500 dark:text-stone-400">
                {isEdit
                  ? t('기존 기록의 시작일과 설정을 수정해요.')
                  : t('과거 생리 시작일을 입력해 통계에 반영하세요.')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="sheet-close"
            aria-label={t('닫기')}
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="manual-date"
                className="text-xs font-semibold text-gray-700 dark:text-stone-300"
              >
                {t('생리 시작일 (1일차)')}
              </label>
              <button
                type="button"
                onClick={() => setDate(format(new Date(), 'yyyy-MM-dd'))}
                className="text-link"
              >
                {t('오늘로 설정')}
              </button>
            </div>
            <DatePopover id="manual-date" value={date} onChange={setDate} />
            <p className="mt-1 text-[11px] text-gray-400 dark:text-stone-500">
              {t('해당 날짜가 생리 시작 당일(1일차)로 등록됩니다.')}
            </p>
          </div>

          {isDuplicateDate && (
            <div className="flex items-start gap-2 rounded-xl bg-amber-50 p-2.5 text-xs text-amber-800 ring-1 ring-amber-200/70 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-800/60">
              <AlertCircle size={15} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                {t('{date} 날짜의 기록이 이미 있어요. 저장하면 해당 기록이 새로운 설정으로 갱신됩니다.', { date })}
              </span>
            </div>
          )}

          <LengthField label={t('주기 길이')} value={cycleLength} onChange={setCycleLength}
            decrease={t('주기 1일 감소')} increase={t('주기 1일 증가')}
            min={21} max={45} standard={28} limit={120} />
          <LengthField label={t('생리 기간')} value={periodLength} onChange={setPeriodLength}
            decrease={t('기간 1일 감소')} increase={t('기간 1일 증가')}
            min={2} max={10} standard={5} limit={30} />
          <div className="sheet-actions flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl bg-gray-100 px-4 py-2.5 text-xs font-semibold text-gray-700 transition hover:bg-gray-200 active:scale-[0.98] dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
            >
              {t('취소')}
            </button>
            <button
              type="submit"
              disabled={isSubmitDisabled}
              className="flex-1 rounded-xl bg-primary-600 px-4 py-2.5 text-xs font-semibold text-white shadow-petal transition hover:bg-primary-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-400 disabled:shadow-none disabled:active:scale-100 dark:disabled:bg-stone-800 dark:disabled:text-stone-600"
            >
              {isEdit ? t('수정 완료') : isDuplicateDate ? t('기록 갱신') : t('기록 추가')}
            </button>
          </div>
        </form>
      </div>
    </SheetDialog>
  );
}

interface LengthFieldProps {
  label: string;
  value: number;
  onChange: (days: number) => void;
  decrease: string;
  increase: string;
  min: number;
  max: number;
  standard: number;
  limit: number;
}

function LengthField({ label, value, onChange, decrease, increase, min, max, standard, limit }: LengthFieldProps) {
  const { t } = useI18n();
  // The slider covers common lengths; the stepper also supports outliers.
  const sliderValue = Math.min(max, Math.max(min, value));
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-1 text-sm font-semibold">
        {label}
        <div className="stepper">
          <button type="button" disabled={value <= 1} aria-label={decrease} onClick={() => onChange(value - 1)}>−</button>
          <output>{t('{count}일', { count: value })}</output>
          <button type="button" disabled={value >= limit} aria-label={increase} onClick={() => onChange(value + 1)}>+</button>
        </div>
      </div>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        value={sliderValue}
        onChange={(event) => onChange(Number(event.target.value))}
        className="bloom-slider"
        style={{ '--fill': `${((sliderValue - min) / (max - min)) * 100}%` } as CSSProperties}
      />
      <div className="flex justify-between text-xs text-gray-500 dark:text-stone-400">
        <span>{t('{count}일', { count: min })}</span>
        <span>{t('{count}일 (표준)', { count: standard })}</span>
        <span>{t('{count}일', { count: max })}</span>
      </div>
    </div>
  );
}

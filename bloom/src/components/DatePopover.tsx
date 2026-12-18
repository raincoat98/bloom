import { useEffect, useRef, useState } from 'react';
import { DayPicker } from 'react-day-picker';
import { enUS, ja, ko, zhCN } from 'date-fns/locale';
import { format } from 'date-fns';
import { Calendar as CalendarIcon } from 'lucide-react';
import { parseLocalDate } from '../utils/cycle';
import { useI18n } from '../i18n';

interface DatePopoverProps {
  id: string;
  value: string;
  onChange: (date: string) => void;
}

export default function DatePopover({ id, value, onChange }: DatePopoverProps) {
  const { t, language } = useI18n();
  const locale = language === 'en' ? enUS : language === 'ja' ? ja : language === 'zh' ? zhCN : ko;
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const selected = value ? parseLocalDate(value) : undefined;
  const [viewMonth, setViewMonth] = useState<Date>(() => selected ?? new Date());

  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        document.getElementById(id)?.focus();
      }
    }
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open, id]);

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => {
          if (!open) {
            setViewMonth(selected ?? new Date());
          }
          setOpen((v) => !v);
        }}
        id={id}
        className="date-trigger"
        aria-expanded={open}
      >
        <span>
          {selected
            ? format(selected, language === 'ko' ? 'yyyy년 M월 d일 (EEE)' : 'PPP (EEE)', { locale })
            : t('날짜 선택')}
        </span>
        <CalendarIcon size={19} aria-hidden="true" />
      </button>

      {open && (
        <div className="date-popover absolute left-0 top-full z-50 mt-2 rounded-2xl shadow-bloom">
          <DayPicker
            mode="single"
            autoFocus
            month={viewMonth}
            onMonthChange={setViewMonth}
            selected={selected}
            onSelect={(date) => {
              if (date) {
                onChange(format(date, 'yyyy-MM-dd'));
                setOpen(false);
                document.getElementById(id)?.focus();
              }
            }}
            locale={locale}
            showOutsideDays
            className="bloom-calendar"
          />
          <div className="mt-3 flex items-center justify-between border-t border-gray-100 dark:border-stone-800 pt-2.5">
            <button
              type="button"
              onClick={() => {
                const todayDate = new Date();
                onChange(format(todayDate, 'yyyy-MM-dd'));
                setViewMonth(todayDate);
                setOpen(false);
              }}
              className="inline-flex items-center gap-1 rounded-full bg-primary-50 px-3 py-1.5 text-xs font-semibold text-primary-700 transition hover:bg-primary-100 active:scale-95 dark:bg-primary-950/80 dark:text-primary-300 dark:ring-1 dark:ring-primary-800/60 dark:hover:bg-primary-900"
            >
              {t('오늘로 선택')}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-full px-2.5 py-1 text-xs font-medium text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-200"
            >
              {t('닫기')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}


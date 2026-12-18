import { useEffect, useRef, useState } from 'react';
import { DayPicker } from 'react-day-picker';
import { enUS, ja, ko, zhCN } from 'date-fns/locale';
import { format } from 'date-fns';
import { Calendar as CalendarIcon } from 'lucide-react';
import { parseLocalDate } from '../utils/cycle';
import { useI18n } from '../i18n';
import { useMobile } from '../hooks/useMobile';
import SheetDialog from './SheetDialog';

interface DatePopoverProps {
  id: string;
  value: string;
  onChange: (date: string) => void;
}

const locales = { en: enUS, ja, ko, zh: zhCN };

export default function DatePopover({ id, value, onChange }: DatePopoverProps) {
  const { t, language } = useI18n();
  const locale = locales[language];
  const mobile = useMobile();
  const [open, setOpen] = useState<'popover' | 'dialog' | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const selected = value ? parseLocalDate(value) : undefined;
  const dialog = mobile || open === 'dialog';

  useEffect(() => {
    if (!open || dialog) return;
    function handleClick(event: PointerEvent) {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(null);
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(null);
        trigger.current?.focus();
      }
    }
    document.addEventListener('pointerdown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open, dialog]);

  function close() {
    setOpen(null);
    if (!dialog) trigger.current?.focus();
  }

  function select(date: Date) {
    onChange(format(date, 'yyyy-MM-dd'));
    close();
  }

  const calendar = open && (
    <>
      <DayPicker
        mode="single"
        required
        autoFocus={!dialog}
        defaultMonth={selected}
        selected={selected}
        onSelect={select}
        locale={locale}
        showOutsideDays
        className="bloom-calendar"
      />
      <div className="date-actions">
        <button type="button" className="text-link" onClick={() => select(new Date())}>{t('오늘로 선택')}</button>
        <button type="button" className="reset-link" onClick={close}>{t('닫기')}</button>
      </div>
    </>
  );

  return (
    <div ref={wrapperRef} className="relative">
      <button
        ref={trigger}
        type="button"
        onClick={(event) => {
          const useDialog = mobile || event.currentTarget.closest('dialog');
          setOpen(open ? null : useDialog ? 'dialog' : 'popover');
        }}
        id={id}
        className="date-trigger"
        aria-expanded={!!open}
        aria-haspopup={dialog ? 'dialog' : undefined}
      >
        <span>
          {selected
            ? format(selected, language === 'ko' ? 'yyyy년 M월 d일 (EEE)' : 'PPP (EEE)', { locale })
            : t('날짜 선택')}
        </span>
        <CalendarIcon size={19} aria-hidden="true" />
      </button>
      {open && (dialog ? (
        <SheetDialog labelledBy={`${id}-title`} onDismiss={close}>
          <h3 className="sr-only" id={`${id}-title`}>{t('날짜 선택')}</h3>
          {calendar}
        </SheetDialog>
      ) : (
        <div className="date-popover absolute left-0 top-full z-50 mt-2 rounded-2xl shadow-bloom">
          {calendar}
        </div>
      ))}
    </div>
  );
}

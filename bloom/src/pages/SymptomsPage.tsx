import { useEffect, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Pencil, Trash2, X } from 'lucide-react';
import DeleteConfirmModal from '../components/DeleteConfirmModal';
import SheetDialog from '../components/SheetDialog';
import SymptomEmoji from '../components/SymptomEmoji';
import SymptomTracker from '../components/SymptomTracker';
import { SYMPTOM_BY_ID, type SymptomId } from '../data/symptoms';
import { useI18n } from '../i18n';
import { useSymptomStore, type SymptomLog } from '../store/symptomStore';
import { parseLocalDate } from '../utils/cycle';

type Dialog =
  | { type: 'delete'; entry: SymptomLog; symptom?: SymptomId }
  | { type: 'switch'; date: string };

export default function SymptomsPage() {
  const { t, language } = useI18n();
  const logs = useSymptomStore((state) => state.logs);
  const logDate = useSymptomStore((state) => state.logDate);
  const setLogDate = useSymptomStore((state) => state.setLogDate);
  const dirty = useSymptomStore((state) => state.changes.length > 0);
  const removeLog = useSymptomStore((state) => state.removeLog);
  const removeSymptomFromLog = useSymptomStore((state) => state.removeSymptomFromLog);
  const [showAll, setShowAll] = useState(false);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [notice, setNotice] = useState('');
  const recent = showAll ? logs : logs.slice(0, 5);
  const dates = new Intl.DateTimeFormat(language, { dateStyle: 'long' });

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 2500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  function editDate(date: string, focus = false) {
    if (date !== logDate) setLogDate(date);
    setNotice('');
    setDialog(null);
    if (focus) {
      const trigger = document.getElementById('symptom-date');
      trigger?.focus({ preventScroll: true });
      trigger?.scrollIntoView({ block: 'start' });
    }
  }

  function requestDate(date: string, focus = false) {
    if (dirty && date !== logDate) setDialog({ type: 'switch', date });
    else editDate(date, focus);
  }

  function confirmDelete() {
    if (dialog?.type !== 'delete') return;
    const { entry, symptom } = dialog;
    if (symptom) {
      removeSymptomFromLog(entry.id, symptom);
      setNotice(t("'{name}' 증상을 삭제했어요.", { name: t(SYMPTOM_BY_ID[symptom].label) }));
    } else {
      removeLog(entry.id);
      setNotice(t('증상 기록을 삭제했어요.'));
    }
    setDialog(null);
  }

  return (
    <>
      <SymptomTracker
        onDateChange={requestDate}
        onDelete={(entry) => setDialog({ type: 'delete', entry })}
        onSaved={setNotice}
      />
      <section className="paper symptom-logs mt-[var(--gap)]" aria-labelledby="recent-symptoms">
        <div className="flex items-center justify-between gap-2">
          <h2 id="recent-symptoms" className="text-xl font-extrabold">{t('최근 증상')}</h2>
          <span className="text-sm font-semibold text-[var(--muted)]">
            {t(language === 'en' && logs.length === 1 ? '{count}건 (단수)' : '{count}건', { count: logs.length })}
          </span>
        </div>
        {!recent.length ? (
          <div className="py-6 text-center">
            <img src="/favicon.svg" width="60" height="60" alt="" className="mx-auto mb-3" />
            <p className="font-bold">{t('아직 기록한 증상이 없어요')}</p>
            <p className="mt-1 text-sm text-[var(--muted)]">{t('위에서 오늘의 증상을 선택하면 여기에 차곡차곡 보여드려요.')}</p>
          </div>
        ) : (
          <ul className="mt-2 divide-y divide-[var(--rule)]">
            {recent.map((entry) => {
              const date = dates.format(parseLocalDate(entry.logDate));
              const active = entry.logDate === logDate;
              return (
                <li key={entry.id} className="py-3 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-x-2">
                    <button type="button" className="symptom-log-date" onClick={() => requestDate(entry.logDate, true)}>
                      <time dateTime={entry.logDate}>{date}</time>
                      {active && <span>{t('선택 중')}</span>}
                    </button>
                    <div className="ml-auto flex items-center gap-3">
                      <button type="button" className="text-link" aria-label={t('{date} 증상 기록 수정', { date })}
                        onClick={() => requestDate(entry.logDate, true)}>
                        <Pencil size={16} aria-hidden="true" />{t('수정')}
                      </button>
                      <button type="button" className="reset-link justify-center" aria-label={t('{date} 증상 기록 전체 삭제', { date })}
                        onClick={() => setDialog({ type: 'delete', entry })}>
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {entry.symptoms.map((id) => {
                      const name = t(SYMPTOM_BY_ID[id].label);
                      return (
                        <button key={id} type="button" className="symptom-tag"
                          aria-label={t('{date} {name} 증상 삭제', { date, name })}
                          onClick={() => setDialog({ type: 'delete', entry, symptom: id })}>
                          <SymptomEmoji symptom={id} className="h-5 w-5" />{name}<X size={14} aria-hidden="true" />
                        </button>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {logs.length > 5 && (
          <button type="button" className="text-link mt-4 w-full justify-center" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
            {showAll ? t('최근 5건만 보기') : t('더보기 ({count}건 더)', { count: logs.length - 5 })}
            {showAll ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        )}
      </section>
      {dialog?.type === 'delete' && (
        <DeleteConfirmModal
          isOpen
          onClose={() => setDialog(null)}
          onConfirm={confirmDelete}
          logDate={dialog.entry.logDate}
          symptoms={dialog.symptom ? [dialog.symptom] : dialog.entry.symptoms}
          isSingleSymptom={!!dialog.symptom}
        />
      )}
      {dialog?.type === 'switch' && (
        <SheetDialog alert labelledBy="discard-title" describedBy="discard-info" onDismiss={() => setDialog(null)}>
          <h3 className="text-lg font-extrabold" id="discard-title">{t('저장하지 않고 날짜를 바꿀까요?')}</h3>
          <p id="discard-info" className="mt-2 text-sm text-[var(--muted)]">{t('지금 바꾼 내용은 사라져요.')}</p>
          <div className="sheet-actions mt-5 flex gap-2">
            <button type="button" className="reset-link flex-1 justify-center" onClick={() => setDialog(null)}>{t('계속 작성')}</button>
            <button type="button" className="save-cycle flex-1" onClick={() => editDate(dialog.date, true)}>{t('날짜 변경')}</button>
          </div>
        </SheetDialog>
      )}
      {notice && <div role="status" className="app-toast"><Check size={16} />{notice}</div>}
    </>
  );
}

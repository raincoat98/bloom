import { addDays, format } from 'date-fns';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { SYMPTOM_BY_ID, SYMPTOM_GROUPS } from '../data/symptoms';
import { useI18n } from '../i18n';
import { getTodayDateString, selectedSymptoms, useSymptomStore } from '../store/symptomStore';
import type { SymptomLog } from '../store/symptomStore';
import { parseLocalDate } from '../utils/cycle';
import DatePopover from './DatePopover';
import SymptomEmoji from './SymptomEmoji';

interface SymptomTrackerProps {
  onDateChange: (date: string) => void;
  onDelete: (entry: SymptomLog) => void;
  onSaved: (message: string) => void;
}

export default function SymptomTracker({ onDateChange, onDelete, onSaved }: SymptomTrackerProps) {
  const { t } = useI18n();
  const logDate = useSymptomStore((state) => state.logDate);
  const entry = useSymptomStore((state) => state.logs.find((log) => log.logDate === state.logDate));
  const changes = useSymptomStore((state) => state.changes);
  const toggleSymptom = useSymptomStore((state) => state.toggleSymptom);
  const discardChanges = useSymptomStore((state) => state.discardChanges);
  const saveLog = useSymptomStore((state) => state.saveLog);
  const remoteStatus = useSymptomStore((state) => state.remoteStatus);
  const selected = selectedSymptoms(entry, changes);
  const dirty = changes.length > 0;
  const today = getTodayDateString();

  function moveDay(offset: number) {
    onDateChange(format(addDays(parseLocalDate(logDate), offset), 'yyyy-MM-dd'));
  }

  function handleSave() {
    if (entry && !selected.length) {
      onDelete(entry);
      return;
    }
    saveLog();
    onSaved(entry ? t('증상 기록을 수정했어요.') : t('증상을 기록했어요'));
  }

  return (
    <section className="paper symptom-tracker" aria-labelledby="symptom-heading">
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <h2 id="symptom-heading" className="text-xl font-extrabold">
          {entry ? t('증상 기록 수정') : t('컨디션 기록')}
        </h2>
        {logDate !== today && (
          <button type="button" className="text-link" onClick={() => onDateChange(today)}>
            {t('오늘로 변경')}
          </button>
        )}
      </div>
      <div className="symptom-date" role="group" aria-label={t('기록 날짜')}>
        <button type="button" aria-label={t('이전 날')} onClick={() => moveDay(-1)}>
          <ChevronLeft size={20} />
        </button>
        <DatePopover id="symptom-date" value={logDate} onChange={onDateChange} />
        <button type="button" aria-label={t('다음 날')} onClick={() => moveDay(1)}>
          <ChevronRight size={20} />
        </button>
      </div>
      <p className="text-sm text-[var(--muted)]">
        {entry ? t('선택한 항목을 다시 누르면 해제돼요.') : t('증상과 기분을 여러 개 고를 수 있어요.')}
      </p>
      {SYMPTOM_GROUPS.map(([group, ids]) => (
        <fieldset key={group} className="symptom-group">
          <legend>{t(group)}</legend>
          <div className="symptom-grid">
            {ids.map((id) => {
              const pressed = selected.includes(id);
              return (
                <button key={id} type="button" aria-pressed={pressed} onClick={() => toggleSymptom(id)}>
                  <SymptomEmoji symptom={id} className="h-8 w-8" />
                  <span>{t(SYMPTOM_BY_ID[id].label)}</span>
                  {pressed && <Check className="symptom-check" size={16} strokeWidth={3} aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
      {remoteStatus === 'error' && (
        <p role="alert" className="mt-4 text-sm text-[var(--berry)]">{t('동기화하지 못했어요. 연결을 확인하고 다시 로그인해 주세요.')}</p>
      )}
      <div className="symptom-actions">
        <span role="status" className="text-sm font-semibold text-[var(--muted)]">
          {t('{count}개 선택', { count: selected.length })}
        </span>
        {dirty && <button type="button" className="reset-link" onClick={discardChanges}>{t('취소')}</button>}
        <button type="button" className="save-cycle" onClick={handleSave} disabled={!dirty}>
          {!entry ? t('증상 기록하기') : !selected.length ? t('기록 삭제') : t('수정 저장')}
        </button>
      </div>
    </section>
  );
}

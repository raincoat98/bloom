import { useEffect, useState } from 'react';
import { addDays, startOfDay } from 'date-fns';
import { useMobile } from '../hooks/useMobile';
import { useI18n } from '../i18n';
import SheetDialog from '../components/SheetDialog';
import CycleCalendar from '../components/CycleCalendar';
import InputForm from '../components/InputForm';
import PhaseGuide from '../components/PhaseGuide';
import ResultCard from '../components/ResultCard';
import { useCycleStore } from '../store/cycleStore';
import { calculateCycle } from '../utils/cycle';

export default function MainPage() {
  const mobile = useMobile();
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState('');
  const [today, setToday] = useState(() => new Date());
  useEffect(() => {
    const midnight = startOfDay(addDays(today, 1)).getTime();
    const timer = window.setTimeout(() => setToday(new Date()), midnight - Date.now());
    function resume() {
      if (document.visibilityState === 'visible') setToday(new Date());
    }
    document.addEventListener('visibilitychange', resume);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [today]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 2200);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const lastPeriodDate = useCycleStore((state) => state.lastPeriodDate);
  const cycleLength = useCycleStore((state) => state.cycleLength);
  const periodLength = useCycleStore((state) => state.periodLength);
  const prediction = calculateCycle(lastPeriodDate, cycleLength, periodLength, today);

  function finishEditing(message = '') {
    setEditing(false);
    setNotice(message);
  }

  return (
    <div className="diary">
      <ResultCard prediction={prediction} cycleLength={cycleLength} onEdit={mobile ? () => {
        setNotice('');
        setEditing(true);
      } : undefined} />
      <CycleCalendar key={`${lastPeriodDate}:${cycleLength}:${periodLength}`} prediction={prediction} cycleLength={cycleLength} periodLength={periodLength} />
      {editing ? (
        <SheetDialog labelledBy="cycle-title" onDismiss={finishEditing}>
          <InputForm onFinish={finishEditing} />
        </SheetDialog>
      ) : !mobile && <InputForm />}
      {notice && <div role="status" className="app-toast">{t(notice)}</div>}
      <PhaseGuide prediction={prediction} />
    </div>
  );
}

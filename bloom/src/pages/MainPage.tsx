import { useEffect, useState } from 'react';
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
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 2200);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const lastPeriodDate = useCycleStore((state) => state.lastPeriodDate);
  const cycleLength = useCycleStore((state) => state.cycleLength);
  const periodLength = useCycleStore((state) => state.periodLength);
  const prediction = calculateCycle(lastPeriodDate, cycleLength, periodLength);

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
      <PhaseGuide />
    </div>
  );
}

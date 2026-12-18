import CycleCalendar from '../components/CycleCalendar';
import InputForm from '../components/InputForm';
import PhaseGuide from '../components/PhaseGuide';
import ResultCard from '../components/ResultCard';
import { useCycleStore } from '../store/cycleStore';
import { calculateCycle } from '../utils/cycle';

export default function MainPage() {
  const lastPeriodDate = useCycleStore((state) => state.lastPeriodDate);
  const cycleLength = useCycleStore((state) => state.cycleLength);
  const periodLength = useCycleStore((state) => state.periodLength);
  const prediction = calculateCycle(lastPeriodDate, cycleLength, periodLength);

  return (
    <div className="diary">
      <ResultCard prediction={prediction} cycleLength={cycleLength} />
      <CycleCalendar key={`${lastPeriodDate}:${cycleLength}:${periodLength}`} prediction={prediction} cycleLength={cycleLength} periodLength={periodLength} />
      <InputForm />
      <PhaseGuide />
    </div>
  );
}

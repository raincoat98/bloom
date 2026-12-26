import { addDays } from 'date-fns';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { useCycleStore } from '../store/cycleStore';
import { parseLocalDate } from '../utils/cycle';
import MainPage from './MainPage';

afterEach(() => vi.useRealTimers());

it.each([
  [0, '월경 기간'],
  [4, '월경 기간'],
  [5, '여포기'],
  [8, '여포기'],
  [9, '가임기'],
  [13, '가임기'],
  [14, '배란 예정일'],
  [15, '황체기'],
  [16, '황체기'],
  [17, '황체기'],
  [27, '황체기'],
  [28, '월경 기간'],
])('shows the correct care label %i days after the start of a 28-day cycle', (offset, label) => {
  const { lastPeriodDate } = useCycleStore.getInitialState();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(addDays(parseLocalDate(lastPeriodDate), offset));

  const html = renderToStaticMarkup(<MainPage />);
  expect(html).toMatch(new RegExp(`오늘의 케어</strong>\\s*<span[^>]*>${label}</span>`));
});

it('shows no phase advice before the entered start date', () => {
  const { lastPeriodDate } = useCycleStore.getInitialState();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(addDays(parseLocalDate(lastPeriodDate), -14));

  const html = renderToStaticMarkup(<MainPage />);
  expect(html).toMatch(/오늘의 케어<\/strong>\s*<p[^>]*>시작 전<\/p>/);
});

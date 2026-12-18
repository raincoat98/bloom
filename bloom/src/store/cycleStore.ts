import { format } from 'date-fns';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { ApiError, cycleApi } from '../lib/api';
import { getAuthToken } from '../lib/token';
import { useNotificationStore } from './notificationStore';
export interface CycleHistoryEntry {
  id: string;
  lastPeriodDate: string;
  cycleLength: number;
  periodLength: number;
  savedAt: string;
}

/** 로그인 상태에서 기록이 서버에 얼마나 반영됐는지 나타내는 상태 */
export type RemoteStatus = 'local' | 'syncing' | 'synced' | 'error';

export interface CycleState {
  lastPeriodDate: string;
  cycleLength: number;
  periodLength: number;
  history: CycleHistoryEntry[];
  remoteStatus: RemoteStatus;
  setLastPeriodDate: (date: string) => void;
  setCycleLength: (days: number) => void;
  setPeriodLength: (days: number) => void;
  setRemoteStatus: (status: RemoteStatus) => void;
  reset: () => void;
  addToHistory: (entry?: Partial<Pick<CycleHistoryEntry, 'lastPeriodDate' | 'cycleLength' | 'periodLength'>>) => CycleHistoryEntry;
  updateHistoryEntry: (
    id: string,
    entry: Pick<CycleHistoryEntry, 'lastPeriodDate' | 'cycleLength' | 'periodLength'>,
  ) => void;
  removeFromHistory: (id: string) => void;
  loadFromHistory: (id: string) => void;
}

const today = () => format(new Date(), 'yyyy-MM-dd');

const createId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

function pushToServer(entry: CycleHistoryEntry) {
  if (!getAuthToken()) return;
  useCycleStore.setState({ remoteStatus: 'syncing' });
  cycleApi
    .upsert(entry)
    .then(() => useCycleStore.setState({ remoteStatus: 'synced' }))
    .catch(() => useCycleStore.setState({ remoteStatus: 'error' }));
}

function removeFromServer(id: string) {
  if (!getAuthToken()) return;
  cycleApi.remove(id).catch((error: unknown) => {
    // 서버에 아직 없는 기록을 지우려 한 경우는 정상 흐름
    if (error instanceof ApiError && error.status === 404) return;
    useCycleStore.setState({ remoteStatus: 'error' });
  });
}

/** 로그인 직후 로컬 기록과 서버 기록을 병합하고, 서버에 없는 기록을 올립니다. */
export async function syncAfterLogin(): Promise<void> {
  const records = await cycleApi.list();
  const { history } = useCycleStore.getState();

  const localByDate = new Map(history.map((entry) => [entry.lastPeriodDate, entry]));
  const serverDates = new Set(records.map((entry) => entry.lastPeriodDate));

  const merged: CycleHistoryEntry[] = records.map((remote) => {
    const local = localByDate.get(remote.lastPeriodDate);
    // 같은 시작일이면 나중에 저장된 쪽이 이긴다 (마지막 수정 기준)
    return local && local.savedAt >= remote.savedAt ? local : remote;
  });
  for (const entry of history) {
    if (!serverDates.has(entry.lastPeriodDate)) merged.push(entry);
  }
  merged.sort((a, b) => (a.lastPeriodDate < b.lastPeriodDate ? 1 : -1));
  const latest = merged[0];
  useCycleStore.setState({
    history: merged,
    lastPeriodDate: latest?.lastPeriodDate ?? today(),
    cycleLength: latest?.cycleLength ?? 28,
    periodLength: latest?.periodLength ?? 5,
  });
  const toUpload = history.filter((entry) => !serverDates.has(entry.lastPeriodDate));
  if (toUpload.length > 0) {
    useCycleStore.setState({ remoteStatus: 'syncing' });
    await Promise.all(toUpload.map((entry) => cycleApi.upsert(entry)));
  }
  useCycleStore.setState({ remoteStatus: 'synced' });
}

export const useCycleStore = create<CycleState>()(
  persist(
    (set, get) => ({
      lastPeriodDate: today(),
      cycleLength: 28,
      periodLength: 5,
      history: [],
      remoteStatus: 'local',
      setLastPeriodDate: (date) => {
        set({ lastPeriodDate: date });
        const { cycleLength, periodLength } = get();
        void useNotificationStore.getState().syncCycle({ lastPeriodDate: date, cycleLength, periodLength });
      },
      setCycleLength: (days) => {
        set({ cycleLength: days });
        const { lastPeriodDate, periodLength } = get();
        void useNotificationStore.getState().syncCycle({ lastPeriodDate, cycleLength: days, periodLength });
      },
      setPeriodLength: (days) => {
        set({ periodLength: days });
        const { lastPeriodDate, cycleLength } = get();
        void useNotificationStore.getState().syncCycle({ lastPeriodDate, cycleLength, periodLength: days });
      },
      setRemoteStatus: (status) => set({ remoteStatus: status }),
      reset: () => {
        const { history } = get();
        const latest = history[0];
        set({
          lastPeriodDate: latest?.lastPeriodDate ?? today(),
          cycleLength: latest?.cycleLength ?? 28,
          periodLength: latest?.periodLength ?? 5,
        });
      },
      addToHistory: (custom) => {
        const current = get();
        const targetDate = custom?.lastPeriodDate ?? current.lastPeriodDate;
        const targetCycleLength = custom?.cycleLength ?? current.cycleLength;
        const targetPeriodLength = custom?.periodLength ?? current.periodLength;

        const existing = current.history.find(
          (item) => item.lastPeriodDate === targetDate,
        );
        const entry: CycleHistoryEntry = {
          id: existing?.id ?? createId(),
          lastPeriodDate: targetDate,
          cycleLength: targetCycleLength,
          periodLength: targetPeriodLength,
          savedAt: new Date().toISOString(),
        };
        const others = existing
          ? current.history.filter((item) => item.id !== existing.id)
          : current.history;
        const newHistory = [entry, ...others].sort((a, b) =>
          a.lastPeriodDate < b.lastPeriodDate ? 1 : -1,
        );
        set({
          history: newHistory,
          lastPeriodDate: newHistory[0].lastPeriodDate,
        });
        pushToServer(entry);
        return entry;
      },
      updateHistoryEntry: (id, data) => {
        const { history } = get();
        const oldEntry = history.find((item) => item.id === id);
        if (!oldEntry) return;

        const dateChanged = oldEntry.lastPeriodDate !== data.lastPeriodDate;
        const conflict = history.find(
          (item) => item.id !== id && item.lastPeriodDate === data.lastPeriodDate,
        );

        const newId = conflict?.id ?? (dateChanged ? createId() : id);
        const updatedEntry: CycleHistoryEntry = {
          id: newId,
          lastPeriodDate: data.lastPeriodDate,
          cycleLength: data.cycleLength,
          periodLength: data.periodLength,
          savedAt: new Date().toISOString(),
        };

        const remaining = history.filter(
          (item) => item.id !== id && item.id !== newId,
        );
        const newHistory = [updatedEntry, ...remaining].sort((a, b) =>
          a.lastPeriodDate < b.lastPeriodDate ? 1 : -1,
        );
        const latest = newHistory[0];

        set({
          history: newHistory,
          lastPeriodDate: latest?.lastPeriodDate ?? today(),
        });

        if (dateChanged) {
          removeFromServer(id);
        }
        pushToServer(updatedEntry);
      },
      removeFromHistory: (id) => {
        const remaining = get().history.filter((entry) => entry.id !== id);
        const latest = remaining[0];
        set({
          history: remaining,
          lastPeriodDate: latest?.lastPeriodDate ?? today(),
          cycleLength: latest?.cycleLength ?? 28,
          periodLength: latest?.periodLength ?? 5,
        });
        removeFromServer(id);
      },
      loadFromHistory: (id) => {
        const entry = get().history.find((item) => item.id === id);
        if (!entry) return;
        set({
          lastPeriodDate: entry.lastPeriodDate,
          cycleLength: entry.cycleLength,
          periodLength: entry.periodLength,
        });
      },
    }),
    {
      name: 'cycle-storage',
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        if (state.history && state.history.length > 0) {
          const sorted = [...state.history].sort((a, b) =>
            a.lastPeriodDate < b.lastPeriodDate ? 1 : -1,
          );
          const latest = sorted[0];
          if (latest) {
            state.lastPeriodDate = latest.lastPeriodDate;
            state.cycleLength = latest.cycleLength;
            state.periodLength = latest.periodLength;
          }
        } else {
          state.lastPeriodDate = today();
        }
      },
      partialize: (state) => ({
        lastPeriodDate: state.lastPeriodDate,
        cycleLength: state.cycleLength,
        periodLength: state.periodLength,
        history: state.history.map(({ id, lastPeriodDate, cycleLength, periodLength, savedAt }) => ({
          id,
          lastPeriodDate,
          cycleLength,
          periodLength,
          savedAt,
        })),
        remoteStatus: 'local' as const,
      }),
    },
  ),
);
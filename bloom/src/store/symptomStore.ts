import { format } from 'date-fns';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SymptomId } from '../data/symptoms';
import { ApiError, symptomApi } from '../lib/api';
import { getAuthToken } from '../lib/token';

export interface SymptomLog {
  id: string;
  logDate: string;
  symptoms: SymptomId[];
  savedAt: string;
}

type RemoteStatus = 'local' | 'syncing' | 'synced' | 'error';

interface SymptomState {
  logDate: string;
  changes: SymptomId[];
  discardChanges: () => void;
  logs: SymptomLog[];
  remoteStatus: RemoteStatus;
  setLogDate: (date: string) => void;
  toggleSymptom: (symptom: SymptomId) => void;
  saveLog: () => void;
  removeLog: (id: string) => void;
  removeSymptomFromLog: (id: string, symptom: SymptomId) => void;
  setRemoteStatus: (status: RemoteStatus) => void;
}

export const getTodayDateString = () => format(new Date(), 'yyyy-MM-dd');

// A pending toggle removes a saved item or adds a new one, without mutating the log.
export function selectedSymptoms(entry: SymptomLog | undefined, changes: SymptomId[]) {
  if (!entry) return changes;
  if (!changes.length) return entry.symptoms;
  return [
    ...entry.symptoms.filter((id) => !changes.includes(id)),
    ...changes.filter((id) => !entry.symptoms.includes(id)),
  ];
}

function replaceLogs(logs: SymptomLog[]) {
  const state = useSymptomStore.getState();
  if (!state.changes.length) {
    useSymptomStore.setState({ logs });
    return;
  }
  // A sync may already have applied some of the pending selections.
  const before = state.logs.find((entry) => entry.logDate === state.logDate);
  const after = logs.find((entry) => entry.logDate === state.logDate);
  const changes = state.changes.filter((id) =>
    !!before?.symptoms.includes(id) === !!after?.symptoms.includes(id),
  );
  useSymptomStore.setState({ logs, changes });
}

const createId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

function pushToServer(entry: SymptomLog) {
  if (!getAuthToken()) return;
  useSymptomStore.setState({ remoteStatus: 'syncing' });
  symptomApi
    .upsert(entry)
    .then(() => useSymptomStore.setState({ remoteStatus: 'synced' }))
    .catch(() => useSymptomStore.setState({ remoteStatus: 'error' }));
}

function removeFromServer(id: string) {
  if (!getAuthToken()) return;
  symptomApi.remove(id).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 404) return;
    useSymptomStore.setState({ remoteStatus: 'error' });
  });
}

export async function syncSymptomsAfterLogin(): Promise<void> {
  const records = await symptomApi.list();
  const { logs } = useSymptomStore.getState();
  const localByDate = new Map(logs.map((entry) => [entry.logDate, entry]));
  const serverByDate = new Map(records.map((entry) => [entry.logDate, entry]));

  const merged: SymptomLog[] = records.map((remote) => {
    const local = localByDate.get(remote.logDate);
    return local && local.savedAt >= remote.savedAt ? local : remote;
  });
  for (const entry of logs) {
    if (!serverByDate.has(entry.logDate)) merged.push(entry);
  }
  merged.sort((a, b) => (a.logDate < b.logDate ? 1 : -1));
  replaceLogs(merged);

  const toUpload = logs.filter((entry) => {
    const remote = serverByDate.get(entry.logDate);
    return !remote || entry.savedAt > remote.savedAt;
  });
  if (toUpload.length > 0) {
    useSymptomStore.setState({ remoteStatus: 'syncing' });
    await Promise.all(toUpload.map((entry) => symptomApi.upsert(entry)));
  }
  useSymptomStore.setState({ remoteStatus: 'synced' });
}

export function migrateLegacyLocalSymptoms(): void {
  if (typeof localStorage === 'undefined') return;
  const marker = 'symptom-storage-migrated-v1';
  if (localStorage.getItem(marker)) return;

  try {
    const stored = JSON.parse(localStorage.getItem('cycle-storage') ?? 'null') as {
      state?: { history?: Array<Partial<SymptomLog> & { savedAt?: string }> };
    } | null;
    const legacyEntries = stored?.state?.history ?? [];
    const logsByDate = new Map(
      useSymptomStore.getState().logs.map((entry) => [entry.logDate, entry]),
    );

    for (const entry of legacyEntries) {
      if (!entry.id || !entry.savedAt || !entry.symptoms?.length) continue;
      const logDate = entry.savedAt.slice(0, 10);
      const existing = logsByDate.get(logDate);
      if (existing && existing.savedAt >= entry.savedAt) continue;
      logsByDate.set(logDate, {
        id: `${entry.id}-symptoms`,
        logDate,
        symptoms: entry.symptoms,
        savedAt: entry.savedAt,
      });
    }

    const logs = [...logsByDate.values()].sort((a, b) =>
      a.logDate < b.logDate ? 1 : -1,
    );
    replaceLogs(logs);
  } catch {
    // 손상된 이전 저장값은 건너뛰고 새 증상 기록을 시작합니다.
  } finally {
    localStorage.setItem(marker, '1');
  }
}

export const useSymptomStore = create<SymptomState>()(
  persist(
    (set, get) => ({
      logDate: getTodayDateString(),
      changes: [],
      logs: [],
      remoteStatus: 'local',
      setLogDate: (date) => {
        if (date !== get().logDate) set({ logDate: date, changes: [] });
      },
      discardChanges: () => set({ changes: [] }),
      toggleSymptom: (symptom) => {
        const { changes } = get();
        set({
          changes: changes.includes(symptom)
            ? changes.filter((item) => item !== symptom)
            : [...changes, symptom],
        });
      },
      saveLog: () => {
        const { logDate, changes, logs } = get();
        if (!changes.length) return;
        const existing = logs.find((entry) => entry.logDate === logDate);
        const symptoms = selectedSymptoms(existing, changes);
        if (!symptoms.length) return; // Deleting the day requires confirmation.
        const entry: SymptomLog = {
          id: existing?.id ?? createId(),
          logDate,
          symptoms,
          savedAt: new Date().toISOString(),
        };
        const updatedLogs = existing
          ? logs.map((log) => log === existing ? entry : log)
          : [entry, ...logs].sort((a, b) => b.logDate.localeCompare(a.logDate));
        set({ logs: updatedLogs, changes: [] });
        pushToServer(entry);
      },
      removeLog: (id) => {
        const { logs, logDate, changes } = get();
        set({
          logs: logs.filter((entry) => entry.id !== id),
          changes: logs.some((entry) => entry.id === id && entry.logDate === logDate) ? [] : changes,
        });
        removeFromServer(id);
      },
      removeSymptomFromLog: (id, symptom) => {
        const { logs } = get();
        const target = logs.find((entry) => entry.id === id);
        if (!target) return;
        const remaining = target.symptoms.filter((item) => item !== symptom);
        if (remaining.length === 0) {
          replaceLogs(logs.filter((entry) => entry.id !== id));
          removeFromServer(id);
        } else {
          const updated: SymptomLog = {
            ...target,
            symptoms: remaining,
            savedAt: new Date().toISOString(),
          };
          const updatedLogs = logs.map((entry) =>
            entry.id === id ? updated : entry,
          );
          replaceLogs(updatedLogs);
          pushToServer(updated);
        }
      },
      setRemoteStatus: (status) => set({ remoteStatus: status }),
    }),
    {
      name: 'symptom-storage',
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        state.logDate = getTodayDateString();
        state.changes = [];
      },
      partialize: (state) => ({
        logs: state.logs,
        remoteStatus: 'local' as const,
      }),
    },
  ),
);

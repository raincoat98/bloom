import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as ApiModule from '../lib/api';
import { setAuthToken } from '../lib/token';
import type { SymptomLog } from './symptomStore';
import { selectedSymptoms, syncSymptomsAfterLogin, useSymptomStore } from './symptomStore';

const mockApi = vi.hoisted(() => ({
  list: vi.fn().mockResolvedValue([]),
  upsert: vi.fn().mockResolvedValue({ record: null }),
  remove: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../lib/api', async () => {
  const actual = await vi.importActual<typeof ApiModule>('../lib/api');
  return {
    ...actual,
    symptomApi: mockApi,
  };
});

beforeEach(() => {
  localStorage.clear();
  setAuthToken('mock-auth-token');
  useSymptomStore.setState({
    logDate: '2026-10-16',
    changes: [],
    logs: [],
    remoteStatus: 'local',
  });
  vi.clearAllMocks();
});

describe('symptomStore', () => {
  it('toggles symptoms on and off for the active date', () => {
    const store = useSymptomStore.getState();
    store.toggleSymptom('headache');
    store.toggleSymptom('fatigue');
    store.toggleSymptom('headache');
    expect(useSymptomStore.getState().changes).toEqual(['fatigue']);
  });

  const original: SymptomLog = {
    id: 'log-1', logDate: '2026-10-16', symptoms: ['backache', 'calm'],
    savedAt: '2026-10-16T08:00:00.000Z',
  };

  it('replaces saved symptoms in one update and leaves other dates alone', () => {
    const other = { ...original, id: 'log-2', logDate: '2026-10-15' };
    useSymptomStore.setState({ logs: [original, other] });
    const store = useSymptomStore.getState();
    store.toggleSymptom('backache');
    store.toggleSymptom('dizziness');
    store.toggleSymptom('anxiety');
    expect(useSymptomStore.getState().logs[0].symptoms).toEqual(['backache', 'calm']);
    store.saveLog();
    const updated = { ...original, symptoms: ['calm', 'dizziness', 'anxiety'], savedAt: expect.any(String) };
    expect(useSymptomStore.getState().logs).toEqual([updated, other]);
    expect(mockApi.upsert).toHaveBeenCalledExactlyOnceWith(updated);
  });

  it('restores saved choices on cancel and never silently deletes the last selection', () => {
    useSymptomStore.setState({ logs: [original] });
    const store = useSymptomStore.getState();
    store.toggleSymptom('calm');
    store.toggleSymptom('backache');
    expect(selectedSymptoms(original, useSymptomStore.getState().changes)).toEqual([]);
    store.saveLog();
    store.discardChanges();
    expect(selectedSymptoms(original, useSymptomStore.getState().changes)).toEqual(['backache', 'calm']);
    expect(useSymptomStore.getState().logs).toEqual([original]);
    expect(mockApi.upsert).not.toHaveBeenCalled();
    expect(mockApi.remove).not.toHaveBeenCalled();
  });

  it('does not reverse a pending choice that arrived during login', async () => {
    mockApi.list.mockResolvedValueOnce([{ ...original, symptoms: ['dizziness', 'calm'] }]);
    const store = useSymptomStore.getState();
    store.toggleSymptom('dizziness');
    store.toggleSymptom('insomnia');
    await syncSymptomsAfterLogin();
    store.saveLog();
    expect(useSymptomStore.getState().logs[0].symptoms).toEqual(['dizziness', 'calm', 'insomnia']);
  });

  it('merges new symptoms into existing log on the same date and resets selection', () => {
    useSymptomStore.setState({
      logDate: '2026-10-16',
      changes: ['headache'],
      logs: [
        {
          id: 'log-1',
          logDate: '2026-10-16',
          symptoms: ['backache'],
          savedAt: '2026-10-16T08:00:00.000Z',
        },
      ],
    });

    useSymptomStore.getState().saveLog();

    const state = useSymptomStore.getState();
    expect(state.changes).toEqual([]);
    expect(state.logs).toHaveLength(1);
    expect(state.logs[0].id).toBe('log-1');
    expect(state.logs[0].symptoms).toEqual(['backache', 'headache']);
    expect(mockApi.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'log-1',
        logDate: '2026-10-16',
        symptoms: ['backache', 'headache'],
      }),
    );
  });

  it('creates a new log when recording on a date with no existing records', () => {
    useSymptomStore.setState({
      logDate: '2026-10-15',
      changes: ['cramps', 'bloating'],
      logs: [],
    });

    useSymptomStore.getState().saveLog();

    const state = useSymptomStore.getState();
    expect(state.changes).toEqual([]);
    expect(state.logs).toHaveLength(1);
    expect(state.logs[0].logDate).toBe('2026-10-15');
    expect(state.logs[0].symptoms).toEqual(['cramps', 'bloating']);
  });

  it('resets uncommitted symptoms when date changes', () => {
    useSymptomStore.setState({
      logDate: '2026-10-16',
      changes: ['headache'],
    });

    useSymptomStore.getState().setLogDate('2026-10-14');

    expect(useSymptomStore.getState().logDate).toBe('2026-10-14');
    expect(useSymptomStore.getState().changes).toEqual([]);
  });

  it('removes an entire log and re-enables its symptoms for that date', () => {
    useSymptomStore.setState({
      logDate: '2026-10-14',
      logs: [
        {
          id: 'log-1',
          logDate: '2026-10-14',
          symptoms: ['backache'],
          savedAt: new Date().toISOString(),
        },
      ],
    });

    useSymptomStore.getState().removeLog('log-1');

    expect(useSymptomStore.getState().logs).toHaveLength(0);
    expect(mockApi.remove).toHaveBeenCalledWith('log-1');

    // backache can now be toggled again
    useSymptomStore.getState().toggleSymptom('backache');
    expect(useSymptomStore.getState().changes).toEqual(['backache']);
  });

  it('removes a single symptom from a log entry with multiple symptoms', () => {
    useSymptomStore.setState({
      logDate: '2026-10-14',
      logs: [
        {
          id: 'log-1',
          logDate: '2026-10-14',
          symptoms: ['backache', 'fatigue'],
          savedAt: new Date().toISOString(),
        },
      ],
    });

    useSymptomStore.getState().removeSymptomFromLog('log-1', 'backache');

    const state = useSymptomStore.getState();
    expect(state.logs).toHaveLength(1);
    expect(state.logs[0].symptoms).toEqual(['fatigue']);
    expect(mockApi.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'log-1',
        symptoms: ['fatigue'],
      }),
    );

    // backache can now be selected again
    state.toggleSymptom('backache');
    state.toggleSymptom('fatigue');
    state.saveLog();
    expect(useSymptomStore.getState().logs[0].symptoms).toEqual(['backache']);
  });

  it('deletes the entire log if the last symptom is removed', () => {
    useSymptomStore.setState({
      logDate: '2026-10-14',
      logs: [
        {
          id: 'log-1',
          logDate: '2026-10-14',
          symptoms: ['backache'],
          savedAt: new Date().toISOString(),
        },
      ],
    });

    useSymptomStore.getState().removeSymptomFromLog('log-1', 'backache');

    expect(useSymptomStore.getState().logs).toHaveLength(0);
    expect(mockApi.remove).toHaveBeenCalledWith('log-1');
  });
});

import { useEffect, useLayoutEffect } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { CalendarHeart, HeartPulse, NotebookText, Settings } from 'lucide-react';
import { usePageMeta } from './hooks/usePageMeta';
import AccountPanel from './components/AccountPanel';
import AboutPage from './pages/AboutPage';
import HistoryPage from './pages/HistoryPage';
import MainPage from './pages/MainPage';
import LoginPage from './pages/LoginPage';
import SettingsPage from './pages/SettingsPage';
import SymptomsPage from './pages/SymptomsPage';
import { useAuthStore } from './store/authStore';
import { syncAfterLogin, useCycleStore } from './store/cycleStore';
import {
  migrateLegacyLocalSymptoms,
  syncSymptomsAfterLogin,
  useSymptomStore,
} from './store/symptomStore';
import { useNotificationStore } from './store/notificationStore';
import { useThemeStore } from './store/themeStore';
import { initLanguage, useI18n } from './i18n';

const navigation = [
  { to: '/', label: '오늘', icon: CalendarHeart },
  { to: '/symptoms', label: '증상 관리', icon: HeartPulse },
  { to: '/history', label: '이력 관리', icon: NotebookText },
  { to: '/settings', label: '설정', icon: Settings },
];

function App() {
  const { t } = useI18n();
  const refresh = useAuthStore((state) => state.refresh);
  const userId = useAuthStore((state) => state.user?.id);
  const { key } = useLocation();
  const navigationType = useNavigationType();
  usePageMeta();

  useLayoutEffect(() => {
    if (navigationType !== 'POP') window.scrollTo(0, 0);
  }, [key, navigationType]);

  useEffect(() => {
    const cleanupTheme = useThemeStore.getState().initTheme();
    initLanguage();
    migrateLegacyLocalSymptoms();
    void refresh();
    return cleanupTheme;
  }, [refresh]);
  // 로그인 직후 로컬 기록과 서버 기록을 병합한다
  useEffect(() => {
    const notifications = useNotificationStore.getState().init();
    if (!userId) return;
    useCycleStore.getState().setRemoteStatus('syncing');
    useSymptomStore.getState().setRemoteStatus('syncing');
    let active = true;
    Promise.all([syncAfterLogin(), notifications]).then(() => {
      if (!active) return;
      const { lastPeriodDate, cycleLength, periodLength } = useCycleStore.getState();
      return useNotificationStore.getState().syncCycle({ lastPeriodDate, cycleLength, periodLength });
    }).catch(() => useCycleStore.getState().setRemoteStatus('error'));
    syncSymptomsAfterLogin().catch(() => useSymptomStore.getState().setRemoteStatus('error'));
    return () => { active = false; };
  }, [userId]);

  return (
    <div className="app-shell min-h-dvh">
      <header className="site-header">
        <div className="shell header-inner">
          <Link to="/" className="brand">
            <img src="/favicon.svg" width="44" height="44" alt="" />
            <h1>
              <img src="/wordmark.svg" width="108" height="32" alt="Bloom" />
              <span className="sr-only">{t(': 생리 주기, 배란일, 가임기 계산기')}</span>
            </h1>
          </Link>
          <nav>
            {navigation.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} end className={to === '/settings' ? 'settings-tab' : undefined}>
                <Icon size={19} aria-hidden="true" />
                {t(label)}
              </NavLink>
            ))}
          </nav>
          <div className="justify-self-end"><AccountPanel /></div>
        </div>
      </header>
      <main className="shell">

        <Routes>
          <Route path="/" element={<MainPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/symptoms" element={<SymptomsPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/overview" element={<Navigate to="/about" replace />} />
          <Route path="/intro" element={<Navigate to="/about" replace />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/login" element={<LoginPage />} />
        </Routes>

      </main>
      <footer className="shell site-footer">
        <span>Bloom</span>
        <p>{t('나의 리듬을 부드럽게 따라가는 주기 다이어리')}</p>
        <Link to="/about">{t('서비스 개요')}</Link>
        <Link to="/settings" className="desktop-settings">{t('환경 설정')}</Link>
      </footer>
    </div>
  );
}

export default App;

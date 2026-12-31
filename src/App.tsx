import React, { useEffect, useRef } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { TopNavBar } from '@/components/layout/TopNavBar';
import { BannedAccountScreen } from '@/components/system/BannedAccountScreen';
import { OptionalUpdateModal } from '@/components/system/OptionalUpdateModal';
import { UpdatePauseScreen } from '@/components/system/UpdatePauseScreen';
import { BrandFMark } from '@/components/ui/BrandFMark';
import { DetailPage } from '@/pages/DetailPage';
import { DownloadsPage } from '@/pages/DownloadsPage';
import { HomePage } from '@/pages/HomePage';
import { LoginPage } from '@/pages/LoginPage';
import { OnboardingPage } from '@/pages/OnboardingPage';
import { PlayerPage } from '@/pages/PlayerPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { RegisterPage } from '@/pages/RegisterPage';
import { SearchPage } from '@/pages/SearchPage';
import { AboutPage } from '@/pages/settings/AboutPage';
import { ChangeEmailPage } from '@/pages/settings/ChangeEmailPage';
import { ChangePasswordPage } from '@/pages/settings/ChangePasswordPage';
import { CustomizePage } from '@/pages/settings/CustomizePage';
import { DeleteAccountPage } from '@/pages/settings/DeleteAccountPage';
import { PersonalizationPage } from '@/pages/settings/PersonalizationPage';
import { SettingsPage } from '@/pages/settings/SettingsPage';
import { apiGet } from '@/services/api';
import { getUpdateUiState, useAppControlStore } from '@/store/appControlStore';
import { useAuthStore } from '@/store/authStore';
import { useMediaStore } from '@/store/mediaStore';
import { useSettingsStore } from '@/store/settingsStore';

function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const loadCatalog = useMediaStore((s) => s.loadCatalog);
  const syncFromServer = useMediaStore((s) => s.syncFromServer);
  const syncSettingsFromServer = useSettingsStore((s) => s.syncSettingsFromServer);
  const language = useSettingsStore((s) => s.language);
  const checkedOnboardingRef = useRef(false);
  const isPlayerRoute = location.pathname.startsWith('/player/');
  const isOnboardingRoute = location.pathname.startsWith('/onboarding');

  useEffect(() => {
    if (isAuthenticated) {
      void loadCatalog();
      void syncFromServer();
      void syncSettingsFromServer();
    } else {
      checkedOnboardingRef.current = false;
    }
  }, [isAuthenticated, language, loadCatalog, syncFromServer, syncSettingsFromServer]);

  useEffect(() => {
    if (!isAuthenticated || checkedOnboardingRef.current || isOnboardingRoute) return;
    checkedOnboardingRef.current = true;
    apiGet<{ needsOnboarding?: boolean }>('/movies/me/personalization')
      .then(({ data }) => {
        if (data.needsOnboarding) {
          navigate('/onboarding', { replace: true });
        }
      })
      .catch(() => {});
  }, [isAuthenticated, isOnboardingRoute, navigate]);

  if (!isAuthenticated) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <>
      {!isPlayerRoute && !isOnboardingRoute ? <TopNavBar /> : null}
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/downloads" element={<DownloadsPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/detail/:type/:id" element={<DetailPage />} />
        <Route path="/player/:type/:id" element={<PlayerPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/settings/customize" element={<CustomizePage />} />
        <Route path="/settings/personalization" element={<PersonalizationPage />} />
        <Route path="/settings/about" element={<AboutPage />} />
        <Route path="/settings/change-password" element={<ChangePasswordPage />} />
        <Route path="/settings/change-email" element={<ChangeEmailPage />} />
        <Route path="/settings/delete-account" element={<DeleteAccountPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default function App() {
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const userEmail = useAuthStore((s) => s.user.email);
  const hydrateAuth = useAuthStore((s) => s.hydrateAuth);
  const logoutSession = useAuthStore((s) => s.logoutSession);

  const remoteConfig = useAppControlStore((s) => s.config);
  const isChecking = useAppControlStore((s) => s.isChecking);
  const dismissedOptionalVersion = useAppControlStore((s) => s.dismissedOptionalVersion);
  const isBanned = useAppControlStore((s) => s.isBanned);
  const bannedReason = useAppControlStore((s) => s.bannedReason);
  const accessStatus = useAppControlStore((s) => s.accessStatus);
  const accessDurationText = useAppControlStore((s) => s.accessDurationText);
  const accessExpiresAt = useAppControlStore((s) => s.accessExpiresAt);
  const versionBlocked = useAppControlStore((s) => s.versionBlocked);
  const checkAppStatus = useAppControlStore((s) => s.checkAppStatus);
  const dismissOptionalUpdate = useAppControlStore((s) => s.dismissOptionalUpdate);

  const { isPauseBlocked, showOptionalModal } = getUpdateUiState(
    remoteConfig,
    dismissedOptionalVersion,
  );

  useEffect(() => {
    void hydrateAuth();
    void checkAppStatus();
    const timer = setInterval(() => void checkAppStatus(), 15_000);
    return () => clearInterval(timer);
  }, [hydrateAuth, checkAppStatus]);

  if (!isHydrated) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-black">
        <BrandFMark size={64} />
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#E50914] border-t-transparent" />
      </div>
    );
  }

  if ((isPauseBlocked || versionBlocked?.blocked) && remoteConfig) {
    const pauseConfig = versionBlocked?.blocked
      ? {
          ...remoteConfig,
          updateTitle: `Versi ${versionBlocked.version} dinonaktifkan`,
          updateMessage: versionBlocked.message,
        }
      : remoteConfig;
    return (
      <UpdatePauseScreen
        config={pauseConfig}
        isChecking={isChecking}
        onRetry={() => void checkAppStatus()}
      />
    );
  }

  if (isBanned) {
    return (
      <BannedAccountScreen
        email={userEmail || undefined}
        reason={bannedReason}
        statusLabel={accessStatus}
        durationText={accessDurationText}
        expiresAt={accessExpiresAt}
        isChecking={isChecking}
        onRetry={() => void checkAppStatus()}
        onLogout={() => void logoutSession()}
      />
    );
  }

  return (
    <HashRouter>
      <AppShell />
      {showOptionalModal && remoteConfig ? (
        <OptionalUpdateModal config={remoteConfig} onDismiss={dismissOptionalUpdate} />
      ) : null}
    </HashRouter>
  );
}

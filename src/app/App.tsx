import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { hasActiveSession, onAuthStateChanged } from '../data/remote';
import { AppShell } from './AppShell';
import { HomePage } from '../pages/HomePage';
import { HistoryPage } from '../pages/HistoryPage';
import { CustomersPage } from '../pages/CustomersPage';
import { AccountPage } from '../pages/AccountPage';
import { LoginPage } from '../pages/LoginPage';

export function App() {
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [recoveryMode, setRecoveryMode] = useState(false);

  useEffect(() => {
    let cancelled = false;

    void hasActiveSession()
      .then((active) => {
        if (!cancelled) {
          setAuthenticated(active);
          setCheckingAuth(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAuthenticated(false);
          setCheckingAuth(false);
        }
      });

    const unsubscribe = onAuthStateChanged((active, event) => {
      if (!cancelled) {
        if (event === 'PASSWORD_RECOVERY') {
          setRecoveryMode(true);
        }
        setAuthenticated(active);
        setCheckingAuth(false);
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  if (checkingAuth) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-garage-bg text-sm text-garage-muted">
        Loading...
      </div>
    );
  }

  if (!authenticated || recoveryMode) {
    return (
      <LoginPage
        initialRecoveryMode={recoveryMode}
        onSuccess={() => {
          setRecoveryMode(false);
          setAuthenticated(true);
        }}
      />
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/customers" element={<CustomersPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

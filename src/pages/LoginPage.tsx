import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, Mail, Wrench } from 'lucide-react';
import { inputClassName } from '../components';
import { getCachedGarageProfile } from '../data/local/cache';
import {
  OWNER_EMAIL,
  getGarageProfile,
  sendPasswordResetLink,
  signInWithOwnerPassword,
  updateOwnerPassword,
} from '../data/remote';
import { getTimeGreeting } from '../lib/format';

interface LoginPageProps {
  onSuccess: () => void;
  initialRecoveryMode?: boolean;
}

type AuthMode = 'login' | 'forgot-send' | 'recovery-set-password';

export function LoginPage({ onSuccess, initialRecoveryMode = false }: LoginPageProps) {
  const [garageName, setGarageName] = useState<string>('');
  const [mode, setMode] = useState<AuthMode>(
    initialRecoveryMode ? 'recovery-set-password' : 'login',
  );

  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadGarageName() {
      try {
        const cached = await getCachedGarageProfile();
        if (!cancelled && cached?.name) setGarageName(cached.name);
      } catch {
        // Ignore cache error
      }

      try {
        const remote = await getGarageProfile();
        if (!cancelled && remote?.name) setGarageName(remote.name);
      } catch {
        // Ignore offline error
      }
    }

    void loadGarageName();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (initialRecoveryMode) {
      setMode('recovery-set-password');
    }
  }, [initialRecoveryMode]);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setBusy(true);
    try {
      await signInWithOwnerPassword(password);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSendResetLink() {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await sendPasswordResetLink();
      setNotice(
        `Password reset link sent to ${OWNER_EMAIL}. Open the link in your email to set a new password.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send reset link.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRecoverySetPassword(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      await updateOwnerPassword(newPassword);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-garage-bg px-4 py-8 text-garage-text">
      <div className="w-full max-w-sm space-y-6">
        <header className="space-y-2 text-center">
          <div className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-garage-accent/30 bg-garage-accent/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-garage-accent">
            <Wrench className="h-3.5 w-3.5" />
            Garage Billing
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-garage-text">
            {getTimeGreeting()}
            {garageName ? `, ${garageName}` : ''}
          </h1>
          <p className="text-xs text-garage-muted">
            {mode === 'login'
              ? 'Enter your password to unlock this device.'
              : mode === 'forgot-send'
                ? 'Send a password reset link to your registered email.'
                : 'Enter a new password for your account.'}
          </p>
        </header>

        <div className="rounded-2xl border border-garage-border bg-garage-surface p-5 shadow-lg">
          {error && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-garage-danger/40 bg-garage-danger/10 px-3 py-2 text-xs font-medium text-garage-danger"
            >
              {error}
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="mb-4 rounded-lg border border-garage-success/40 bg-garage-success/10 px-3 py-2 text-xs font-medium text-garage-success"
            >
              {notice}
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold uppercase tracking-wider text-garage-muted"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className={`${inputClassName} pr-10`}
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-garage-muted hover:text-garage-text"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-garage-accent px-4 py-3 text-sm font-bold text-garage-bg transition hover:bg-garage-accentHover disabled:opacity-50"
              >
                <Lock className="h-4 w-4" />
                {busy ? 'Signing in...' : 'Login'}
              </button>

              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setNotice(null);
                    setMode('forgot-send');
                  }}
                  className="text-xs font-medium text-garage-accent hover:underline"
                >
                  Forgot password?
                </button>
              </div>
            </form>
          )}

          {mode === 'forgot-send' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-garage-border bg-garage-bg/60 p-3 text-xs text-garage-muted">
                <div className="flex items-center gap-2 font-semibold text-garage-text">
                  <Mail className="h-4 w-4 text-garage-accent" />
                  Send Password Reset Link
                </div>
                <p className="mt-1">
                  A password reset link will be sent to{' '}
                  <span className="font-semibold text-garage-text">{OWNER_EMAIL}</span>.
                </p>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={handleSendResetLink}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-garage-accent px-4 py-3 text-sm font-bold text-garage-bg transition hover:bg-garage-accentHover disabled:opacity-50"
              >
                <Mail className="h-4 w-4" />
                {busy ? 'Sending link...' : 'Send Reset Link'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setNotice(null);
                  setMode('login');
                }}
                className="flex w-full items-center justify-center gap-1.5 text-xs font-medium text-garage-muted hover:text-garage-text"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to login
              </button>
            </div>
          )}

          {mode === 'recovery-set-password' && (
            <form onSubmit={handleRecoverySetPassword} className="space-y-3.5">
              <div className="space-y-1.5">
                <label
                  htmlFor="recovery-new-password"
                  className="block text-xs font-semibold uppercase tracking-wider text-garage-muted"
                >
                  New Password
                </label>
                <input
                  id="recovery-new-password"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className={inputClassName}
                  autoFocus
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="recovery-confirm-password"
                  className="block text-xs font-semibold uppercase tracking-wider text-garage-muted"
                >
                  Confirm New Password
                </label>
                <input
                  id="recovery-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className={inputClassName}
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-garage-accent px-4 py-3 text-sm font-bold text-garage-bg transition hover:bg-garage-accentHover disabled:opacity-50"
              >
                <KeyRound className="h-4 w-4" />
                {busy ? 'Updating password...' : 'Set New Password'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

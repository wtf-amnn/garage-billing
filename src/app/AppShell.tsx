import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { CloudOff, FileText, RefreshCw, Settings, Users, Wrench } from 'lucide-react';
import { listPendingSyncOps } from '../data/local/syncQueue';
import { flushSyncQueue } from '../data/remote';

const navItems = [
  { to: '/', label: 'Home', icon: Wrench, end: true },
  { to: '/history', label: 'History', icon: FileText, end: false },
  { to: '/customers', label: 'Customers', icon: Users, end: false },
  { to: '/account', label: 'Account', icon: Settings, end: false },
] as const;

export function AppShell() {
  const [online, setOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function runSync() {
      const pending = await listPendingSyncOps().catch(() => []);
      if (!cancelled) setPendingCount(pending.length);
      if (navigator.onLine && pending.length > 0) {
        if (!cancelled) setSyncing(true);
        const { remaining } = await flushSyncQueue().catch(() => ({
          synced: 0,
          remaining: pending.length,
        }));
        if (!cancelled) {
          setPendingCount(remaining);
          setSyncing(false);
        }
      }
    }

    function handleOnline() {
      setOnline(true);
      void runSync();
    }

    function handleOffline() {
      setOnline(false);
      void listPendingSyncOps()
        .then((ops) => {
          if (!cancelled) setPendingCount(ops.length);
        })
        .catch(() => {});
    }

    void runSync();
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      cancelled = true;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return (
    <div className="flex min-h-dvh flex-col overflow-x-hidden bg-garage-bg text-garage-text">
      {(!online || pendingCount > 0 || syncing) && (
        <div
          role="status"
          className="border-b border-garage-accent/30 bg-garage-surface px-4 py-1.5 text-center text-xs text-garage-accent"
        >
          {!online ? (
            <span className="inline-flex items-center gap-1.5">
              <CloudOff className="h-3.5 w-3.5" />
              Offline mode — changes are saved locally
              {pendingCount > 0 ? ` (${pendingCount} queued)` : ''}
            </span>
          ) : syncing ? (
            <span className="inline-flex items-center gap-1.5">
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              Syncing {pendingCount} offline change{pendingCount === 1 ? '' : 's'}...
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <RefreshCw className="h-3.5 w-3.5" />
              {pendingCount} change{pendingCount === 1 ? '' : 's'} waiting to sync
            </span>
          )}
        </div>
      )}

      <main className="mx-auto w-full max-w-lg flex-1 px-4 pb-28 pt-5">
        <Outlet />
      </main>

      <nav
        aria-label="Primary navigation"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-garage-border bg-garage-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
      >
        <div className="mx-auto grid max-w-lg grid-cols-4">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex min-h-[54px] flex-col items-center justify-center gap-1 py-2 text-xs font-medium transition-colors ${
                  isActive
                    ? 'text-garage-accent'
                    : 'text-garage-muted hover:text-garage-text'
                }`
              }
            >
              <Icon className="h-5 w-5" strokeWidth={2} />
              <span>{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}

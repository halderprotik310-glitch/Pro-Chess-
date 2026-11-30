import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Lock,
  Unlock,
  PlayCircle,
  Sliders,
  Coins,
  Users,
  Bot,
  Image as ImageIcon,
  ReceiptText,
  BarChart3,
  DollarSign,
  ToggleLeft,
  ShieldAlert,
  DatabaseBackup,
  LogOut,
  Menu,
  X,
  CheckCircle2,
  AlertTriangle,
  Download,
  Upload,
} from 'lucide-react';

type AdminMenuId =
  | 'overview'
  | 'admin-lock'
  | 'rewarded-ads'
  | 'admob-config'
  | 'points-mgmt'
  | 'user-mgmt'
  | 'ai-config'
  | 'image-settings'
  | 'transactions'
  | 'ad-stats'
  | 'revenue-stats'
  | 'feature-mgmt'
  | 'security-settings'
  | 'backup-restore';

const ADMIN_MENU: Array<{ id: AdminMenuId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: '1. Dashboard', icon: LayoutDashboard },
  { id: 'admin-lock', label: '2. Admin Lock Settings', icon: Lock },
  { id: 'rewarded-ads', label: '3. Rewarded Ads Settings', icon: PlayCircle },
  { id: 'admob-config', label: '4. AdMob Configuration', icon: Sliders },
  { id: 'points-mgmt', label: '5. Points Management', icon: Coins },
  { id: 'user-mgmt', label: '6. User Management', icon: Users },
  { id: 'ai-config', label: '7. AI Configuration', icon: Bot },
  { id: 'image-settings', label: '8. Image Generation Settings', icon: ImageIcon },
  { id: 'transactions', label: '9. Transaction History', icon: ReceiptText },
  { id: 'ad-stats', label: '10. Ad Statistics', icon: BarChart3 },
  { id: 'revenue-stats', label: '11. Revenue Statistics', icon: DollarSign },
  { id: 'feature-mgmt', label: '12. Feature Management', icon: ToggleLeft },
  { id: 'security-settings', label: '13. Security Settings', icon: ShieldAlert },
  { id: 'backup-restore', label: '14. Backup and Restore', icon: DatabaseBackup },
];

interface AdminPanelProps {
  onPublicConfigChanged: () => void;
  onRefreshWallet: () => void;
  onNotify: (msg: string) => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  onPublicConfigChanged,
  onRefreshWallet,
  onNotify,
}) => {
  // Admin Bearer token kept strictly in React memory (never persisted to localStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [needsBootstrap, setNeedsBootstrap] = useState<boolean | null>(null);
  const [adminUser, setAdminUser] = useState<{ username: string; settingsLocked: boolean } | null>(null);
  const [activeTab, setActiveTab] = useState<AdminMenuId>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Auth Forms
  const [loginUsername, setLoginUsername] = useState('protik_admin');
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Data States
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [overview, setOverview] = useState<any>(null);
  const [adSettings, setAdSettings] = useState<any>(null);
  const [pointsData, setPointsData] = useState<any>(null);
  const [usersList, setUsersList] = useState<any[]>([]);
  const [aiSettings, setAiSettings] = useState<any>(null);
  const [geminiKeyConfigured, setGeminiKeyConfigured] = useState(false);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [txFilter, setTxFilter] = useState('all');
  const [adStats, setAdStats] = useState<any>(null);
  const [revenueData, setRevenueData] = useState<any>(null);
  const [features, setFeatures] = useState<any>(null);
  const [securityCfg, setSecurityCfg] = useState<any>(null);
  const [flaggedUsers, setFlaggedUsers] = useState<any[]>([]);

  // Form Sub-states
  const [unlockPass, setUnlockPass] = useState('');
  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [adjustUserId, setAdjustUserId] = useState('');
  const [adjustOp, setAdjustOp] = useState<'add' | 'deduct'>('add');
  const [adjustAmt, setAdjustAmt] = useState('50');
  const [adjustReason, setAdjustReason] = useState('');
  const [revPeriod, setRevPeriod] = useState('2026-11');
  const [revEst, setRevEst] = useState('0');
  const [revFin, setRevFin] = useState('0');
  const [revStatus, setRevStatus] = useState<'estimated' | 'finalized'>('estimated');
  const [revNotes, setRevNotes] = useState('');
  const [restoreJson, setRestoreJson] = useState('');

  const authHeaders = useCallback((): Record<string, string> => {
    return adminToken ? { Authorization: `Bearer ${adminToken}` } : {};
  }, [adminToken]);

  const checkAdminStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/status', { headers: authHeaders() });
      const data = (await res.json()) as {
        needsBootstrap: boolean;
        authenticated: boolean;
        admin: { username: string; settingsLocked: boolean } | null;
      };
      setNeedsBootstrap(data.needsBootstrap);
      if (data.authenticated && data.admin) {
        setAdminUser(data.admin);
      } else {
        setAdminUser(null);
      }
    } catch {
      setNeedsBootstrap(false);
    }
  }, [authHeaders]);

  useEffect(() => {
    void checkAdminStatus();
  }, [checkAdminStatus]);

  const adminFetch = useCallback(
    async (url: string, init?: RequestInit) => {
      const res = await fetch(url, {
        ...init,
        headers: {
          ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
          ...authHeaders(),
          ...(init?.headers || {}),
        },
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setAdminToken(null);
        setAdminUser(null);
        throw new Error(data.error || 'Session expired. Please sign in again.');
      }
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      return data;
    },
    [authHeaders]
  );

  const loadTabData = useCallback(
    async (tab: AdminMenuId) => {
      if (!adminToken) return;
      setErrorMsg(null);
      try {
        if (tab === 'overview' || tab === 'admin-lock') {
          const d = await adminFetch('/api/admin/overview');
          setOverview(d);
          if (d.admin) setAdminUser({ username: d.admin.username, settingsLocked: d.admin.settingsLocked });
        } else if (tab === 'rewarded-ads' || tab === 'admob-config') {
          const d = await adminFetch('/api/admin/ads-settings');
          setAdSettings(d.settings);
        } else if (tab === 'points-mgmt') {
          const d = await adminFetch('/api/admin/points');
          setPointsData(d);
          if (!adjustUserId && d.users?.[0]?.id) setAdjustUserId(d.users[0].id);
        } else if (tab === 'user-mgmt') {
          const d = await adminFetch('/api/admin/users');
          setUsersList(d.users || []);
        } else if (tab === 'ai-config' || tab === 'image-settings') {
          const d = await adminFetch('/api/admin/ai-settings');
          setAiSettings(d.settings);
          setGeminiKeyConfigured(Boolean(d.geminiKeyConfigured));
        } else if (tab === 'transactions') {
          const d = await adminFetch(`/api/admin/transactions?type=${encodeURIComponent(txFilter)}`);
          setTransactions(d.transactions || []);
        } else if (tab === 'ad-stats') {
          const d = await adminFetch('/api/admin/ad-stats');
          setAdStats(d);
        } else if (tab === 'revenue-stats') {
          const d = await adminFetch('/api/admin/revenue');
          setRevenueData(d);
        } else if (tab === 'feature-mgmt') {
          const d = await adminFetch('/api/admin/features');
          setFeatures(d.features);
        } else if (tab === 'security-settings') {
          const d = await adminFetch('/api/admin/security');
          setSecurityCfg(d.settings);
          setFlaggedUsers(d.flaggedUsers || []);
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load admin data');
      }
    },
    [adminToken, adminFetch, adjustUserId, txFilter]
  );

  useEffect(() => {
    if (adminToken) {
      void loadTabData(activeTab);
    }
  }, [adminToken, activeTab, loadTabData]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const endpoint = needsBootstrap ? '/api/admin/bootstrap' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: loginUsername.trim(), password: loginPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Authentication failed.');
        return;
      }
      setAdminToken(data.token);
      setAdminUser({ username: data.admin.username, settingsLocked: Boolean(data.admin.settingsLocked) });
      setNeedsBootstrap(false);
      setLoginPassword('');
      onNotify(needsBootstrap ? 'Admin account created & signed in' : 'Admin dashboard unlocked');
    } catch {
      setAuthError('Network error during authentication.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    if (adminToken) {
      await fetch('/api/admin/logout', { method: 'POST', headers: authHeaders() }).catch(() => {});
    }
    setAdminToken(null);
    setAdminUser(null);
    onNotify('Signed out of Admin Panel');
  };

  const showBanner = (msg: string) => {
    setErrorMsg(null);
    setStatusMsg(msg);
    onNotify(msg);
  };

  /* ======================================================================= */
  /* LOGIN OR INITIAL ADMIN BOOTSTRAP SCREEN                                 */
  /* ======================================================================= */
  if (!adminToken || !adminUser) {
    return (
      <div className="max-w-md mx-auto py-8">
        <form onSubmit={handleAuthSubmit} className="glass-panel rounded-2xl p-6 sm:p-8 space-y-5 border border-amber-500/35">
          <div className="flex items-center gap-3 border-b border-amber-500/20 pb-4">
            <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center">
              <Lock className="w-5 h-5 text-amber-500" />
            </div>
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-amber-700 dark:text-amber-400">
                PRO CHESS ADMIN SECURITY
              </div>
              <h1 className="font-[family-name:var(--font-display)] text-xl font-black gold-gradient-text">
                {needsBootstrap ? 'Initial Admin Setup' : 'Administrator Sign In'}
              </h1>
            </div>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {needsBootstrap
              ? 'Create the primary administrator credentials for PRO CHESS GAME & PRO CHESS AI. Passwords are salted and hashed with scrypt on the backend.'
              : 'Authenticate against the backend security service to manage Rewarded Ads, AdMob Unit IDs, Points, AI settings, Users, and Backups.'}
          </p>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-amber-700 dark:text-amber-400 mb-1">
                Admin Username
              </label>
              <input
                type="text"
                required
                minLength={3}
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                className="w-full p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-amber-700 dark:text-amber-400 mb-1">
                {needsBootstrap ? 'Create Admin Password (min 8 chars)' : 'Admin Password'}
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Enter secure password..."
                className="w-full p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 text-sm font-mono"
              />
            </div>
          </div>

          {authError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-700 dark:text-rose-300">
              {authError}
            </div>
          )}

          <button
            type="submit"
            disabled={authLoading}
            className="w-full gold-btn py-3 rounded-xl text-xs uppercase tracking-wider cursor-pointer disabled:opacity-50"
          >
            {authLoading ? 'Verifying...' : needsBootstrap ? 'Create Admin Account' : 'Sign In to Admin Panel'}
          </button>
        </form>
      </div>
    );
  }

  /* ======================================================================= */
  /* 14-SECTION AUTHENTICATED ADMIN DASHBOARD                                */
  /* ======================================================================= */
  const saveAdSettings = async () => {
    if (!adSettings) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const d = await adminFetch('/api/admin/ads-settings', {
        method: 'PUT',
        body: JSON.stringify(adSettings),
      });
      setAdSettings(d.settings);
      onPublicConfigChanged();
      showBanner('Advertisement & Rewarded Ads settings saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Save failed');
    }
  };

  const runAdAction = async (action: 'test' | 'activate' | 'deactivate' | 'reset') => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const d = await adminFetch('/api/admin/ads-settings/action', {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      if (d.settings) setAdSettings(d.settings);
      onPublicConfigChanged();
      if (!d.ok && d.message) {
        setErrorMsg(d.message);
      } else {
        showBanner(d.message || 'Action completed');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Action failed');
    }
  };

  const saveAiSettings = async () => {
    if (!aiSettings) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const d = await adminFetch('/api/admin/ai-settings', {
        method: 'PUT',
        body: JSON.stringify(aiSettings),
      });
      setAiSettings(d.settings);
      onPublicConfigChanged();
      showBanner('AI & Image Generation settings saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save AI settings');
    }
  };

  const downloadBackup = async () => {
    try {
      const snap = await adminFetch('/api/admin/backup');
      const blob = new Blob([JSON.stringify(snap, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pro-chess-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showBanner('Backup snapshot downloaded.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Backup export failed');
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      {/* Admin Top Bar */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 border border-amber-500/30">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            className="lg:hidden p-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 cursor-pointer"
            aria-label="Toggle admin menu"
          >
            {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <div>
            <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-amber-700 dark:text-amber-400 font-bold">
              PRO CHESS AI · ADMIN CONTROL CENTER
            </div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">
              Signed in as <span className="font-mono text-amber-600 dark:text-amber-300">{adminUser.username}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('admin-lock')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border cursor-pointer ${
              adminUser.settingsLocked
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-300'
                : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
            }`}
          >
            {adminUser.settingsLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            <span>{adminUser.settingsLocked ? 'Settings Locked' : 'Settings Unlocked'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleLogout()}
            className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:border-amber-400"
          >
            <LogOut className="w-3.5 h-3.5 text-amber-500" />
            <span>Logout</span>
          </button>
        </div>
      </div>

      {/* Feedback Alerts */}
      {statusMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/35 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Split Layout: 14-Item Admin Sidebar + Main Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <aside
          className={`lg:col-span-3 glass-panel rounded-2xl p-2.5 space-y-1 ${
            mobileNavOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          {ADMIN_MENU.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileNavOpen(false);
                  setStatusMsg(null);
                  setErrorMsg(null);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-left transition cursor-pointer ${
                  active
                    ? 'gold-btn'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-amber-500/10 hover:text-amber-700 dark:hover:text-amber-300'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </aside>

        <section className="lg:col-span-9 glass-panel rounded-2xl p-5 sm:p-6 space-y-6">
          {/* 1. DASHBOARD OVERVIEW */}
          {activeTab === 'overview' && overview && (
            <div className="space-y-6">
              <div className="border-b border-amber-500/20 pb-3">
                <h2 className="font-[family-name:var(--font-display)] text-xl font-bold gold-gradient-text">
                  1. Admin Overview Dashboard
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Real-time authoritative metrics from the SQLite database. Zero simulated data.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Registered Players', val: overview.metrics.usersCount },
                  { label: 'Points in Circulation', val: overview.metrics.totalPoints },
                  { label: 'Match Rewards Claimed', val: overview.metrics.completedMatches },
                  { label: 'Verified Ads Completed', val: overview.metrics.adCompleted },
                  { label: 'Failed / Aborted Ads', val: overview.metrics.adFailed },
                  { label: 'AI Coaching Queries', val: overview.metrics.aiChats },
                  { label: 'AI Images Generated', val: overview.metrics.imagesGenerated },
                  { label: 'Flagged Accounts', val: overview.metrics.suspiciousCount },
                ].map((k) => (
                  <div key={k.label} className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border border-amber-500/20">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{k.label}</div>
                    <div className="font-mono tabular-nums text-xl font-extrabold text-amber-600 dark:text-amber-300 mt-1">
                      {k.val}
                    </div>
                  </div>
                ))}
              </div>

              {/* SVG 14-Day Points Bar Chart */}
              <div className="p-4 rounded-xl bg-slate-100/70 dark:bg-slate-900/70 border border-amber-500/20 space-y-3">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>Points Economy Activity (Last 14 Days)</span>
                  <span className="font-mono text-slate-500">Match + Ad Credits vs Image Debits</span>
                </div>
                {overview.dailySeries.length === 0 ? (
                  <div className="text-xs text-slate-500 py-6 text-center">No daily point activity recorded yet.</div>
                ) : (
                  <svg viewBox="0 0 600 140" className="w-full h-36 overflow-visible">
                    {(() => {
                      const series = overview.dailySeries as Array<{
                        day: string;
                        matchPoints: number;
                        adPoints: number;
                        spentPoints: number;
                      }>;
                      const maxVal = Math.max(
                        50,
                        ...series.map((s) => Math.max(s.matchPoints + s.adPoints, s.spentPoints))
                      );
                      const colW = Math.max(24, Math.floor(560 / Math.max(1, series.length)));
                      return series.map((s, idx) => {
                        const earnedH = Math.round(((s.matchPoints + s.adPoints) / maxVal) * 95);
                        const spentH = Math.round((s.spentPoints / maxVal) * 95);
                        const x = 20 + idx * colW;
                        return (
                          <g key={s.day}>
                            <rect
                              x={x}
                              y={110 - earnedH}
                              width={Math.max(8, colW * 0.35)}
                              height={earnedH}
                              rx={3}
                              fill="#d4af37"
                            />
                            <rect
                              x={x + Math.max(10, colW * 0.4)}
                              y={110 - spentH}
                              width={Math.max(8, colW * 0.35)}
                              height={spentH}
                              rx={3}
                              fill="#38bdf8"
                            />
                            <text x={x} y={128} fontSize="9" fill="#94a3b8">
                              {s.day.slice(5)}
                            </text>
                          </g>
                        );
                      });
                    })()}
                  </svg>
                )}
              </div>
            </div>
          )}

          {/* 2. ADMIN LOCK SETTINGS */}
          {activeTab === 'admin-lock' && (
            <div className="space-y-6">
              <div className="border-b border-amber-500/20 pb-3">
                <h2 className="font-[family-name:var(--font-display)] text-xl font-bold gold-gradient-text">
                  2. Admin Lock & Password Settings
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Lock administrative settings to prevent accidental changes, rotate admin password, or sign out.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border border-amber-500/25 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold">
                      Configuration Lock Status:{' '}
                      <span className={adminUser.settingsLocked ? 'text-rose-500' : 'text-emerald-500'}>
                        {adminUser.settingsLocked ? 'LOCKED' : 'UNLOCKED'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500">
                      When locked, all write operations across AdMob, Points, AI, and Features return HTTP 423.
                    </div>
                  </div>
                  {!adminUser.settingsLocked && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await adminFetch('/api/admin/lock', {
                            method: 'POST',
                            body: JSON.stringify({ locked: true }),
                          });
                          setAdminUser((u) => (u ? { ...u, settingsLocked: true } : u));
                          showBanner('Admin settings are now LOCKED.');
                        } catch (err) {
                          setErrorMsg(err instanceof Error ? err.message : 'Lock failed');
                        }
                      }}
                      className="px-4 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer flex items-center gap-1.5"
                    >
                      <Lock className="w-4 h-4" />
                      <span>Lock Settings Now</span>
                    </button>
                  )}
                </div>

                {adminUser.settingsLocked && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    <input
                      type="password"
                      value={unlockPass}
                      onChange={(e) => setUnlockPass(e.target.value)}
                      placeholder="Re-enter admin password to unlock..."
                      className="flex-1 min-w-[200px] p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-amber-500/30 text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await adminFetch('/api/admin/lock', {
                            method: 'POST',
                            body: JSON.stringify({ locked: false, password: unlockPass }),
                          });
                          setAdminUser((u) => (u ? { ...u, settingsLocked: false } : u));
                          setUnlockPass('');
                          showBanner('Admin settings unlocked.');
                        } catch (err) {
                          setErrorMsg(err instanceof Error ? err.message : 'Unlock failed');
                        }
                      }}
                      className="gold-btn px-4 py-2.5 rounded-xl text-xs uppercase cursor-pointer"
                    >
                      Unlock Settings
                    </button>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border border-amber-500/25 space-y-3">
                <h3 className="text-sm font-bold text-amber-700 dark:text-amber-300">Change Administrator Password</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="password"
                    value={currPass}
                    onChange={(e) => setCurrPass(e.target.value)}
                    placeholder="Current password"
                    className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-amber-500/30 text-xs font-mono"
                  />
                  <input
                    type="password"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    placeholder="New password (min 8 chars)"
                    className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-amber-500/30 text-xs font-mono"
                  />
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await adminFetch('/api/admin/change-password', {
                        method: 'POST',
                        body: JSON.stringify({ currentPassword: currPass, newPassword: newPass }),
                      });
                      setCurrPass('');
                      setNewPass('');
                      showBanner('Administrator password updated and other sessions invalidated.');
                    } catch (err) {
                      setErrorMsg(err instanceof Error ? err.message : 'Password update failed');
                    }
                  }}
                  className="gold-btn px-5 py-2.5 rounded-xl text-xs uppercase cursor-pointer"
                >
                  Update Admin Password
                </button>
              </div>
            </div>
          )}

          {/* 3. REWARDED ADS CONTROL CENTER */}
          {activeTab === 'rewarded-ads' && adSettings && (
            <div className="space-y-5">
              <div className="border-b border-amber-500/20 pb-3">
                <h2 className="font-[family-name:var(--font-display)] text-xl font-bold gold-gradient-text">
                  3. REWARDED ADS CONTROL CENTER
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Configure supported rewarded providers, daily reward limits, cooldowns, and reward payouts. Plain website URLs are rejected as Ad Unit IDs.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-bold text-amber-700 dark:text-amber-400 mb-1">
                    A. Advertisement Provider
                  </label>
                  <select
                    value={adSettings.provider}
                    onChange={(e) => setAdSettings({ ...adSettings, provider: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30"
                  >
                    <option value="google_admob">Google AdMob (Native Mobile Ads SDK)</option>
                    <option value="applovin_max">AppLovin MAX SDK</option>
                    <option value="unity_ads">Unity Ads SDK</option>
                    <option value="custom_sdk">Other Supported Native SDK Provider</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-amber-700 dark:text-amber-400 mb-1">
                    Environment Mode (Test / Production)
                  </label>
                  <select
                    value={adSettings.environment_mode}
                    onChange={(e) => setAdSettings({ ...adSettings, environment_mode: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30"
                  >
                    <option value="TEST">Test Mode ON (Google Sample Units)</option>
                    <option value="PRODUCTION">Production Mode ON (Live AdMob Units)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-amber-700 dark:text-amber-400 mb-1">
                    Reward per Completed Ad (Points)
                  </label>
                  <input
                    type="number"
                    value={adSettings.reward_amount}
                    onChange={(e) => setAdSettings({ ...adSettings, reward_amount: Number(e.target.value) })}
                    className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-amber-700 dark:text-amber-400 mb-1">
                    Daily Reward Limit (Ads / User / Day)
                  </label>
                  <input
                    type="number"
                    value={adSettings.daily_reward_limit}
                    onChange={(e) => setAdSettings({ ...adSettings, daily_reward_limit: Number(e.target.value) })}
                    className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-amber-700 dark:text-amber-400 mb-1">
                    Cooldown Between Ads (Seconds)
                  </label>
                  <input
                    type="number"
                    value={adSettings.cooldown_seconds}
                    onChange={(e) => setAdSettings({ ...adSettings, cooldown_seconds: Number(e.target.value) })}
                    className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 font-mono"
                  />
                </div>

                <div className="flex flex-col justify-end gap-2">
                  <label className="flex items-center justify-between p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/25 cursor-pointer">
                    <span className="font-bold">Enable Rewarded Ads</span>
                    <input
                      type="checkbox"
                      checked={Boolean(adSettings.rewarded_ads_enabled)}
                      onChange={(e) => setAdSettings({ ...adSettings, rewarded_ads_enabled: e.target.checked ? 1 : 0 })}
                      className="w-4 h-4 accent-amber-500"
                    />
                  </label>
                  <label className="flex items-center justify-between p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/25 cursor-pointer">
                    <span className="font-bold">Enable Point Payouts for Ads</span>
                    <input
                      type="checkbox"
                      checked={Boolean(adSettings.reward_enabled)}
                      onChange={(e) => setAdSettings({ ...adSettings, reward_enabled: e.target.checked ? 1 : 0 })}
                      className="w-4 h-4 accent-amber-500"
                    />
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-2">
                <button type="button" onClick={() => void saveAdSettings()} className="gold-btn px-5 py-2.5 rounded-xl text-xs uppercase cursor-pointer">
                  Save Configuration
                </button>
                <button
                  type="button"
                  onClick={() => void runAdAction('test')}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/35 text-xs font-bold cursor-pointer"
                >
                  Test Configuration
                </button>
                <button
                  type="button"
                  onClick={() => void runAdAction('activate')}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600/20 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold cursor-pointer"
                >
                  Activate Advertisement
                </button>
                <button
                  type="button"
                  onClick={() => void runAdAction('deactivate')}
                  className="px-4 py-2.5 rounded-xl bg-amber-600/20 border border-amber-500/40 text-amber-800 dark:text-amber-300 text-xs font-bold cursor-pointer"
                >
                  Deactivate Advertisement
                </button>
                <button
                  type="button"
                  onClick={() => void runAdAction('reset')}
                  className="px-4 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-700 dark:text-rose-300 text-xs font-bold cursor-pointer"
                >
                  Reset Configuration
                </button>
              </div>
            </div>
          )}

          {/* 4. ADMOB CONFIGURATION */}
          {activeTab === 'admob-config' && adSettings && (
            <div className="space-y-5">
              <div className="border-b border-amber-500/20 pb-3">
                <h2 className="font-[family-name:var(--font-display)] text-xl font-bold gold-gradient-text">
                  4. AdMob Configuration & SSV Security
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Manage official Google AdMob App ID and Unit IDs fetched securely by the Android WebView client via <code className="font-mono">/api/public/config</code>.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                <div>
                  <label className="block font-bold text-amber-700 dark:text-amber-400 mb-1">AdMob App ID</label>
                  <input
                    type="text"
                    value={adSettings.admob_app_id}
                    onChange={(e) => setAdSettings({ ...adSettings, admob_app_id: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-amber-700 dark:text-amber-400 mb-1">Rewarded Ad Unit ID</label>
                  <input
                    type="text"
                    value={adSettings.admob_rewarded_unit_id}
                    onChange={(e) => setAdSettings({ ...adSettings, admob_rewarded_unit_id: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-amber-700 dark:text-amber-400 mb-1">Banner Ad Unit ID</label>
                  <input
                    type="text"
                    value={adSettings.admob_banner_unit_id}
                    onChange={(e) => setAdSettings({ ...adSettings, admob_banner_unit_id: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-amber-700 dark:text-amber-400 mb-1">Interstitial Ad Unit ID</label>
                  <input
                    type="text"
                    value={adSettings.admob_interstitial_unit_id}
                    onChange={(e) => setAdSettings({ ...adSettings, admob_interstitial_unit_id: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-amber-700 dark:text-amber-400 mb-1">SSV Verification Mode</label>
                  <select
                    value={adSettings.ssv_verification_mode}
                    onChange={(e) => setAdSettings({ ...adSettings, ssv_verification_mode: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30"
                  >
                    <option value="admob_ecdsa_or_bridge">AdMob SSV ECDSA OR Signed Android Bridge</option>
                    <option value="strict_ecdsa_only">Strict Google AdMob SSV Webhook Only</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-amber-700 dark:text-amber-400 mb-1">Sponsor Banner Text (Optional)</label>
                  <input
                    type="text"
                    value={adSettings.sponsor_text || ''}
                    onChange={(e) => setAdSettings({ ...adSettings, sponsor_text: e.target.value })}
                    placeholder="Official Chess Tournament Notice"
                    className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-bold text-amber-700 dark:text-amber-400 mb-1">Sponsor Link URL (Optional http/https only)</label>
                  <input
                    type="url"
                    value={adSettings.sponsor_url || ''}
                    onChange={(e) => setAdSettings({ ...adSettings, sponsor_url: e.target.value })}
                    placeholder="https://..."
                    className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 font-mono"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-amber-500/20 text-xs font-mono text-slate-600 dark:text-slate-300">
                <div>AdMob SSV Callback Endpoint: <span className="text-amber-600 dark:text-amber-300">/api/ads/ssv-callback</span></div>
                <div className="mt-1">Android Bridge Files Included: <span className="text-amber-600 dark:text-amber-300">/android/ProChessMainActivity.kt</span> &amp; <span className="text-amber-600 dark:text-amber-300">/android/ProChessAdBridge.kt</span></div>
              </div>

              <button type="button" onClick={() => void saveAdSettings()} className="gold-btn px-5 py-2.5 rounded-xl text-xs uppercase cursor-pointer">
                Save AdMob Configuration
              </button>
            </div>
          )}

          {/* 5. POINTS MANAGEMENT */}
          {activeTab === 'points-mgmt' && pointsData && (
            <div className="space-y-6">
              <div className="border-b border-amber-500/20 pb-3 flex items-center justify-between">
                <div>
                  <h2 className="font-[family-name:var(--font-display)] text-xl font-bold gold-gradient-text">
                    5. Points Management
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Configure reward rates and issue authorized credit/debit wallet adjustments.
                  </p>
                </div>
                <div className="font-mono tabular-nums text-lg font-extrabold text-amber-600 dark:text-amber-300">
                  Total: {pointsData.totalPoints} PTS
                </div>
              </div>

              {/* Rate Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-amber-700 dark:text-amber-400 mb-1">Match Reward (pts)</label>
                  <input
                    type="number"
                    value={pointsData.rates.matchRewardAmount}
                    onChange={(e) =>
                      setPointsData({
                        ...pointsData,
                        rates: { ...pointsData.rates, matchRewardAmount: Number(e.target.value) },
                      })
                    }
                    className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-amber-700 dark:text-amber-400 mb-1">Rewarded Ad (pts)</label>
                  <input
                    type="number"
                    value={pointsData.rates.adRewardAmount}
                    onChange={(e) =>
                      setPointsData({
                        ...pointsData,
                        rates: { ...pointsData.rates, adRewardAmount: Number(e.target.value) },
                      })
                    }
                    className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-amber-700 dark:text-amber-400 mb-1">Image Gen Cost (pts)</label>
                  <input
                    type="number"
                    value={pointsData.rates.imageGenerationCost}
                    onChange={(e) =>
                      setPointsData({
                        ...pointsData,
                        rates: { ...pointsData.rates, imageGenerationCost: Number(e.target.value) },
                      })
                    }
                    className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 font-mono"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await adminFetch('/api/admin/points/rates', {
                      method: 'PUT',
                      body: JSON.stringify(pointsData.rates),
                    });
                    onPublicConfigChanged();
                    showBanner('Points economy rates updated.');
                  } catch (err) {
                    setErrorMsg(err instanceof Error ? err.message : 'Failed to update rates');
                  }
                }}
                className="gold-btn px-5 py-2 rounded-xl text-xs uppercase cursor-pointer"
              >
                Save Reward & Cost Rates
              </button>

              {/* Manual Adjustment */}
              <div className="p-4 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border border-amber-500/25 space-y-3 text-xs">
                <h3 className="font-bold text-sm text-amber-700 dark:text-amber-300">Authorized Wallet Adjustment</h3>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                  <select
                    value={adjustUserId}
                    onChange={(e) => setAdjustUserId(e.target.value)}
                    className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-amber-500/30"
                  >
                    {pointsData.users.map((u: any) => (
                      <option key={u.id} value={u.id}>
                        {u.username} ({u.points_balance} pts)
                      </option>
                    ))}
                  </select>
                  <select
                    value={adjustOp}
                    onChange={(e) => setAdjustOp(e.target.value as 'add' | 'deduct')}
                    className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-amber-500/30"
                  >
                    <option value="add">Add Points (+)</option>
                    <option value="deduct">Deduct Points (-)</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={adjustAmt}
                    onChange={(e) => setAdjustAmt(e.target.value)}
                    className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-amber-500/30 font-mono"
                  />
                  <input
                    type="text"
                    value={adjustReason}
                    onChange={(e) => setAdjustReason(e.target.value)}
                    placeholder="Audit reason..."
                    className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-amber-500/30"
                  />
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await adminFetch('/api/admin/points/adjust', {
                        method: 'POST',
                        body: JSON.stringify({
                          userId: adjustUserId,
                          operation: adjustOp,
                          amount: Number(adjustAmt),
                          reason: adjustReason,
                        }),
                      });
                      setAdjustReason('');
                      await loadTabData('points-mgmt');
                      onRefreshWallet();
                      showBanner('Wallet balance adjusted and recorded in audit ledger.');
                    } catch (err) {
                      setErrorMsg(err instanceof Error ? err.message : 'Adjustment failed');
                    }
                  }}
                  className="gold-btn px-5 py-2.5 rounded-xl text-xs uppercase cursor-pointer"
                >
                  Apply Points Adjustment
                </button>
              </div>
            </div>
          )}

          {/* 6. USER MANAGEMENT */}
          {activeTab === 'user-mgmt' && (
            <div className="space-y-4">
              <div className="border-b border-amber-500/20 pb-3">
                <h2 className="font-[family-name:var(--font-display)] text-xl font-bold gold-gradient-text">
                  6. User Management
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Inspect registered player profiles, reward totals, and enable/disable or flag suspicious accounts.
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-amber-500/20 font-mono uppercase text-amber-700 dark:text-amber-400">
                      <th className="py-2.5 px-3">Player</th>
                      <th className="py-2.5 px-3">ELO</th>
                      <th className="py-2.5 px-3">W/L/D</th>
                      <th className="py-2.5 px-3">Balance</th>
                      <th className="py-2.5 px-3">Rewards</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-amber-500/10">
                    {usersList.map((u) => (
                      <tr key={u.id}>
                        <td className="py-2.5 px-3 font-bold">
                          {u.avatar} {u.username}
                          <div className="text-[10px] font-mono text-slate-500">{u.id}</div>
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums">{u.elo}</td>
                        <td className="py-2.5 px-3 font-mono tabular-nums">
                          {u.wins}/{u.losses}/{u.draws}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-amber-600 dark:text-amber-300">
                          {u.points_balance} pts
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums">
                          {u.match_rewards_count}M · {u.ad_rewards_count}A
                        </td>
                        <td className="py-2.5 px-3 font-mono uppercase">
                          <span className={u.status === 'active' ? 'text-emerald-500' : 'text-rose-500'}>
                            {u.status}
                          </span>
                          {Boolean(u.flagged_suspicious) && <span className="ml-1 text-amber-500">(Flagged)</span>}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await adminFetch(`/api/admin/users/${u.id}`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({
                                      status: u.status === 'active' ? 'disabled' : 'active',
                                      flagged_suspicious: Boolean(u.flagged_suspicious),
                                      flag_reason: u.flag_reason || '',
                                    }),
                                  });
                                  await loadTabData('user-mgmt');
                                  showBanner(`Updated account status for ${u.username}`);
                                } catch (err) {
                                  setErrorMsg(err instanceof Error ? err.message : 'Update failed');
                                }
                              }}
                              className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-amber-500/25 cursor-pointer"
                            >
                              {u.status === 'active' ? 'Disable' : 'Enable'}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await adminFetch(`/api/admin/users/${u.id}`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({
                                      status: u.status,
                                      flagged_suspicious: !u.flagged_suspicious,
                                      flag_reason: !u.flagged_suspicious ? 'Flagged by admin review' : '',
                                    }),
                                  });
                                  await loadTabData('user-mgmt');
                                  showBanner(`Updated risk flag for ${u.username}`);
                                } catch (err) {
                                  setErrorMsg(err instanceof Error ? err.message : 'Flag update failed');
                                }
                              }}
                              className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-700 dark:text-amber-300 cursor-pointer"
                            >
                              {u.flagged_suspicious ? 'Unflag' : 'Flag'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 7. AI CONFIGURATION */}
          {activeTab === 'ai-config' && aiSettings && (
            <div className="space-y-5">
              <div className="border-b border-amber-500/20 pb-3">
                <h2 className="font-[family-name:var(--font-display)] text-xl font-bold gold-gradient-text">
                  7. PRO CHESS AI Configuration
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Configure AI availability, response model, temperature, system coaching instructions, and daily chat limits. API credentials are managed via server secrets only.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/25 text-xs flex items-center justify-between">
                <span>Server Gemini Environment Key Status</span>
                <span className={`font-mono font-bold ${geminiKeyConfigured ? 'text-emerald-500' : 'text-amber-500'}`}>
                  {geminiKeyConfigured ? 'CONFIGURED ON SERVER' : 'NOT SET IN SERVER SECRETS'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <label className="flex items-center justify-between p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/25 cursor-pointer sm:col-span-2">
                  <span className="font-bold">Enable PRO CHESS AI Assistant</span>
                  <input
                    type="checkbox"
                    checked={Boolean(aiSettings.ai_enabled)}
                    onChange={(e) => setAiSettings({ ...aiSettings, ai_enabled: e.target.checked ? 1 : 0 })}
                    className="w-4 h-4 accent-amber-500"
                  />
                </label>

                <div>
                  <label className="block font-bold text-amber-700 dark:text-amber-400 mb-1">Chat Model</label>
                  <select
                    value={aiSettings.chat_model}
                    onChange={(e) => setAiSettings({ ...aiSettings, chat_model: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 font-mono"
                  >
                    <option value="gemini-4-hydrogen">gemini-4-hydrogen (Fast Grandmaster Coach)</option>
                    <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite (Lightweight)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-amber-700 dark:text-amber-400 mb-1">Daily Chat Limit / User</label>
                  <input
                    type="number"
                    value={aiSettings.chat_daily_limit}
                    onChange={(e) => setAiSettings({ ...aiSettings, chat_daily_limit: Number(e.target.value) })}
                    className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 font-mono"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-amber-700 dark:text-amber-400 mb-1">System Coaching Instruction</label>
                  <textarea
                    rows={3}
                    value={aiSettings.system_prompt}
                    onChange={(e) => setAiSettings({ ...aiSettings, system_prompt: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 text-xs"
                  />
                </div>
              </div>

              <button type="button" onClick={() => void saveAiSettings()} className="gold-btn px-5 py-2.5 rounded-xl text-xs uppercase cursor-pointer">
                Save AI Configuration
              </button>
            </div>
          )}

          {/* 8. IMAGE GENERATION SETTINGS */}
          {activeTab === 'image-settings' && aiSettings && (
            <div className="space-y-5">
              <div className="border-b border-amber-500/20 pb-3">
                <h2 className="font-[family-name:var(--font-display)] text-xl font-bold gold-gradient-text">
                  8. AI Image Generation Settings
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Control AI artwork creation availability, point deduction cost (default 10 pts), and daily caps. Points are deducted strictly after generation succeeds.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <label className="flex items-center justify-between p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/25 cursor-pointer sm:col-span-2">
                  <span className="font-bold">Enable AI Image Generation Studio</span>
                  <input
                    type="checkbox"
                    checked={Boolean(aiSettings.image_gen_enabled)}
                    onChange={(e) => setAiSettings({ ...aiSettings, image_gen_enabled: e.target.checked ? 1 : 0 })}
                    className="w-4 h-4 accent-amber-500"
                  />
                </label>

                <div>
                  <label className="block font-bold text-amber-700 dark:text-amber-400 mb-1">Image Model</label>
                  <select
                    value={aiSettings.image_model}
                    onChange={(e) => setAiSettings({ ...aiSettings, image_model: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 font-mono"
                  >
                    <option value="gemini-3.1-flash-lite-image">gemini-3.1-flash-lite-image</option>
                    <option value="gemini-nano-banana-2.1">gemini-nano-banana-2.1</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-amber-700 dark:text-amber-400 mb-1">Cost per Image (Points)</label>
                  <input
                    type="number"
                    value={aiSettings.image_cost_points}
                    onChange={(e) => setAiSettings({ ...aiSettings, image_cost_points: Number(e.target.value) })}
                    className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-amber-700 dark:text-amber-400 mb-1">Daily Image Cap / User</label>
                  <input
                    type="number"
                    value={aiSettings.image_daily_limit}
                    onChange={(e) => setAiSettings({ ...aiSettings, image_daily_limit: Number(e.target.value) })}
                    className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 font-mono"
                  />
                </div>
              </div>

              <button type="button" onClick={() => void saveAiSettings()} className="gold-btn px-5 py-2.5 rounded-xl text-xs uppercase cursor-pointer">
                Save Image Generation Settings
              </button>
            </div>
          )}

          {/* 9. TRANSACTION HISTORY */}
          {activeTab === 'transactions' && (
            <div className="space-y-4">
              <div className="border-b border-amber-500/20 pb-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-[family-name:var(--font-display)] text-xl font-bold gold-gradient-text">
                    9. Transaction History Ledger
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Complete auditable ledger of match rewards, ad rewards, AI image debits, and admin adjustments.
                  </p>
                </div>
                <select
                  value={txFilter}
                  onChange={(e) => setTxFilter(e.target.value)}
                  className="p-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 text-xs"
                >
                  <option value="all">All Types</option>
                  <option value="match_reward">Match Rewards</option>
                  <option value="ad_reward">Ad Rewards</option>
                  <option value="image_generation_debit">Image Debits</option>
                  <option value="admin_credit">Admin Credits</option>
                  <option value="admin_debit">Admin Debits</option>
                </select>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-amber-500/20 font-mono uppercase text-amber-700 dark:text-amber-400">
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Player</th>
                      <th className="py-2.5 px-3">Type</th>
                      <th className="py-2.5 px-3">Description</th>
                      <th className="py-2.5 px-3 text-right">Amount</th>
                      <th className="py-2.5 px-3 text-right">Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-amber-500/10">
                    {transactions.map((t) => (
                      <tr key={t.id}>
                        <td className="py-2 px-3 font-mono tabular-nums text-slate-500 whitespace-nowrap">{t.created_at}</td>
                        <td className="py-2 px-3 font-bold">{t.username || t.user_id}</td>
                        <td className="py-2 px-3 font-mono uppercase">{String(t.type).replace(/_/g, ' ')}</td>
                        <td className="py-2 px-3">{t.description}</td>
                        <td className={`py-2 px-3 text-right font-mono tabular-nums font-bold ${t.amount >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                          {t.amount >= 0 ? `+${t.amount}` : t.amount}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">{t.balance_after}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 10. AD STATISTICS */}
          {activeTab === 'ad-stats' && adStats && (
            <div className="space-y-5">
              <div className="border-b border-amber-500/20 pb-3">
                <h2 className="font-[family-name:var(--font-display)] text-xl font-bold gold-gradient-text">
                  10. Real Advertisement Statistics
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Live counts from verified AdMob / Android SDK callbacks and server reward sessions. Never fabricated.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {[
                  { label: 'Ad Requests', val: adStats.summary.requestedCount },
                  { label: 'Completed Ads', val: adStats.summary.completedCount },
                  { label: 'Failed Loads', val: adStats.summary.failedCount },
                  { label: 'Closed Early', val: adStats.summary.closedEarlyCount },
                  { label: 'Points Distributed', val: adStats.summary.totalPointsAwarded },
                ].map((c) => (
                  <div key={c.label} className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border border-amber-500/20">
                    <div className="text-[11px] text-slate-500">{c.label}</div>
                    <div className="font-mono tabular-nums text-xl font-extrabold text-amber-600 dark:text-amber-300 mt-1">
                      {c.val}
                    </div>
                  </div>
                ))}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-amber-500/20 font-mono uppercase text-amber-700 dark:text-amber-400">
                      <th className="py-2 px-3">Date</th>
                      <th className="py-2 px-3">Requests</th>
                      <th className="py-2 px-3">Completed</th>
                      <th className="py-2 px-3">Failures / Early Exit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-amber-500/10">
                    {adStats.dailyBreakdown.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-6 text-center text-slate-500">
                          No advertisement events recorded yet.
                        </td>
                      </tr>
                    ) : (
                      adStats.dailyBreakdown.map((d: any) => (
                        <tr key={d.day}>
                          <td className="py-2 px-3 font-mono">{d.day}</td>
                          <td className="py-2 px-3 font-mono tabular-nums">{d.requests}</td>
                          <td className="py-2 px-3 font-mono tabular-nums text-emerald-500">{d.completed}</td>
                          <td className="py-2 px-3 font-mono tabular-nums text-rose-500">{d.failures}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 11. REVENUE STATISTICS */}
          {activeTab === 'revenue-stats' && revenueData && (
            <div className="space-y-5">
              <div className="border-b border-amber-500/20 pb-3">
                <h2 className="font-[family-name:var(--font-display)] text-xl font-bold gold-gradient-text">
                  11. Revenue Statistics (Estimated vs Finalized)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tracks verified AdMob / network statements strictly separating estimated earnings from finalized payouts. No synthetic earnings are generated.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border border-amber-500/20">
                  <div className="text-xs text-slate-500">Estimated Network Revenue (Reported)</div>
                  <div className="font-mono tabular-nums text-2xl font-extrabold text-amber-600 dark:text-amber-300 mt-1">
                    ${Number(revenueData.totals.estimatedTotal || 0).toFixed(2)} USD
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border border-emerald-500/25">
                  <div className="text-xs text-slate-500">Finalized Ad Network Payouts</div>
                  <div className="font-mono tabular-nums text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
                    ${Number(revenueData.totals.finalizedTotal || 0).toFixed(2)} USD
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border border-amber-500/25 space-y-3 text-xs">
                <div className="font-bold text-amber-700 dark:text-amber-300">Log Official Ad Network Statement</div>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                  <input
                    type="text"
                    value={revPeriod}
                    onChange={(e) => setRevPeriod(e.target.value)}
                    placeholder="Period (2026-11)"
                    className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-amber-500/30 font-mono"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={revEst}
                    onChange={(e) => setRevEst(e.target.value)}
                    placeholder="Estimated USD"
                    className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-amber-500/30 font-mono"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={revFin}
                    onChange={(e) => setRevFin(e.target.value)}
                    placeholder="Finalized USD"
                    className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-amber-500/30 font-mono"
                  />
                  <select
                    value={revStatus}
                    onChange={(e) => setRevStatus(e.target.value as 'estimated' | 'finalized')}
                    className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-amber-500/30"
                  >
                    <option value="estimated">Estimated</option>
                    <option value="finalized">Finalized Payout</option>
                  </select>
                  <input
                    type="text"
                    value={revNotes}
                    onChange={(e) => setRevNotes(e.target.value)}
                    placeholder="Statement notes..."
                    className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-amber-500/30"
                  />
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await adminFetch('/api/admin/revenue', {
                        method: 'POST',
                        body: JSON.stringify({
                          period_label: revPeriod,
                          provider: 'google_admob',
                          estimated_network_usd: Number(revEst),
                          finalized_payout_usd: Number(revFin),
                          status: revStatus,
                          notes: revNotes,
                        }),
                      });
                      setRevNotes('');
                      await loadTabData('revenue-stats');
                      showBanner('Revenue statement logged.');
                    } catch (err) {
                      setErrorMsg(err instanceof Error ? err.message : 'Failed to log revenue record');
                    }
                  }}
                  className="gold-btn px-5 py-2 rounded-xl text-xs uppercase cursor-pointer"
                >
                  Record Statement
                </button>
              </div>
            </div>
          )}

          {/* 12. FEATURE MANAGEMENT */}
          {activeTab === 'feature-mgmt' && features && (
            <div className="space-y-5">
              <div className="border-b border-amber-500/20 pb-3">
                <h2 className="font-[family-name:var(--font-display)] text-xl font-bold gold-gradient-text">
                  12. Feature Management Toggles
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Enable or disable platform capabilities globally in real time.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {[
                  { key: 'ai_assistant', label: 'PRO CHESS AI Coaching Assistant' },
                  { key: 'image_generation', label: 'AI Image Generation Studio' },
                  { key: 'rewarded_ads', label: 'Rewarded Video Ads System' },
                  { key: 'match_rewards', label: 'Completed Match Point Rewards (50 pts)' },
                  { key: 'puzzles', label: 'Chess Puzzles Arena' },
                  { key: 'online_rooms', label: 'Online Challenge Room Tools' },
                  { key: 'sound_effects', label: 'Board Audio Effects' },
                ].map((f) => (
                  <label
                    key={f.key}
                    className="flex items-center justify-between p-3.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/25 cursor-pointer"
                  >
                    <span className="font-bold">{f.label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(features[f.key])}
                      onChange={(e) => setFeatures({ ...features, [f.key]: e.target.checked ? 1 : 0 })}
                      className="w-4 h-4 accent-amber-500"
                    />
                  </label>
                ))}
              </div>

              <button
                type="button"
                onClick={async () => {
                  try {
                    const d = await adminFetch('/api/admin/features', {
                      method: 'PUT',
                      body: JSON.stringify(features),
                    });
                    setFeatures(d.features);
                    onPublicConfigChanged();
                    showBanner('Platform feature toggles updated.');
                  } catch (err) {
                    setErrorMsg(err instanceof Error ? err.message : 'Failed to save feature flags');
                  }
                }}
                className="gold-btn px-5 py-2.5 rounded-xl text-xs uppercase cursor-pointer"
              >
                Save Feature Flags
              </button>
            </div>
          )}

          {/* 13. SECURITY SETTINGS */}
          {activeTab === 'security-settings' && securityCfg && (
            <div className="space-y-5">
              <div className="border-b border-amber-500/20 pb-3">
                <h2 className="font-[family-name:var(--font-display)] text-xl font-bold gold-gradient-text">
                  13. Security & Anti-Fraud Settings
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Manage admin session lifetimes, brute-force login lockouts, strict AdMob unit regex validation, and cooldown protections.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-amber-700 dark:text-amber-400 mb-1">Session TTL (Minutes)</label>
                  <input
                    type="number"
                    value={securityCfg.session_ttl_minutes}
                    onChange={(e) => setSecurityCfg({ ...securityCfg, session_ttl_minutes: Number(e.target.value) })}
                    className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-amber-700 dark:text-amber-400 mb-1">Max Failed Logins</label>
                  <input
                    type="number"
                    value={securityCfg.max_failed_logins}
                    onChange={(e) => setSecurityCfg({ ...securityCfg, max_failed_logins: Number(e.target.value) })}
                    className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-amber-700 dark:text-amber-400 mb-1">Lockout Duration (Min)</label>
                  <input
                    type="number"
                    value={securityCfg.lockout_minutes}
                    onChange={(e) => setSecurityCfg({ ...securityCfg, lockout_minutes: Number(e.target.value) })}
                    className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="flex items-center justify-between p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/25 cursor-pointer">
                  <span className="font-bold">Strict AdMob Unit ID Validation</span>
                  <input
                    type="checkbox"
                    checked={Boolean(securityCfg.require_strict_unit_validation)}
                    onChange={(e) =>
                      setSecurityCfg({ ...securityCfg, require_strict_unit_validation: e.target.checked ? 1 : 0 })
                    }
                    className="w-4 h-4 accent-amber-500"
                  />
                </label>
                <label className="flex items-center justify-between p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/25 cursor-pointer">
                  <span className="font-bold">Enforce Anti-Fraud Ad Cooldowns</span>
                  <input
                    type="checkbox"
                    checked={Boolean(securityCfg.anti_fraud_cooldown_enabled)}
                    onChange={(e) =>
                      setSecurityCfg({ ...securityCfg, anti_fraud_cooldown_enabled: e.target.checked ? 1 : 0 })
                    }
                    className="w-4 h-4 accent-amber-500"
                  />
                </label>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await adminFetch('/api/admin/security', {
                        method: 'PUT',
                        body: JSON.stringify(securityCfg),
                      });
                      showBanner('Security settings saved.');
                    } catch (err) {
                      setErrorMsg(err instanceof Error ? err.message : 'Save failed');
                    }
                  }}
                  className="gold-btn px-5 py-2.5 rounded-xl text-xs uppercase cursor-pointer"
                >
                  Save Security Settings
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await adminFetch('/api/admin/security/revoke-sessions', { method: 'POST' });
                      showBanner('All other admin sessions revoked.');
                    } catch (err) {
                      setErrorMsg(err instanceof Error ? err.message : 'Revoke failed');
                    }
                  }}
                  className="px-4 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-700 dark:text-rose-300 text-xs font-bold cursor-pointer"
                >
                  Revoke Other Admin Sessions
                </button>
              </div>

              {flaggedUsers.length > 0 && (
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs space-y-1">
                  <div className="font-bold text-amber-700 dark:text-amber-300">Flagged Accounts ({flaggedUsers.length})</div>
                  {flaggedUsers.map((fu) => (
                    <div key={fu.id}>
                      {fu.username} ({fu.points_balance} pts) — {fu.flag_reason || 'Flagged'}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 14. BACKUP AND RESTORE */}
          {activeTab === 'backup-restore' && (
            <div className="space-y-5">
              <div className="border-b border-amber-500/20 pb-3">
                <h2 className="font-[family-name:var(--font-display)] text-xl font-bold gold-gradient-text">
                  14. Backup and Restore
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Export a JSON snapshot of configuration, feature flags, revenue records, and player wallets, or restore validated settings.
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => void downloadBackup()}
                  className="gold-btn px-5 py-2.5 rounded-xl text-xs uppercase flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Export JSON Backup Snapshot</span>
                </button>
              </div>

              <div className="space-y-2 text-xs">
                <label className="block font-bold text-amber-700 dark:text-amber-400">
                  Paste Backup JSON Snapshot to Restore Settings
                </label>
                <textarea
                  rows={6}
                  value={restoreJson}
                  onChange={(e) => setRestoreJson(e.target.value)}
                  placeholder='{"version": "1.0", "ad_settings": {...}}'
                  className="w-full p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 font-mono"
                />
                <button
                  type="button"
                  disabled={!restoreJson.trim()}
                  onClick={async () => {
                    try {
                      const parsed = JSON.parse(restoreJson);
                      await adminFetch('/api/admin/restore', {
                        method: 'POST',
                        body: JSON.stringify(parsed),
                      });
                      onPublicConfigChanged();
                      showBanner('Backup snapshot validated and restored cleanly.');
                    } catch (err) {
                      setErrorMsg(err instanceof Error ? err.message : 'Invalid backup JSON');
                    }
                  }}
                  className="px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/40 text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-4 h-4 text-amber-500" />
                  <span>Restore Validated Settings</span>
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

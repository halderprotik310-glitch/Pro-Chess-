import type {
  AppState,
  DailyQuotaSummary,
  PlayerProfile,
  PublicConfigPayload,
  ServerUserRecord,
  WalletTransaction,
} from '../types/chess';

export const STORAGE_KEY = 'PRO_CHESS_BY_PROTIK_V2';
export const USER_CRED_STORAGE_KEY = 'PRO_CHESS_PLAYER_SESSION_V1';

export const DEFAULT_STATE: AppState = {
  profile: {
    username: 'ProtikPlayer',
    avatar: '👑',
    player2Name: 'Player 2',
    player2Avatar: '⚔️',
    elo: 1200,
    wins: 0,
    losses: 0,
    draws: 0,
    puzzleScore: 0,
    solvedPuzzleIds: [],
    history: [],
  },
  settings: {
    boardTheme: 'royal',
    pieceStyle: '3d-royal',
    uiMode: 'dark',
    sound: true,
    animSpeed: '0.18s',
    language: 'en',
    sidebarCollapsed: false,
    autoFlipLocal: false,
    showCoordinates: true,
  },
  customAds: {
    envMode: 'TEST',
    text: '',
    url: '',
  },
  savedGame: null,
};

export function loadAppState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
      profile: {
        ...DEFAULT_STATE.profile,
        ...(parsed.profile || {}),
        solvedPuzzleIds: Array.isArray(parsed.profile?.solvedPuzzleIds) ? parsed.profile!.solvedPuzzleIds : [],
        history: Array.isArray(parsed.profile?.history) ? parsed.profile!.history : [],
      },
      settings: {
        ...DEFAULT_STATE.settings,
        ...(parsed.settings || {}),
      },
      customAds: {
        ...DEFAULT_STATE.customAds,
        ...(parsed.customAds || {}),
      },
      savedGame: parsed.savedGame || null,
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

export function saveAppState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors cleanly
  }
}

export interface StoredPlayerCredentials {
  userId: string;
  clientToken: string;
}

export function loadStoredUserCredentials(): StoredPlayerCredentials | null {
  try {
    const raw = localStorage.getItem(USER_CRED_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredPlayerCredentials;
    if (parsed?.userId && parsed?.clientToken) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function saveStoredUserCredentials(creds: StoredPlayerCredentials): void {
  try {
    localStorage.setItem(USER_CRED_STORAGE_KEY, JSON.stringify(creds));
  } catch {
    // Ignore quota errors cleanly
  }
}

export function userAuthHeaders(creds: StoredPlayerCredentials | null): Record<string, string> {
  if (!creds) return {};
  return {
    'x-user-id': creds.userId,
    'x-user-token': creds.clientToken,
  };
}

export async function fetchPublicConfig(): Promise<PublicConfigPayload> {
  const res = await fetch('/api/public/config');
  if (!res.ok) throw new Error('Failed to load server configuration');
  return (await res.json()) as PublicConfigPayload;
}

export async function ensureUserSession(profile: PlayerProfile): Promise<{
  creds: StoredPlayerCredentials;
  user: ServerUserRecord;
  daily: DailyQuotaSummary;
  transactions: WalletTransaction[];
}> {
  const existing = loadStoredUserCredentials();
  const res = await fetch('/api/users/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userId: existing?.userId,
      clientToken: existing?.clientToken,
      username: profile.username,
      avatar: profile.avatar,
      player2Name: profile.player2Name,
      player2Avatar: profile.player2Avatar,
    }),
  });
  if (!res.ok) throw new Error('Failed to establish player session');
  const data = (await res.json()) as {
    userId: string;
    clientToken?: string;
    user: ServerUserRecord;
    daily: DailyQuotaSummary;
    transactions: WalletTransaction[];
  };
  const creds: StoredPlayerCredentials = {
    userId: data.userId,
    clientToken: data.clientToken || existing!.clientToken,
  };
  saveStoredUserCredentials(creds);
  return { creds, user: data.user, daily: data.daily, transactions: data.transactions };
}

export async function fetchWalletSnapshot(creds: StoredPlayerCredentials): Promise<{
  user: ServerUserRecord;
  daily: DailyQuotaSummary;
  transactions: WalletTransaction[];
}> {
  const res = await fetch('/api/users/me', {
    headers: userAuthHeaders(creds),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Failed to fetch wallet');
  }
  return (await res.json()) as {
    user: ServerUserRecord;
    daily: DailyQuotaSummary;
    transactions: WalletTransaction[];
  };
}

export async function syncProfileToServer(creds: StoredPlayerCredentials, profile: PlayerProfile): Promise<void> {
  await fetch('/api/users/sync-profile', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...userAuthHeaders(creds),
    },
    body: JSON.stringify({
      username: profile.username,
      avatar: profile.avatar,
      player2Name: profile.player2Name,
      player2Avatar: profile.player2Avatar,
      elo: profile.elo,
      wins: profile.wins,
      losses: profile.losses,
      draws: profile.draws,
      puzzleScore: profile.puzzleScore,
    }),
  }).catch(() => {});
}

export async function claimCompletedMatchReward(
  creds: StoredPlayerCredentials,
  payload: { matchId: string; mode: 'ai' | 'local'; outcome: 'win' | 'loss' | 'draw'; pgn: string; reason: string }
): Promise<{ ok: boolean; pointsAwarded?: number; balanceAfter?: number; error?: string }> {
  const res = await fetch('/api/matches/claim-reward', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...userAuthHeaders(creds),
    },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    pointsAwarded?: number;
    balanceAfter?: number;
    error?: string;
  };
  if (!res.ok) {
    return { ok: false, error: data.error || 'Match reward could not be claimed' };
  }
  return { ok: true, pointsAwarded: data.pointsAwarded, balanceAfter: data.balanceAfter };
}

declare global {
  interface Window {
    AndroidAdMob?: {
      isNativeAdMobAvailable?: () => boolean;
      showRewardedAdWithVerification?: (
        adUnitId: string,
        rewardNonce: string,
        customData: string,
        userId: string
      ) => void;
      showInterstitial?: (adUnitId: string) => void;
    };
    __onProChessAdRewardEarned?: (payload: {
      rewardNonce: string;
      customData: string;
      adUnitId: string;
      platform: string;
    }) => void;
    __onProChessAdFailed?: (payload: { rewardNonce: string; reason: string }) => void;
    __onProChessAdClosedEarly?: (payload: { rewardNonce: string; reason: string }) => void;
  }
}

export const ProtikAdBridge = {
  isNativeAndroidAvailable(): boolean {
    return Boolean(
      typeof window !== 'undefined' &&
        window.AndroidAdMob &&
        typeof window.AndroidAdMob.isNativeAdMobAvailable === 'function' &&
        window.AndroidAdMob.isNativeAdMobAvailable()
    );
  },
  showInterstitialAfterMatch(unitId?: string) {
    if (unitId && window.AndroidAdMob?.showInterstitial) {
      window.AndroidAdMob.showInterstitial(unitId);
    }
  },
};

class SoundFXManager {
  private ctx: AudioContext | null = null;

  private ensureContext() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  play(type: 'move' | 'capture' | 'check' | 'victory', enabled = true) {
    if (!enabled) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.ctx.destination);

    if (type === 'move') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.08);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.085);
    } else if (type === 'capture') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(65, now + 0.14);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (type === 'check') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(580, now);
      osc.frequency.setValueAtTime(760, now + 0.09);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.start(now);
      osc.stop(now + 0.26);
    } else if (type === 'victory') {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        if (!this.ctx) return;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'triangle';
        o.connect(g);
        g.connect(this.ctx.destination);
        o.frequency.setValueAtTime(freq, now + idx * 0.11);
        g.gain.setValueAtTime(0.18, now + idx * 0.11);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.35);
        o.start(now + idx * 0.11);
        o.stop(now + idx * 0.11 + 0.36);
      });
    }
  }
}

export const SoundFX = new SoundFXManager();

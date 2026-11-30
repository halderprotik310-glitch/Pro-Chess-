import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { db, hashSecret } from './db.ts';

const PROCESS_SECRET = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

export function signHmacPayload(payload: string): string {
  return crypto.createHmac('sha256', PROCESS_SECRET).update(payload).digest('hex');
}

export function verifyHmacPayload(payload: string, signatureHex: string): boolean {
  if (!signatureHex || !/^[a-f0-9]{64}$/i.test(signatureHex)) return false;
  const expected = Buffer.from(signHmacPayload(payload), 'hex');
  const received = Buffer.from(signatureHex, 'hex');
  if (expected.length !== received.length) return false;
  return crypto.timingSafeEqual(expected, received);
}

export function isPlainWebsiteUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (/^(https?:|ftp:|javascript:|data:)/i.test(trimmed)) return true;
  if (trimmed.includes('://')) return true;
  if (/^[a-z0-9.-]+\.(com|net|org|io|co|app|xyz|info|biz)(\/|$)/i.test(trimmed)) return true;
  return false;
}

const ADMOB_APP_ID_REGEX = /^ca-app-pub-\d{16}~\d{10}$/;
const ADMOB_UNIT_ID_REGEX = /^ca-app-pub-\d{16}\/\d{10}$/;
const GENERIC_UNIT_REGEX = /^[A-Za-z0-9_.:/-]{4,96}$/;

export function validateAdProviderIds(input: {
  provider: string;
  admob_app_id: string;
  admob_rewarded_unit_id: string;
  admob_banner_unit_id?: string;
  admob_interstitial_unit_id?: string;
  admob_native_unit_id?: string;
  admob_app_open_unit_id?: string;
  sponsor_url?: string;
  strictValidation?: boolean;
}): { ok: boolean; error?: string } {
  const checkFields = [
    { label: 'AdMob App ID', val: input.admob_app_id, kind: 'app' as const },
    { label: 'Rewarded Ad Unit ID', val: input.admob_rewarded_unit_id, kind: 'unit' as const },
    { label: 'Banner Ad Unit ID', val: input.admob_banner_unit_id || '', kind: 'unit' as const },
    { label: 'Interstitial Ad Unit ID', val: input.admob_interstitial_unit_id || '', kind: 'unit' as const },
    { label: 'Native Ad Unit ID', val: input.admob_native_unit_id || '', kind: 'unit' as const },
    { label: 'App Open Ad Unit ID', val: input.admob_app_open_unit_id || '', kind: 'unit' as const },
  ];

  for (const field of checkFields) {
    const val = field.val.trim();
    if (!val && field.label !== 'AdMob App ID' && field.label !== 'Rewarded Ad Unit ID') continue;
    if (!val) {
      return { ok: false, error: `${field.label} cannot be empty.` };
    }
    if (isPlainWebsiteUrl(val)) {
      return {
        ok: false,
        error: `${field.label} cannot be a website URL. Provide a valid ${input.provider === 'google_admob' ? 'Google AdMob' : 'provider'} SDK identifier.`,
      };
    }

    if (input.provider === 'google_admob' && input.strictValidation !== false) {
      if (field.kind === 'app' && !ADMOB_APP_ID_REGEX.test(val)) {
        return {
          ok: false,
          error: `${field.label} must match Google AdMob format (ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY).`,
        };
      }
      if (field.kind === 'unit' && !ADMOB_UNIT_ID_REGEX.test(val)) {
        return {
          ok: false,
          error: `${field.label} must match Google AdMob unit format (ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY).`,
        };
      }
    } else if (!GENERIC_UNIT_REGEX.test(val)) {
      return {
        ok: false,
        error: `${field.label} contains invalid characters.`,
      };
    }
  }

  if (input.sponsor_url && input.sponsor_url.trim()) {
    try {
      const parsed = new URL(input.sponsor_url.trim());
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return { ok: false, error: 'Sponsor destination URL must start with http:// or https://.' };
      }
    } catch {
      return { ok: false, error: 'Sponsor destination URL is not a valid URL.' };
    }
  }

  return { ok: true };
}

export interface AdminContext {
  adminId: number;
  username: string;
  settingsLocked: boolean;
  sessionTokenHash: string;
}

export interface AdminAuthedRequest extends Request {
  admin?: AdminContext;
}

export interface UserContext {
  id: string;
  username: string;
  points_balance: number;
  status: string;
}

export interface UserAuthedRequest extends Request {
  playerUser?: UserContext;
}

export function extractBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  return token.length >= 32 ? token : null;
}

export function requireAdminAuth(req: AdminAuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Administrator authentication required.' });
    return;
  }
  const tokenHash = hashSecret(token);
  const row = db
    .prepare(
      `SELECT s.admin_id, s.expires_at, s.token_hash, a.username, a.settings_locked
       FROM admin_sessions s
       JOIN admins a ON a.id = s.admin_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as
    | {
        admin_id: number;
        expires_at: string;
        token_hash: string;
        username: string;
        settings_locked: number;
      }
    | undefined;

  if (!row) {
    res.status(401).json({ error: 'Invalid or expired administrator session.' });
    return;
  }

  if (new Date(row.expires_at).getTime() <= Date.now()) {
    db.prepare(`DELETE FROM admin_sessions WHERE token_hash = ?`).run(tokenHash);
    res.status(401).json({ error: 'Administrator session expired. Please sign in again.' });
    return;
  }

  req.admin = {
    adminId: row.admin_id,
    username: row.username,
    settingsLocked: Boolean(row.settings_locked),
    sessionTokenHash: row.token_hash,
  };
  next();
}

export function requireUnlockedAdmin(req: AdminAuthedRequest, res: Response, next: NextFunction): void {
  if (!req.admin) {
    res.status(401).json({ error: 'Administrator authentication required.' });
    return;
  }
  if (req.admin.settingsLocked) {
    res.status(423).json({
      error: 'Admin Settings are currently LOCKED. Unlock them in Admin Lock Settings before making changes.',
    });
    return;
  }
  next();
}

export function requireActiveUser(req: UserAuthedRequest, res: Response, next: NextFunction): void {
  const userId = String(req.headers['x-user-id'] || '').trim();
  const userToken = String(req.headers['x-user-token'] || '').trim();

  if (!userId || !userToken) {
    res.status(401).json({ error: 'Player session required.' });
    return;
  }

  const user = db
    .prepare(`SELECT id, username, points_balance, status, client_token_hash FROM users WHERE id = ?`)
    .get(userId) as
    | { id: string; username: string; points_balance: number; status: string; client_token_hash: string }
    | undefined;

  if (!user) {
    res.status(401).json({ error: 'Player profile not registered on server.' });
    return;
  }

  const providedHash = Buffer.from(hashSecret(userToken), 'hex');
  const storedHash = Buffer.from(user.client_token_hash, 'hex');
  if (providedHash.length !== storedHash.length || !crypto.timingSafeEqual(providedHash, storedHash)) {
    res.status(401).json({ error: 'Invalid player session token.' });
    return;
  }

  if (user.status !== 'active') {
    res.status(403).json({ error: 'This player account has been disabled by an administrator.' });
    return;
  }

  req.playerUser = {
    id: user.id,
    username: user.username,
    points_balance: user.points_balance,
    status: user.status,
  };
  next();
}

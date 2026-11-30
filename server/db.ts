import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'prochess.sqlite');
export const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function hashSecret(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt ?? crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

export function verifyPassword(password: string, storedHash: string, storedSalt: string): boolean {
  const derived = crypto.scryptSync(password, storedSalt, 64);
  const target = Buffer.from(storedHash, 'hex');
  if (derived.length !== target.length) return false;
  return crypto.timingSafeEqual(derived, target);
}

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      settings_locked INTEGER NOT NULL DEFAULT 0,
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admin_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      ip_address TEXT,
      user_agent TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      avatar TEXT NOT NULL DEFAULT '👑',
      player2_name TEXT NOT NULL DEFAULT 'Player 2',
      player2_avatar TEXT NOT NULL DEFAULT '⚔️',
      elo INTEGER NOT NULL DEFAULT 1200,
      wins INTEGER NOT NULL DEFAULT 0,
      losses INTEGER NOT NULL DEFAULT 0,
      draws INTEGER NOT NULL DEFAULT 0,
      puzzle_score INTEGER NOT NULL DEFAULT 0,
      points_balance INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active',
      flagged_suspicious INTEGER NOT NULL DEFAULT 0,
      flag_reason TEXT NOT NULL DEFAULT '',
      client_token_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL,
      amount INTEGER NOT NULL,
      balance_after INTEGER NOT NULL,
      reference_id TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'completed',
      created_by TEXT NOT NULL DEFAULT 'system',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ad_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      provider TEXT NOT NULL DEFAULT 'google_admob',
      environment_mode TEXT NOT NULL DEFAULT 'TEST',
      admob_app_id TEXT NOT NULL DEFAULT 'ca-app-pub-5166694059080293~4669749929',
      admob_rewarded_unit_id TEXT NOT NULL DEFAULT 'ca-app-pub-5166694059080293/7827551258',
      admob_banner_unit_id TEXT NOT NULL DEFAULT 'ca-app-pub-5166694059080293/4122955018',
      admob_interstitial_unit_id TEXT NOT NULL DEFAULT 'ca-app-pub-5166694059080293/4379260831',
      admob_native_unit_id TEXT NOT NULL DEFAULT 'ca-app-pub-5166694059080293/8073421279',
      admob_app_open_unit_id TEXT NOT NULL DEFAULT 'ca-app-pub-5166694059080293/1632523044',
      test_app_id TEXT NOT NULL DEFAULT 'ca-app-pub-3940256099942544~3347511713',
      test_rewarded_unit_id TEXT NOT NULL DEFAULT 'ca-app-pub-3940256099942544/5224354917',
      rewarded_ads_enabled INTEGER NOT NULL DEFAULT 1,
      reward_enabled INTEGER NOT NULL DEFAULT 1,
      reward_amount INTEGER NOT NULL DEFAULT 50,
      match_reward_amount INTEGER NOT NULL DEFAULT 50,
      daily_reward_limit INTEGER NOT NULL DEFAULT 10,
      cooldown_seconds INTEGER NOT NULL DEFAULT 30,
      ssv_verification_mode TEXT NOT NULL DEFAULT 'admob_ecdsa_or_bridge',
      sponsor_text TEXT NOT NULL DEFAULT '',
      sponsor_url TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ad_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      reward_nonce TEXT NOT NULL,
      provider TEXT NOT NULL,
      environment_mode TEXT NOT NULL,
      event_type TEXT NOT NULL,
      failure_reason TEXT NOT NULL DEFAULT '',
      estimated_revenue_usd REAL NOT NULL DEFAULT 0,
      revenue_source TEXT NOT NULL DEFAULT 'unreported',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ad_reward_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      reward_nonce TEXT NOT NULL UNIQUE,
      transaction_id INTEGER NOT NULL,
      provider TEXT NOT NULL,
      ad_unit_id TEXT NOT NULL,
      points_awarded INTEGER NOT NULL,
      verified_via TEXT NOT NULL,
      ssv_key_id TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS match_rewards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      match_id TEXT NOT NULL UNIQUE,
      mode TEXT NOT NULL,
      outcome TEXT NOT NULL,
      moves_count INTEGER NOT NULL,
      points_awarded INTEGER NOT NULL,
      transaction_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ai_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      ai_enabled INTEGER NOT NULL DEFAULT 1,
      ai_provider TEXT NOT NULL DEFAULT 'google_gemini',
      chat_model TEXT NOT NULL DEFAULT 'gemini-4-hydrogen',
      chat_daily_limit INTEGER NOT NULL DEFAULT 40,
      system_prompt TEXT NOT NULL DEFAULT 'You are PRO CHESS AI by Protik — an all-capable intelligent companion and Grandmaster chess coach. You can help with anything the user asks: chess strategy, FEN/PGN analysis, openings, puzzles, coding, math, writing, study, general knowledge, and daily productivity. Be accurate, concise, helpful, and encouraging.',
      temperature REAL NOT NULL DEFAULT 0.6,
      image_gen_enabled INTEGER NOT NULL DEFAULT 1,
      image_provider TEXT NOT NULL DEFAULT 'google_gemini',
      image_model TEXT NOT NULL DEFAULT 'gemini-nano-banana-2.1',
      image_cost_points INTEGER NOT NULL DEFAULT 10,
      image_daily_limit INTEGER NOT NULL DEFAULT 10,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai_chat_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'en',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ai_chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      role TEXT NOT NULL,
      text TEXT NOT NULL,
      model TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (session_id) REFERENCES ai_chat_sessions(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ai_usage_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      model TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS image_generation_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      prompt TEXT NOT NULL,
      aspect_ratio TEXT NOT NULL DEFAULT '1:1',
      model TEXT NOT NULL,
      points_deducted INTEGER NOT NULL DEFAULT 0,
      transaction_id INTEGER,
      status TEXT NOT NULL,
      error_message TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS feature_flags (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      ai_assistant INTEGER NOT NULL DEFAULT 1,
      image_generation INTEGER NOT NULL DEFAULT 1,
      rewarded_ads INTEGER NOT NULL DEFAULT 1,
      match_rewards INTEGER NOT NULL DEFAULT 1,
      puzzles INTEGER NOT NULL DEFAULT 1,
      online_rooms INTEGER NOT NULL DEFAULT 1,
      sound_effects INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS security_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      session_ttl_minutes INTEGER NOT NULL DEFAULT 240,
      max_failed_logins INTEGER NOT NULL DEFAULT 5,
      lockout_minutes INTEGER NOT NULL DEFAULT 15,
      require_strict_unit_validation INTEGER NOT NULL DEFAULT 1,
      anti_fraud_cooldown_enabled INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS revenue_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      period_label TEXT NOT NULL,
      provider TEXT NOT NULL,
      estimated_network_usd REAL NOT NULL DEFAULT 0,
      finalized_payout_usd REAL NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'USD',
      status TEXT NOT NULL DEFAULT 'estimated',
      notes TEXT NOT NULL DEFAULT '',
      recorded_by TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  db.prepare(`INSERT OR IGNORE INTO ad_settings (id) VALUES (1)`).run();
  db.prepare(`INSERT OR IGNORE INTO ai_settings (id) VALUES (1)`).run();
  db.prepare(`
    UPDATE ai_settings
    SET system_prompt = 'You are PRO CHESS AI by Protik — an all-capable intelligent companion and Grandmaster chess coach. You can help with anything the user asks: chess strategy, FEN/PGN analysis, openings, puzzles, coding, math, writing, study, general knowledge, and daily productivity. Be accurate, concise, helpful, and encouraging.'
    WHERE id = 1
      AND system_prompt LIKE 'You are PRO CHESS AI by Protik%'
      AND system_prompt NOT LIKE '%all-capable%'
  `).run();
  db.prepare(`
    UPDATE ai_settings
    SET image_model = 'gemini-nano-banana-2.1'
    WHERE id = 1 AND image_model = 'gemini-3.1-flash-lite-image'
  `).run();
  db.prepare(`INSERT OR IGNORE INTO feature_flags (id) VALUES (1)`).run();
  db.prepare(`INSERT OR IGNORE INTO security_settings (id) VALUES (1)`).run();

  // Seed initial admin ONLY if environment ADMIN_PASSCODE is explicitly provided and no admin exists yet.
  const adminCount = (db.prepare(`SELECT COUNT(*) AS cnt FROM admins`).get() as { cnt: number }).cnt;
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (adminCount === 0 && envPass && envPass.length >= 8) {
    const { hash, salt } = hashPassword(envPass);
    db.prepare(`INSERT INTO admins (username, password_hash, password_salt) VALUES (?, ?, ?)`)
      .run('protik_admin', hash, salt);
  }
}

initDatabase();

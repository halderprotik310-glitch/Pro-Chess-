import express, { type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { Chess } from 'chess.js';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { db, hashPassword, hashSecret, verifyPassword } from './server/db.ts';
import {
  type AdminAuthedRequest,
  type UserAuthedRequest,
  requireActiveUser,
  requireAdminAuth,
  requireUnlockedAdmin,
  signHmacPayload,
  validateAdProviderIds,
  verifyHmacPayload,
} from './server/security.ts';
import { verifyAdMobSsvQuery } from './server/admobVerify.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.use(express.json({ limit: '2mb' }));

function getGeminiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getPublicConfigPayload() {
  const ad = db.prepare(`SELECT * FROM ad_settings WHERE id = 1`).get() as Record<string, any>;
  const ai = db.prepare(`SELECT * FROM ai_settings WHERE id = 1`).get() as Record<string, any>;
  const flags = db.prepare(`SELECT * FROM feature_flags WHERE id = 1`).get() as Record<string, any>;
  const isTest = ad.environment_mode === 'TEST';

  return {
    ads: {
      provider: ad.provider,
      environmentMode: ad.environment_mode,
      activeAppId: isTest ? ad.test_app_id : ad.admob_app_id,
      activeRewardedUnitId: isTest ? ad.test_rewarded_unit_id : ad.admob_rewarded_unit_id,
      activeBannerUnitId: isTest ? 'ca-app-pub-3940256099942544/6300978111' : ad.admob_banner_unit_id,
      activeInterstitialUnitId: isTest ? 'ca-app-pub-3940256099942544/1033173712' : ad.admob_interstitial_unit_id,
      activeNativeUnitId: isTest ? 'ca-app-pub-3940256099942544/2247696110' : ad.admob_native_unit_id,
      activeAppOpenUnitId: isTest ? 'ca-app-pub-3940256099942544/9257395921' : ad.admob_app_open_unit_id,
      rewardedAdsEnabled: Boolean(ad.rewarded_ads_enabled) && Boolean(flags.rewarded_ads),
      rewardEnabled: Boolean(ad.reward_enabled),
      rewardAmount: ad.reward_amount,
      matchRewardAmount: ad.match_reward_amount,
      dailyRewardLimit: ad.daily_reward_limit,
      cooldownSeconds: ad.cooldown_seconds,
      sponsorText: ad.sponsor_text,
      sponsorUrl: ad.sponsor_url,
    },
    ai: {
      aiEnabled: Boolean(ai.ai_enabled) && Boolean(flags.ai_assistant),
      provider: ai.ai_provider,
      chatModel: ai.chat_model,
      chatDailyLimit: ai.chat_daily_limit,
      imageGenEnabled: Boolean(ai.image_gen_enabled) && Boolean(flags.image_generation),
      imageModel: ai.image_model,
      imageCostPoints: ai.image_cost_points,
      imageDailyLimit: ai.image_daily_limit,
      geminiConfigured: Boolean(getGeminiClient()),
    },
    features: {
      aiAssistant: Boolean(flags.ai_assistant),
      imageGeneration: Boolean(flags.image_generation),
      rewardedAds: Boolean(flags.rewarded_ads),
      matchRewards: Boolean(flags.match_rewards),
      puzzles: Boolean(flags.puzzles),
      onlineRooms: Boolean(flags.online_rooms),
      soundEffects: Boolean(flags.sound_effects),
    },
  };
}

function getDailyCounts(userId: string) {
  const adsToday = (
    db
      .prepare(
        `SELECT COUNT(*) AS cnt FROM ad_reward_records WHERE user_id = ? AND date(created_at) = date('now')`
      )
      .get(userId) as { cnt: number }
  ).cnt;

  const chatsToday = (
    db
      .prepare(
        `SELECT COUNT(*) AS cnt FROM ai_usage_logs WHERE user_id = ? AND kind = 'chat' AND status = 'success' AND date(created_at) = date('now')`
      )
      .get(userId) as { cnt: number }
  ).cnt;

  const imagesToday = (
    db
      .prepare(
        `SELECT COUNT(*) AS cnt FROM ai_usage_logs WHERE user_id = ? AND kind = 'image' AND status = 'success' AND date(created_at) = date('now')`
      )
      .get(userId) as { cnt: number }
  ).cnt;

  return { adsToday, chatsToday, imagesToday };
}

/* ========================================================================= */
/* PUBLIC CONFIG & HEALTH                                                    */
/* ========================================================================= */
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, service: 'pro-chess-platform', timestamp: new Date().toISOString() });
});

app.get('/api/public/config', (_req: Request, res: Response) => {
  res.json(getPublicConfigPayload());
});

/* ========================================================================= */
/* USER SESSION, PROFILE SYNC & WALLET                                       */
/* ========================================================================= */
app.post('/api/users/session', (req: Request, res: Response) => {
  const body = req.body || {};
  const existingId = typeof body.userId === 'string' ? body.userId.trim() : '';
  const existingToken = typeof body.clientToken === 'string' ? body.clientToken.trim() : '';
  const username = String(body.username || 'ProtikPlayer').trim().slice(0, 24) || 'ProtikPlayer';
  const avatar = String(body.avatar || '👑').slice(0, 8) || '👑';
  const player2Name = String(body.player2Name || 'Player 2').trim().slice(0, 24) || 'Player 2';
  const player2Avatar = String(body.player2Avatar || '⚔️').slice(0, 8) || '⚔️';

  if (existingId && existingToken) {
    const user = db.prepare(`SELECT * FROM users WHERE id = ?`).get(existingId) as Record<string, any> | undefined;
    if (user) {
      const providedHash = Buffer.from(hashSecret(existingToken), 'hex');
      const storedHash = Buffer.from(String(user.client_token_hash), 'hex');
      if (providedHash.length === storedHash.length && crypto.timingSafeEqual(providedHash, storedHash)) {
        const transactions = db
          .prepare(`SELECT id, type, amount, balance_after, reference_id, description, status, created_at FROM transactions WHERE user_id = ? ORDER BY id DESC LIMIT 30`)
          .all(existingId);
        res.json({
          userId: user.id,
          user: {
            id: user.id,
            username: user.username,
            avatar: user.avatar,
            player2Name: user.player2_name,
            player2Avatar: user.player2_avatar,
            elo: user.elo,
            wins: user.wins,
            losses: user.losses,
            draws: user.draws,
            puzzleScore: user.puzzle_score,
            pointsBalance: user.points_balance,
            status: user.status,
          },
          daily: getDailyCounts(user.id),
          transactions,
        });
        return;
      }
    }
  }

  const newUserId = `usr_${crypto.randomBytes(10).toString('hex')}`;
  const rawToken = crypto.randomBytes(24).toString('hex');
  const tokenHash = hashSecret(rawToken);

  db.prepare(
    `INSERT INTO users (id, username, avatar, player2_name, player2_avatar, client_token_hash)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(newUserId, username, avatar, player2Name, player2Avatar, tokenHash);

  res.status(201).json({
    userId: newUserId,
    clientToken: rawToken,
    user: {
      id: newUserId,
      username,
      avatar,
      player2Name,
      player2Avatar,
      elo: 1200,
      wins: 0,
      losses: 0,
      draws: 0,
      puzzleScore: 0,
      pointsBalance: 0,
      status: 'active',
    },
    daily: getDailyCounts(newUserId),
    transactions: [],
  });
});

app.get('/api/users/me', requireActiveUser, (req: UserAuthedRequest, res: Response) => {
  const userId = req.playerUser!.id;
  const user = db.prepare(`SELECT * FROM users WHERE id = ?`).get(userId) as Record<string, any>;
  const transactions = db
    .prepare(`SELECT id, type, amount, balance_after, reference_id, description, status, created_at FROM transactions WHERE user_id = ? ORDER BY id DESC LIMIT 40`)
    .all(userId);
  res.json({
    user: {
      id: user.id,
      username: user.username,
      avatar: user.avatar,
      player2Name: user.player2_name,
      player2Avatar: user.player2_avatar,
      elo: user.elo,
      wins: user.wins,
      losses: user.losses,
      draws: user.draws,
      puzzleScore: user.puzzle_score,
      pointsBalance: user.points_balance,
      status: user.status,
    },
    daily: getDailyCounts(userId),
    transactions,
  });
});

app.post('/api/users/sync-profile', requireActiveUser, (req: UserAuthedRequest, res: Response) => {
  const userId = req.playerUser!.id;
  const body = req.body || {};
  const username = String(body.username || 'ProtikPlayer').trim().slice(0, 24) || 'ProtikPlayer';
  const avatar = String(body.avatar || '👑').slice(0, 8) || '👑';
  const player2Name = String(body.player2Name || 'Player 2').trim().slice(0, 24) || 'Player 2';
  const player2Avatar = String(body.player2Avatar || '⚔️').slice(0, 8) || '⚔️';
  const elo = Math.max(400, Math.min(3500, Math.floor(Number(body.elo) || 1200)));
  const wins = Math.max(0, Math.floor(Number(body.wins) || 0));
  const losses = Math.max(0, Math.floor(Number(body.losses) || 0));
  const draws = Math.max(0, Math.floor(Number(body.draws) || 0));
  const puzzleScore = Math.max(0, Math.floor(Number(body.puzzleScore) || 0));

  db.prepare(
    `UPDATE users SET username = ?, avatar = ?, player2_name = ?, player2_avatar = ?, elo = ?, wins = ?, losses = ?, draws = ?, puzzle_score = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(username, avatar, player2Name, player2Avatar, elo, wins, losses, draws, puzzleScore, userId);

  res.json({ ok: true });
});

/* ========================================================================= */
/* MATCH COMPLETION REWARDS (IDEMPOTENT PER MATCH ID)                        */
/* ========================================================================= */
app.post('/api/matches/claim-reward', requireActiveUser, (req: UserAuthedRequest, res: Response) => {
  const userId = req.playerUser!.id;
  const flags = db.prepare(`SELECT match_rewards FROM feature_flags WHERE id = 1`).get() as { match_rewards: number };
  if (!flags.match_rewards) {
    res.status(403).json({ error: 'Match rewards are currently disabled by the administrator.' });
    return;
  }

  const body = req.body || {};
  const matchId = String(body.matchId || '').trim();
  const mode = body.mode === 'local' ? 'local' : 'ai';
  const outcome = body.outcome === 'win' || body.outcome === 'loss' || body.outcome === 'draw' ? body.outcome : 'draw';
  const pgn = String(body.pgn || '').trim();
  const reason = String(body.reason || '').trim();

  if (!matchId || matchId.length < 8 || matchId.length > 80) {
    res.status(400).json({ error: 'Valid matchId is required.' });
    return;
  }

  const chess = new Chess();
  if (pgn) {
    try {
      chess.loadPgn(pgn);
    } catch {
      res.status(400).json({ error: 'Invalid match PGN payload.' });
      return;
    }
  }
  const plies = chess.history().length;
  const isResignedEligible = reason.toLowerCase().includes('resign') && plies >= 4;
  const isDrawAgreedEligible = reason.toLowerCase().includes('draw') && plies >= 8;
  if (!chess.isGameOver() && !isResignedEligible && !isDrawAgreedEligible) {
    res.status(400).json({ error: 'Match does not meet completion eligibility criteria (minimum moves or game over).' });
    return;
  }

  const adSettings = db.prepare(`SELECT match_reward_amount FROM ad_settings WHERE id = 1`).get() as {
    match_reward_amount: number;
  };
  const rewardPoints = Math.max(0, Math.min(500, adSettings.match_reward_amount || 50));

  try {
    const result = db.transaction(() => {
      const existing = db.prepare(`SELECT id, points_awarded FROM match_rewards WHERE match_id = ?`).get(matchId) as
        | { id: number; points_awarded: number }
        | undefined;
      if (existing) {
        return { alreadyClaimed: true, pointsAwarded: 0 };
      }

      const user = db.prepare(`SELECT points_balance FROM users WHERE id = ?`).get(userId) as { points_balance: number };
      const nextBalance = user.points_balance + rewardPoints;

      db.prepare(`UPDATE users SET points_balance = ?, updated_at = datetime('now') WHERE id = ?`).run(nextBalance, userId);

      const txInfo = db
        .prepare(
          `INSERT INTO transactions (user_id, type, amount, balance_after, reference_id, description, status, created_by)
           VALUES (?, 'match_reward', ?, ?, ?, ?, 'completed', 'match_engine')`
        )
        .run(
          userId,
          rewardPoints,
          nextBalance,
          matchId,
          `Completed eligible ${mode.toUpperCase()} chess match (${outcome}, ${plies} plies)`
        );

      db.prepare(
        `INSERT INTO match_rewards (user_id, match_id, mode, outcome, moves_count, points_awarded, transaction_id)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(userId, matchId, mode, outcome, plies, rewardPoints, txInfo.lastInsertRowid);

      return { alreadyClaimed: false, pointsAwarded: rewardPoints, balanceAfter: nextBalance };
    })();

    if (result.alreadyClaimed) {
      res.status(409).json({ error: 'Reward already claimed for this match.' });
      return;
    }

    res.json({
      ok: true,
      pointsAwarded: result.pointsAwarded,
      balanceAfter: result.balanceAfter,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to process match reward.' });
  }
});

/* ========================================================================= */
/* REWARDED ADS WORKFLOW & ADMOB SSV VERIFICATION                            */
/* ========================================================================= */
app.post('/api/ads/session', requireActiveUser, (req: UserAuthedRequest, res: Response) => {
  const userId = req.playerUser!.id;
  const ad = db.prepare(`SELECT * FROM ad_settings WHERE id = 1`).get() as Record<string, any>;
  const flags = db.prepare(`SELECT rewarded_ads FROM feature_flags WHERE id = 1`).get() as { rewarded_ads: number };
  const sec = db.prepare(`SELECT anti_fraud_cooldown_enabled FROM security_settings WHERE id = 1`).get() as {
    anti_fraud_cooldown_enabled: number;
  };

  if (!flags.rewarded_ads || !ad.rewarded_ads_enabled) {
    res.status(403).json({ error: 'Rewarded ads are currently disabled by the administrator.' });
    return;
  }

  const activeUnitId = ad.environment_mode === 'TEST' ? ad.test_rewarded_unit_id : ad.admob_rewarded_unit_id;
  const activeAppId = ad.environment_mode === 'TEST' ? ad.test_app_id : ad.admob_app_id;

  const unitCheck = validateAdProviderIds({
    provider: ad.provider,
    admob_app_id: activeAppId,
    admob_rewarded_unit_id: activeUnitId,
    strictValidation: ad.provider === 'google_admob',
  });
  if (!unitCheck.ok) {
    res.status(400).json({ error: unitCheck.error || 'Rewarded Ad configuration is invalid.' });
    return;
  }

  const { adsToday } = getDailyCounts(userId);
  if (ad.daily_reward_limit > 0 && adsToday >= ad.daily_reward_limit) {
    res.status(429).json({
      error: `Daily rewarded ad limit reached (${adsToday}/${ad.daily_reward_limit}). Come back tomorrow.`,
    });
    return;
  }

  if (sec.anti_fraud_cooldown_enabled && ad.cooldown_seconds > 0) {
    const lastAd = db
      .prepare(`SELECT created_at FROM ad_reward_records WHERE user_id = ? ORDER BY id DESC LIMIT 1`)
      .get(userId) as { created_at: string } | undefined;
    if (lastAd) {
      const elapsedSec = Math.floor((Date.now() - new Date(`${lastAd.created_at}Z`).getTime()) / 1000);
      if (elapsedSec < ad.cooldown_seconds) {
        res.status(429).json({
          error: `Cooldown active. Please wait ${ad.cooldown_seconds - elapsedSec}s before starting another rewarded ad.`,
        });
        return;
      }
    }
  }

  const rewardNonce = crypto.randomUUID();
  const issuedAt = Date.now();
  const payload = `${rewardNonce}|${userId}|${issuedAt}`;
  const sig = signHmacPayload(payload);
  const customData = `${payload}|${sig}`;

  db.prepare(
    `INSERT INTO ad_events (user_id, reward_nonce, provider, environment_mode, event_type)
     VALUES (?, ?, ?, ?, 'requested')`
  ).run(userId, rewardNonce, ad.provider, ad.environment_mode);

  res.json({
    rewardNonce,
    customData,
    provider: ad.provider,
    environmentMode: ad.environment_mode,
    appId: activeAppId,
    rewardedUnitId: activeUnitId,
    rewardEnabled: Boolean(ad.reward_enabled),
    rewardAmount: ad.reward_amount,
  });
});

function creditVerifiedAdReward(opts: {
  userId: string;
  rewardNonce: string;
  verifiedVia: 'admob_ssv' | 'android_sdk_callback' | 'google_ima_web_sdk';
  adUnitId: string;
  ssvKeyId?: string;
}) {
  return db.transaction(() => {
    const existingReward = db
      .prepare(`SELECT id, points_awarded FROM ad_reward_records WHERE reward_nonce = ?`)
      .get(opts.rewardNonce) as { id: number; points_awarded: number } | undefined;
    if (existingReward) {
      const u = db.prepare(`SELECT points_balance FROM users WHERE id = ?`).get(opts.userId) as { points_balance: number };
      return { alreadyProcessed: true, pointsAwarded: existingReward.points_awarded, balanceAfter: u.points_balance };
    }

    const ad = db.prepare(`SELECT * FROM ad_settings WHERE id = 1`).get() as Record<string, any>;
    const flags = db.prepare(`SELECT rewarded_ads FROM feature_flags WHERE id = 1`).get() as { rewarded_ads: number };
    if (!flags.rewarded_ads || !ad.rewarded_ads_enabled) {
      throw new Error('Rewarded ads are disabled.');
    }

    const reqEvent = db
      .prepare(
        `SELECT id, created_at FROM ad_events WHERE reward_nonce = ? AND user_id = ? AND event_type = 'requested' LIMIT 1`
      )
      .get(opts.rewardNonce, opts.userId) as { id: number; created_at: string } | undefined;

    if (!reqEvent) {
      throw new Error('No valid server-issued ad session found for this reward nonce.');
    }

    const ageMs = Date.now() - new Date(`${reqEvent.created_at}Z`).getTime();
    if (ageMs > 20 * 60 * 1000) {
      throw new Error('Ad reward session expired.');
    }

    const { adsToday } = getDailyCounts(opts.userId);
    if (ad.daily_reward_limit > 0 && adsToday >= ad.daily_reward_limit) {
      throw new Error('Daily rewarded ad limit reached.');
    }

    const awardPoints = ad.reward_enabled ? Math.max(0, Math.min(500, ad.reward_amount || 50)) : 0;
    const user = db.prepare(`SELECT points_balance FROM users WHERE id = ?`).get(opts.userId) as { points_balance: number };
    const nextBalance = user.points_balance + awardPoints;

    db.prepare(`UPDATE users SET points_balance = ?, updated_at = datetime('now') WHERE id = ?`).run(nextBalance, opts.userId);

    const txInfo = db
      .prepare(
        `INSERT INTO transactions (user_id, type, amount, balance_after, reference_id, description, status, created_by)
         VALUES (?, 'ad_reward', ?, ?, ?, ?, 'completed', ?)`
      )
      .run(
        opts.userId,
        awardPoints,
        nextBalance,
        opts.rewardNonce,
        `Verified rewarded ad completion (${ad.provider} · ${ad.environment_mode})`,
        opts.verifiedVia
      );

    db.prepare(
      `INSERT INTO ad_reward_records (user_id, reward_nonce, transaction_id, provider, ad_unit_id, points_awarded, verified_via, ssv_key_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      opts.userId,
      opts.rewardNonce,
      txInfo.lastInsertRowid,
      ad.provider,
      opts.adUnitId,
      awardPoints,
      opts.verifiedVia,
      opts.ssvKeyId || ''
    );

    db.prepare(
      `INSERT INTO ad_events (user_id, reward_nonce, provider, environment_mode, event_type)
       VALUES (?, ?, ?, ?, 'completed')`
    ).run(opts.userId, opts.rewardNonce, ad.provider, ad.environment_mode);

    return { alreadyProcessed: false, pointsAwarded: awardPoints, balanceAfter: nextBalance };
  })();
}

// Google AdMob SSV Webhook Endpoint (called directly by Google servers when SSV is configured in AdMob console)
app.get('/api/ads/ssv-callback', async (req: Request, res: Response) => {
  const result = await verifyAdMobSsvQuery(req.originalUrl);
  if (!result.verified) {
    res.status(400).send(result.reason || 'Invalid SSV signature');
    return;
  }

  const parts = result.customData.split('|');
  if (parts.length !== 4) {
    res.status(400).send('Invalid custom_data payload');
    return;
  }
  const [rewardNonce, userId, issuedAt, sig] = parts;
  if (!verifyHmacPayload(`${rewardNonce}|${userId}|${issuedAt}`, sig)) {
    res.status(400).send('Custom data HMAC verification failed');
    return;
  }

  try {
    creditVerifiedAdReward({
      userId,
      rewardNonce,
      verifiedVia: 'admob_ssv',
      adUnitId: result.adUnit,
      ssvKeyId: result.keyId,
    });
    res.status(200).send('OK');
  } catch (err) {
    res.status(400).send(err instanceof Error ? err.message : 'Reward processing failed');
  }
});

// Android WebView SDK & Web Google IMA SDK Reward Verification Endpoint
app.post('/api/ads/verify-reward', requireActiveUser, (req: UserAuthedRequest, res: Response) => {
  const userId = req.playerUser!.id;
  const body = req.body || {};
  const customData = String(body.customData || '').trim();
  const rewardNonce = String(body.rewardNonce || '').trim();
  const adUnitId = String(body.adUnitId || '').trim();
  const platform = String(body.platform || '').trim();

  if (platform !== 'android_webview_admob' && platform !== 'web_google_ima_sdk') {
    db.prepare(
      `INSERT INTO ad_events (user_id, reward_nonce, provider, environment_mode, event_type, failure_reason)
       VALUES (?, ?, 'google_admob', 'UNKNOWN', 'verification_failed', 'Rejected unsupported SDK claim')`
    ).run(userId, rewardNonce || 'missing');
    res.status(403).json({
      error: 'Reward verification requires Google Mobile Ads SDK (Android) or Google IMA Video SDK (Web). No points awarded.',
    });
    return;
  }

  const parts = customData.split('|');
  if (parts.length !== 4 || parts[0] !== rewardNonce || parts[1] !== userId) {
    res.status(400).json({ error: 'Malformed or mismatched reward verification payload.' });
    return;
  }
  const [n, u, issuedAt, sig] = parts;
  if (!verifyHmacPayload(`${n}|${u}|${issuedAt}`, sig)) {
    db.prepare(
      `INSERT INTO ad_events (user_id, reward_nonce, provider, environment_mode, event_type, failure_reason)
       VALUES (?, ?, 'google_admob', 'UNKNOWN', 'verification_failed', 'Invalid HMAC proof')`
    ).run(userId, rewardNonce);
    res.status(403).json({ error: 'Reward signature verification failed.' });
    return;
  }

  const ad = db.prepare(`SELECT ssv_verification_mode, environment_mode FROM ad_settings WHERE id = 1`).get() as {
    ssv_verification_mode: string;
    environment_mode: string;
  };

  if (platform === 'web_google_ima_sdk') {
    if (ad.environment_mode !== 'TEST') {
      res.status(403).json({
        error: 'Live PRODUCTION AdMob rewarded units require the native Android Google Mobile Ads SDK. Switch to TEST mode in Admin or run inside the Android app.',
      });
      return;
    }
    const elapsedMs = Date.now() - Number(issuedAt);
    if (!Number.isFinite(elapsedMs) || elapsedMs < 4000) {
      res.status(400).json({ error: 'Video ad playback did not meet minimum verified duration.' });
      return;
    }
  }

  if (platform === 'android_webview_admob' && ad.ssv_verification_mode === 'strict_ecdsa_only') {
    const ssvRow = db.prepare(`SELECT id, points_awarded FROM ad_reward_records WHERE reward_nonce = ?`).get(rewardNonce) as
      | { id: number; points_awarded: number }
      | undefined;
    if (!ssvRow) {
      res.status(202).json({
        pendingSsv: true,
        message: 'Waiting for Google AdMob Server-Side Verification callback before crediting points.',
      });
      return;
    }
  }

  try {
    const credited = creditVerifiedAdReward({
      userId,
      rewardNonce,
      verifiedVia: platform === 'android_webview_admob' ? 'android_sdk_callback' : 'google_ima_web_sdk',
      adUnitId: adUnitId || (platform === 'web_google_ima_sdk' ? 'google_ima_html5_test' : ''),
    });
    res.json({
      ok: true,
      alreadyProcessed: credited.alreadyProcessed,
      pointsAwarded: credited.pointsAwarded,
      balanceAfter: credited.balanceAfter,
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Reward verification failed.' });
  }
});

app.post('/api/ads/log-failure', requireActiveUser, (req: UserAuthedRequest, res: Response) => {
  const userId = req.playerUser!.id;
  const body = req.body || {};
  const rewardNonce = String(body.rewardNonce || 'none').slice(0, 80);
  const eventType = body.eventType === 'closed_early' ? 'closed_early' : 'failed';
  const reason = String(body.reason || 'Ad failed or closed before reward earned').slice(0, 200);
  const ad = db.prepare(`SELECT provider, environment_mode FROM ad_settings WHERE id = 1`).get() as {
    provider: string;
    environment_mode: string;
  };

  db.prepare(
    `INSERT INTO ad_events (user_id, reward_nonce, provider, environment_mode, event_type, failure_reason)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(userId, rewardNonce, ad.provider, ad.environment_mode, eventType, reason);

  res.json({ ok: true, pointsAwarded: 0 });
});

/* ========================================================================= */
/* PRO CHESS AI ASSISTANT, PERSISTENT CHAT HISTORY & IMAGE GENERATION        */
/* ========================================================================= */
const LANGUAGE_DIRECTIVES: Record<'en' | 'bn' | 'hi', string> = {
  en: 'Respond in clear, natural English.',
  bn: 'Respond in natural, fluent Bengali (বাংলা script). Keep chess algebraic notation (e.g., Nf3, O-O, Qxd5) clear.',
  hi: 'Respond in natural, fluent Hindi (हिन्दी Devanagari script). Keep chess algebraic notation (e.g., Nf3, O-O, Qxd5) clear.',
};

app.get('/api/ai/chats', requireActiveUser, (req: UserAuthedRequest, res: Response) => {
  const userId = req.playerUser!.id;
  const sessions = db
    .prepare(
      `SELECT s.id, s.title, s.language, s.created_at, s.updated_at,
              (SELECT COUNT(*) FROM ai_chat_messages m WHERE m.session_id = s.id) AS message_count,
              (SELECT m2.text FROM ai_chat_messages m2 WHERE m2.session_id = s.id ORDER BY m2.id DESC LIMIT 1) AS last_preview
       FROM ai_chat_sessions s
       WHERE s.user_id = ?
       ORDER BY s.updated_at DESC, s.rowid DESC
       LIMIT 50`
    )
    .all(userId);
  res.json({ sessions });
});

app.post('/api/ai/chats', requireActiveUser, (req: UserAuthedRequest, res: Response) => {
  const userId = req.playerUser!.id;
  const lang = req.body?.language === 'bn' || req.body?.language === 'hi' ? req.body.language : 'en';
  const rawTitle = String(req.body?.title || '').trim().slice(0, 80);
  const defaultTitle =
    lang === 'bn' ? 'নতুন এআই চ্যাট' : lang === 'hi' ? 'नया एआई चैट' : 'New AI Conversation';
  const sessionId = `chat_${crypto.randomBytes(8).toString('hex')}`;

  db.prepare(
    `INSERT INTO ai_chat_sessions (id, user_id, title, language) VALUES (?, ?, ?, ?)`
  ).run(sessionId, userId, rawTitle || defaultTitle, lang);

  const session = db.prepare(`SELECT * FROM ai_chat_sessions WHERE id = ?`).get(sessionId);
  res.status(201).json({ session });
});

app.get('/api/ai/chats/:sessionId', requireActiveUser, (req: UserAuthedRequest, res: Response) => {
  const userId = req.playerUser!.id;
  const sessionId = String(req.params.sessionId || '').trim();
  const session = db
    .prepare(`SELECT * FROM ai_chat_sessions WHERE id = ? AND user_id = ?`)
    .get(sessionId, userId);
  if (!session) {
    res.status(404).json({ error: 'Chat session not found.' });
    return;
  }
  const messages = db
    .prepare(
      `SELECT id, role, text, model, created_at FROM ai_chat_messages WHERE session_id = ? AND user_id = ? ORDER BY id ASC`
    )
    .all(sessionId, userId);
  res.json({ session, messages });
});

app.delete('/api/ai/chats/:sessionId', requireActiveUser, (req: UserAuthedRequest, res: Response) => {
  const userId = req.playerUser!.id;
  const sessionId = String(req.params.sessionId || '').trim();
  const info = db
    .prepare(`DELETE FROM ai_chat_sessions WHERE id = ? AND user_id = ?`)
    .run(sessionId, userId);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Chat session not found.' });
    return;
  }
  res.json({ ok: true });
});

app.post('/api/ai/chat', requireActiveUser, async (req: UserAuthedRequest, res: Response) => {
  const userId = req.playerUser!.id;
  const aiSettings = db.prepare(`SELECT * FROM ai_settings WHERE id = 1`).get() as Record<string, any>;
  const flags = db.prepare(`SELECT ai_assistant FROM feature_flags WHERE id = 1`).get() as { ai_assistant: number };

  if (!flags.ai_assistant || !aiSettings.ai_enabled) {
    res.status(403).json({ error: 'PRO CHESS AI Assistant is currently disabled by the administrator.' });
    return;
  }

  const { chatsToday } = getDailyCounts(userId);
  if (aiSettings.chat_daily_limit > 0 && chatsToday >= aiSettings.chat_daily_limit) {
    res.status(429).json({
      error: `Daily AI Assistant limit reached (${chatsToday}/${aiSettings.chat_daily_limit}).`,
    });
    return;
  }

  const body = req.body || {};
  const message = String(body.message || '').trim().slice(0, 3000);
  const fen = String(body.fen || '').trim().slice(0, 120);
  const pgn = String(body.pgn || '').trim().slice(0, 2000);
  const lang: 'en' | 'bn' | 'hi' =
    body.language === 'bn' || body.language === 'hi' ? body.language : 'en';
  let sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';

  if (!message) {
    res.status(400).json({ error: 'Please enter a prompt or command.' });
    return;
  }

  const gemini = getGeminiClient();
  if (!gemini) {
    res.status(503).json({
      error: 'Gemini API key is not configured on the server environment yet. Configure GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }

  // Ensure session exists and belongs to this player
  let sessionRow = sessionId
    ? (db.prepare(`SELECT id, title FROM ai_chat_sessions WHERE id = ? AND user_id = ?`).get(sessionId, userId) as
        | { id: string; title: string }
        | undefined)
    : undefined;

  if (!sessionRow) {
    sessionId = `chat_${crypto.randomBytes(8).toString('hex')}`;
    const autoTitle = message.slice(0, 48) + (message.length > 48 ? '...' : '');
    db.prepare(`INSERT INTO ai_chat_sessions (id, user_id, title, language) VALUES (?, ?, ?, ?)`).run(
      sessionId,
      userId,
      autoTitle,
      lang
    );
    sessionRow = { id: sessionId, title: autoTitle };
  } else {
    const isDefaultTitle =
      sessionRow.title === 'New AI Conversation' ||
      sessionRow.title === 'নতুন এআই চ্যাট' ||
      sessionRow.title === 'नया एआई चैट';
    if (isDefaultTitle) {
      const updatedTitle = message.slice(0, 48) + (message.length > 48 ? '...' : '');
      db.prepare(`UPDATE ai_chat_sessions SET title = ?, language = ? WHERE id = ?`).run(
        updatedTitle,
        lang,
        sessionId
      );
      sessionRow.title = updatedTitle;
    }
  }

  const priorTurns = db
    .prepare(
      `SELECT role, text FROM ai_chat_messages WHERE session_id = ? AND user_id = ? ORDER BY id DESC LIMIT 12`
    )
    .all(sessionId, userId) as Array<{ role: string; text: string }>;

  const orderedHistory = priorTurns.reverse();
  const contents = [
    ...orderedHistory.map((turn) => ({
      role: turn.role === 'assistant' ? ('model' as const) : ('user' as const),
      parts: [{ text: turn.text }],
    })),
    {
      role: 'user' as const,
      parts: [
        {
          text: [
            fen ? `[Optional Active Chess Board FEN: ${fen}]` : '',
            pgn ? `[Optional Active Match PGN: ${pgn}]` : '',
            message,
          ]
            .filter(Boolean)
            .join('\n\n'),
        },
      ],
    },
  ];

  const systemInstruction = `${aiSettings.system_prompt}\n\nYou are an all-capable AI assistant ("Ask Anything / Answer All Commands"): help with chess, coding, general knowledge, writing, math, translation, explanations, and tasks. Only reference the optional board FEN/PGN if relevant to the user's question.\n\nLanguage Requirement: ${LANGUAGE_DIRECTIVES[lang]}`;

  try {
    const model = aiSettings.chat_model || 'gemini-4-hydrogen';
    const response = await gemini.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction,
        temperature: Number(aiSettings.temperature) || 0.6,
      },
    });

    const reply = response.text?.trim() || 'No response was returned by the model.';

    db.transaction(() => {
      db.prepare(
        `INSERT INTO ai_chat_messages (session_id, user_id, role, text, model) VALUES (?, ?, 'user', ?, '')`
      ).run(sessionId, userId, message);
      db.prepare(
        `INSERT INTO ai_chat_messages (session_id, user_id, role, text, model) VALUES (?, ?, 'assistant', ?, ?)`
      ).run(sessionId, userId, reply, model);
      db.prepare(
        `UPDATE ai_chat_sessions SET language = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(lang, sessionId);
      db.prepare(`INSERT INTO ai_usage_logs (user_id, kind, model, status) VALUES (?, 'chat', ?, 'success')`).run(
        userId,
        model
      );
    })();

    res.json({
      reply,
      model,
      sessionId,
      sessionTitle: sessionRow.title,
      remainingToday: Math.max(0, aiSettings.chat_daily_limit - (chatsToday + 1)),
    });
  } catch (err) {
    db.prepare(`INSERT INTO ai_usage_logs (user_id, kind, model, status) VALUES (?, 'chat', ?, 'error')`).run(
      userId,
      aiSettings.chat_model || 'gemini-4-hydrogen'
    );
    res.status(502).json({
      error: err instanceof Error ? err.message : 'AI Assistant request failed.',
    });
  }
});

app.post('/api/ai/generate-image', requireActiveUser, async (req: UserAuthedRequest, res: Response) => {
  const userId = req.playerUser!.id;
  const aiSettings = db.prepare(`SELECT * FROM ai_settings WHERE id = 1`).get() as Record<string, any>;
  const flags = db.prepare(`SELECT image_generation FROM feature_flags WHERE id = 1`).get() as {
    image_generation: number;
  };

  if (!flags.image_generation || !aiSettings.image_gen_enabled) {
    res.status(403).json({ error: 'AI Image Generation is currently disabled by the administrator.' });
    return;
  }

  const { imagesToday } = getDailyCounts(userId);
  if (aiSettings.image_daily_limit > 0 && imagesToday >= aiSettings.image_daily_limit) {
    res.status(429).json({
      error: `Daily AI image generation limit reached (${imagesToday}/${aiSettings.image_daily_limit}).`,
    });
    return;
  }

  const cost = Math.max(0, Number(aiSettings.image_cost_points) || 10);
  const currentUser = db.prepare(`SELECT points_balance FROM users WHERE id = ?`).get(userId) as {
    points_balance: number;
  };
  if (currentUser.points_balance < cost) {
    res.status(402).json({
      error: `Insufficient points (${currentUser.points_balance} available, ${cost} points required). Complete matches or watch rewarded ads to earn points.`,
    });
    return;
  }

  const body = req.body || {};
  const prompt = String(body.prompt || '').trim().slice(0, 600);
  const aspectRatio = ['1:1', '3:4', '4:3', '9:16', '16:9'].includes(String(body.aspectRatio))
    ? String(body.aspectRatio)
    : '1:1';
  const stylePreset = ['auto', 'photo', 'logo', 'art3d', 'chess'].includes(String(body.stylePreset))
    ? String(body.stylePreset)
    : 'auto';
  const imageSize = body.imageSize === '2K' ? '2K' : '1K';

  if (!prompt || prompt.length < 3) {
    res.status(400).json({ error: 'Please provide a descriptive image prompt (at least 3 characters).' });
    return;
  }

  const stylePrefixMap: Record<string, string> = {
    auto: '',
    photo: 'Ultra-realistic professional DSLR photography, natural lighting, crisp sharp focus, rich textures: ',
    logo: 'Modern professional vector-grade brand logo design, clean balanced geometry, crisp iconography and studio presentation: ',
    art3d: 'High-end 3D CGI render, volumetric studio lighting, cinema-grade materials and intricate detail: ',
    chess: 'Royal navy and metallic gold luxury chess artwork, dramatic studio lighting: ',
  };
  const finalPrompt = `${stylePrefixMap[stylePreset] || ''}${prompt}`;

  const gemini = getGeminiClient();
  const model = aiSettings.image_model || 'gemini-nano-banana-2.1';
  if (!gemini) {
    db.prepare(
      `INSERT INTO image_generation_records (user_id, prompt, aspect_ratio, model, points_deducted, status, error_message)
       VALUES (?, ?, ?, ?, 0, 'failed', 'GEMINI_API_KEY not configured on server')`
    ).run(userId, prompt, aspectRatio, model);
    res.status(503).json({
      error:
        'A billing-enabled GEMINI_API_KEY is required in Settings > Secrets to run image generation. No points were deducted.',
    });
    return;
  }

  try {
    const imageConfig: Record<string, string> = { aspectRatio };
    if (model === 'gemini-nano-banana-2.1' || model === 'gemini-3-pro-image') {
      imageConfig.imageSize = imageSize;
    }

    const response = await gemini.models.generateContent({
      model,
      contents: {
        parts: [{ text: finalPrompt }],
      },
      config: {
        imageConfig,
      },
    });

    let imageDataUrl = '';
    let refusalText = '';
    for (const part of response.candidates?.[0]?.content?.parts ?? []) {
      if (part.inlineData?.data) {
        const mime = part.inlineData.mimeType || 'image/png';
        imageDataUrl = `data:${mime};base64,${part.inlineData.data}`;
        break;
      } else if (part.text) {
        refusalText += part.text;
      }
    }

    if (!imageDataUrl) {
      const reason = refusalText.trim().slice(0, 220) || 'Model returned no image data';
      db.prepare(
        `INSERT INTO image_generation_records (user_id, prompt, aspect_ratio, model, points_deducted, status, error_message)
         VALUES (?, ?, ?, ?, 0, 'failed', ?)`
      ).run(userId, prompt, aspectRatio, model, reason);
      res.status(502).json({
        error: `${reason}. No points were deducted.`,
      });
      return;
    }

    // Deduct points atomically ONLY AFTER generation succeeds
    const committed = db.transaction(() => {
      const freshUser = db.prepare(`SELECT points_balance FROM users WHERE id = ?`).get(userId) as {
        points_balance: number;
      };
      if (freshUser.points_balance < cost) {
        throw new Error('Insufficient points balance at commit time.');
      }
      const nextBalance = freshUser.points_balance - cost;
      db.prepare(`UPDATE users SET points_balance = ?, updated_at = datetime('now') WHERE id = ?`).run(nextBalance, userId);

      const txInfo = db
        .prepare(
          `INSERT INTO transactions (user_id, type, amount, balance_after, reference_id, description, status, created_by)
           VALUES (?, 'image_generation_debit', ?, ?, ?, ?, 'completed', 'pro_chess_ai')`
        )
        .run(userId, -cost, nextBalance, `img_${Date.now()}`, `PRO CHESS AI Image (${model}): ${prompt.slice(0, 60)}`);

      db.prepare(
        `INSERT INTO image_generation_records (user_id, prompt, aspect_ratio, model, points_deducted, transaction_id, status)
         VALUES (?, ?, ?, ?, ?, ?, 'completed')`
      ).run(userId, prompt, aspectRatio, model, cost, txInfo.lastInsertRowid);

      db.prepare(`INSERT INTO ai_usage_logs (user_id, kind, model, status) VALUES (?, 'image', ?, 'success')`).run(
        userId,
        model
      );

      return { balanceAfter: nextBalance };
    })();

    res.json({
      ok: true,
      imageDataUrl,
      pointsDeducted: cost,
      balanceAfter: committed.balanceAfter,
      model,
    });
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : 'Image generation failed';
    const isBillingOrQuota =
      rawMsg.includes('RESOURCE_EXHAUSTED') ||
      rawMsg.includes('429') ||
      rawMsg.includes('PERMISSION_DENIED') ||
      rawMsg.includes('403') ||
      rawMsg.includes('API_KEY') ||
      rawMsg.toLowerCase().includes('billing');
    const friendlyMsg = isBillingOrQuota
      ? `Image model (${model}) requires a billing-enabled Gemini API key in Settings > Secrets (${rawMsg.slice(0, 140)})`
      : rawMsg;

    db.prepare(`INSERT INTO ai_usage_logs (user_id, kind, model, status) VALUES (?, 'image', ?, 'error')`).run(
      userId,
      model
    );
    db.prepare(
      `INSERT INTO image_generation_records (user_id, prompt, aspect_ratio, model, points_deducted, status, error_message)
       VALUES (?, ?, ?, ?, 0, 'failed', ?)`
    ).run(userId, prompt, aspectRatio, model, friendlyMsg.slice(0, 300));

    res.status(502).json({
      error: `${friendlyMsg}. No points were deducted.`,
    });
  }
});

/* ========================================================================= */
/* ADMIN AUTHENTICATION, BOOTSTRAP & LOCK SETTINGS                           */
/* ========================================================================= */
app.get('/api/admin/status', (req: Request, res: Response) => {
  const adminCount = (db.prepare(`SELECT COUNT(*) AS cnt FROM admins`).get() as { cnt: number }).cnt;
  const auth = req.headers.authorization;
  let authenticated = false;
  let admin: { username: string; settingsLocked: boolean } | null = null;

  if (auth && auth.startsWith('Bearer ')) {
    const token = auth.slice(7).trim();
    if (token.length >= 32) {
      const row = db
        .prepare(
          `SELECT s.expires_at, a.username, a.settings_locked
           FROM admin_sessions s JOIN admins a ON a.id = s.admin_id
           WHERE s.token_hash = ?`
        )
        .get(hashSecret(token)) as { expires_at: string; username: string; settings_locked: number } | undefined;
      if (row && new Date(row.expires_at).getTime() > Date.now()) {
        authenticated = true;
        admin = { username: row.username, settingsLocked: Boolean(row.settings_locked) };
      }
    }
  }

  res.json({
    needsBootstrap: adminCount === 0,
    authenticated,
    admin,
  });
});

app.post('/api/admin/bootstrap', (req: Request, res: Response) => {
  const body = req.body || {};
  const username = String(body.username || 'protik_admin').trim().slice(0, 32);
  const password = String(body.password || '');

  if (username.length < 3 || !/^[a-zA-Z0-9_.-]+$/.test(username)) {
    res.status(400).json({ error: 'Admin username must be 3-32 alphanumeric/underscore characters.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Admin password must be at least 8 characters long.' });
    return;
  }

  try {
    const created = db.transaction(() => {
      const count = (db.prepare(`SELECT COUNT(*) AS cnt FROM admins`).get() as { cnt: number }).cnt;
      if (count > 0) {
        return null;
      }
      const { hash, salt } = hashPassword(password);
      const info = db
        .prepare(`INSERT INTO admins (username, password_hash, password_salt) VALUES (?, ?, ?)`)
        .run(username, hash, salt);

      const rawToken = crypto.randomBytes(32).toString('hex');
      const sec = db.prepare(`SELECT session_ttl_minutes FROM security_settings WHERE id = 1`).get() as {
        session_ttl_minutes: number;
      };
      const expiresAt = new Date(Date.now() + (sec.session_ttl_minutes || 240) * 60 * 1000).toISOString();
      db.prepare(
        `INSERT INTO admin_sessions (admin_id, token_hash, expires_at, ip_address, user_agent) VALUES (?, ?, ?, ?, ?)`
      ).run(info.lastInsertRowid, hashSecret(rawToken), expiresAt, req.ip || '', String(req.headers['user-agent'] || '').slice(0, 120));

      return { token: rawToken, username, expiresAt };
    })();

    if (!created) {
      res.status(409).json({ error: 'Administrator account is already initialized. Please sign in.' });
      return;
    }

    res.status(201).json({
      ok: true,
      token: created.token,
      admin: { username: created.username, settingsLocked: false, expiresAt: created.expiresAt },
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Bootstrap failed.' });
  }
});

app.post('/api/admin/login', (req: Request, res: Response) => {
  const body = req.body || {};
  const username = String(body.username || '').trim();
  const password = String(body.password || '');

  if (!username || !password) {
    res.status(400).json({ error: 'Username and password are required.' });
    return;
  }

  const admin = db.prepare(`SELECT * FROM admins WHERE username = ?`).get(username) as Record<string, any> | undefined;
  const sec = db.prepare(`SELECT * FROM security_settings WHERE id = 1`).get() as Record<string, any>;

  if (!admin) {
    res.status(401).json({ error: 'Invalid administrator credentials.' });
    return;
  }

  if (admin.locked_until && new Date(admin.locked_until).getTime() > Date.now()) {
    const minsLeft = Math.ceil((new Date(admin.locked_until).getTime() - Date.now()) / 60000);
    res.status(423).json({ error: `Account temporarily locked due to failed logins. Retry in ${minsLeft} minute(s).` });
    return;
  }

  const ok = verifyPassword(password, admin.password_hash, admin.password_salt);
  if (!ok) {
    const nextFailed = (admin.failed_attempts || 0) + 1;
    const maxFails = Math.max(3, sec.max_failed_logins || 5);
    const lockoutIso =
      nextFailed >= maxFails
        ? new Date(Date.now() + (sec.lockout_minutes || 15) * 60 * 1000).toISOString()
        : null;
    db.prepare(`UPDATE admins SET failed_attempts = ?, locked_until = ?, updated_at = datetime('now') WHERE id = ?`).run(
      nextFailed,
      lockoutIso,
      admin.id
    );
    res.status(401).json({ error: 'Invalid administrator credentials.' });
    return;
  }

  db.prepare(`UPDATE admins SET failed_attempts = 0, locked_until = NULL, updated_at = datetime('now') WHERE id = ?`).run(
    admin.id
  );

  const rawToken = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + (sec.session_ttl_minutes || 240) * 60 * 1000).toISOString();
  db.prepare(
    `INSERT INTO admin_sessions (admin_id, token_hash, expires_at, ip_address, user_agent) VALUES (?, ?, ?, ?, ?)`
  ).run(admin.id, hashSecret(rawToken), expiresAt, req.ip || '', String(req.headers['user-agent'] || '').slice(0, 120));

  res.json({
    ok: true,
    token: rawToken,
    admin: {
      username: admin.username,
      settingsLocked: Boolean(admin.settings_locked),
      expiresAt,
    },
  });
});

app.post('/api/admin/logout', requireAdminAuth, (req: AdminAuthedRequest, res: Response) => {
  db.prepare(`DELETE FROM admin_sessions WHERE token_hash = ?`).run(req.admin!.sessionTokenHash);
  res.json({ ok: true });
});

app.post('/api/admin/lock', requireAdminAuth, (req: AdminAuthedRequest, res: Response) => {
  const lock = Boolean(req.body?.locked);
  const password = String(req.body?.password || '');

  if (!lock) {
    const adminRow = db.prepare(`SELECT password_hash, password_salt FROM admins WHERE id = ?`).get(req.admin!.adminId) as {
      password_hash: string;
      password_salt: string;
    };
    if (!password || !verifyPassword(password, adminRow.password_hash, adminRow.password_salt)) {
      res.status(401).json({ error: 'Enter your administrator password to unlock protected settings.' });
      return;
    }
  }

  db.prepare(`UPDATE admins SET settings_locked = ?, updated_at = datetime('now') WHERE id = ?`).run(
    lock ? 1 : 0,
    req.admin!.adminId
  );
  res.json({ ok: true, settingsLocked: lock });
});

app.post('/api/admin/change-password', requireAdminAuth, requireUnlockedAdmin, (req: AdminAuthedRequest, res: Response) => {
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = String(req.body?.newPassword || '');
  if (newPassword.length < 8) {
    res.status(400).json({ error: 'New administrator password must be at least 8 characters.' });
    return;
  }

  const adminRow = db.prepare(`SELECT password_hash, password_salt FROM admins WHERE id = ?`).get(req.admin!.adminId) as {
    password_hash: string;
    password_salt: string;
  };
  if (!verifyPassword(currentPassword, adminRow.password_hash, adminRow.password_salt)) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }

  const { hash, salt } = hashPassword(newPassword);
  db.prepare(`UPDATE admins SET password_hash = ?, password_salt = ?, updated_at = datetime('now') WHERE id = ?`).run(
    hash,
    salt,
    req.admin!.adminId
  );
  db.prepare(`DELETE FROM admin_sessions WHERE admin_id = ? AND token_hash != ?`).run(
    req.admin!.adminId,
    req.admin!.sessionTokenHash
  );

  res.json({ ok: true });
});

/* ========================================================================= */
/* ADMIN PANEL 14-SECTION ENDPOINTS                                          */
/* ========================================================================= */
app.get('/api/admin/overview', requireAdminAuth, (_req: AdminAuthedRequest, res: Response) => {
  const usersCount = (db.prepare(`SELECT COUNT(*) AS cnt FROM users`).get() as { cnt: number }).cnt;
  const activeUsersCount = (db.prepare(`SELECT COUNT(*) AS cnt FROM users WHERE status = 'active'`).get() as { cnt: number }).cnt;
  const totalPoints = (db.prepare(`SELECT COALESCE(SUM(points_balance), 0) AS total FROM users`).get() as { total: number }).total;
  const completedMatches = (db.prepare(`SELECT COUNT(*) AS cnt FROM match_rewards`).get() as { cnt: number }).cnt;
  const adCompleted = (db.prepare(`SELECT COUNT(*) AS cnt FROM ad_reward_records`).get() as { cnt: number }).cnt;
  const adFailed = (
    db.prepare(`SELECT COUNT(*) AS cnt FROM ad_events WHERE event_type IN ('failed', 'closed_early', 'verification_failed')`).get() as {
      cnt: number;
    }
  ).cnt;
  const aiChats = (db.prepare(`SELECT COUNT(*) AS cnt FROM ai_usage_logs WHERE kind = 'chat' AND status = 'success'`).get() as { cnt: number }).cnt;
  const imagesGenerated = (db.prepare(`SELECT COUNT(*) AS cnt FROM image_generation_records WHERE status = 'completed'`).get() as { cnt: number }).cnt;
  const suspiciousCount = (db.prepare(`SELECT COUNT(*) AS cnt FROM users WHERE flagged_suspicious = 1`).get() as { cnt: number }).cnt;
  const revRow = db
    .prepare(
      `SELECT COALESCE(SUM(estimated_network_usd), 0) AS est, COALESCE(SUM(finalized_payout_usd), 0) AS fin FROM revenue_records`
    )
    .get() as { est: number; fin: number };

  const recentTransactions = db
    .prepare(
      `SELECT t.id, t.user_id, u.username, t.type, t.amount, t.balance_after, t.description, t.created_at
       FROM transactions t LEFT JOIN users u ON u.id = t.user_id
       ORDER BY t.id DESC LIMIT 8`
    )
    .all();

  const dailySeries = db
    .prepare(
      `SELECT date(created_at) AS day,
              SUM(CASE WHEN type = 'match_reward' THEN amount ELSE 0 END) AS matchPoints,
              SUM(CASE WHEN type = 'ad_reward' THEN amount ELSE 0 END) AS adPoints,
              SUM(CASE WHEN type = 'image_generation_debit' THEN ABS(amount) ELSE 0 END) AS spentPoints
       FROM transactions
       WHERE created_at >= datetime('now', '-14 days')
       GROUP BY date(created_at)
       ORDER BY day ASC`
    )
    .all();

  res.json({
    admin: _req.admin,
    metrics: {
      usersCount,
      activeUsersCount,
      totalPoints,
      completedMatches,
      adCompleted,
      adFailed,
      aiChats,
      imagesGenerated,
      suspiciousCount,
      estimatedRevenueUsd: revRow.est,
      finalizedPayoutUsd: revRow.fin,
    },
    recentTransactions,
    dailySeries,
    sessions: db
      .prepare(`SELECT id, expires_at, ip_address, user_agent, created_at FROM admin_sessions WHERE admin_id = ? ORDER BY id DESC`)
      .all(_req.admin!.adminId),
  });
});

app.get('/api/admin/ads-settings', requireAdminAuth, (_req: AdminAuthedRequest, res: Response) => {
  const row = db.prepare(`SELECT * FROM ad_settings WHERE id = 1`).get();
  res.json({ settings: row });
});

app.put('/api/admin/ads-settings', requireAdminAuth, requireUnlockedAdmin, (req: AdminAuthedRequest, res: Response) => {
  const b = req.body || {};
  const provider = ['google_admob', 'applovin_max', 'unity_ads', 'custom_sdk'].includes(b.provider)
    ? b.provider
    : 'google_admob';
  const environment_mode = b.environment_mode === 'PRODUCTION' ? 'PRODUCTION' : 'TEST';
  const sec = db.prepare(`SELECT require_strict_unit_validation FROM security_settings WHERE id = 1`).get() as {
    require_strict_unit_validation: number;
  };

  const validation = validateAdProviderIds({
    provider,
    admob_app_id: String(b.admob_app_id || ''),
    admob_rewarded_unit_id: String(b.admob_rewarded_unit_id || ''),
    admob_banner_unit_id: String(b.admob_banner_unit_id || ''),
    admob_interstitial_unit_id: String(b.admob_interstitial_unit_id || ''),
    admob_native_unit_id: String(b.admob_native_unit_id || ''),
    admob_app_open_unit_id: String(b.admob_app_open_unit_id || ''),
    sponsor_url: String(b.sponsor_url || ''),
    strictValidation: Boolean(sec.require_strict_unit_validation),
  });

  if (!validation.ok) {
    res.status(400).json({ error: validation.error });
    return;
  }

  db.prepare(
    `UPDATE ad_settings SET
       provider = ?,
       environment_mode = ?,
       admob_app_id = ?,
       admob_rewarded_unit_id = ?,
       admob_banner_unit_id = ?,
       admob_interstitial_unit_id = ?,
       admob_native_unit_id = ?,
       admob_app_open_unit_id = ?,
       rewarded_ads_enabled = ?,
       reward_enabled = ?,
       reward_amount = ?,
       match_reward_amount = ?,
       daily_reward_limit = ?,
       cooldown_seconds = ?,
       ssv_verification_mode = ?,
       sponsor_text = ?,
       sponsor_url = ?,
       updated_at = datetime('now')
     WHERE id = 1`
  ).run(
    provider,
    environment_mode,
    String(b.admob_app_id).trim(),
    String(b.admob_rewarded_unit_id).trim(),
    String(b.admob_banner_unit_id || '').trim(),
    String(b.admob_interstitial_unit_id || '').trim(),
    String(b.admob_native_unit_id || '').trim(),
    String(b.admob_app_open_unit_id || '').trim(),
    b.rewarded_ads_enabled ? 1 : 0,
    b.reward_enabled ? 1 : 0,
    Math.max(0, Math.min(1000, Math.floor(Number(b.reward_amount) ?? 50))),
    Math.max(0, Math.min(1000, Math.floor(Number(b.match_reward_amount) ?? 50))),
    Math.max(0, Math.min(100, Math.floor(Number(b.daily_reward_limit) ?? 10))),
    Math.max(0, Math.min(3600, Math.floor(Number(b.cooldown_seconds) ?? 30))),
    b.ssv_verification_mode === 'strict_ecdsa_only' ? 'strict_ecdsa_only' : 'admob_ecdsa_or_bridge',
    String(b.sponsor_text || '').trim().slice(0, 120),
    String(b.sponsor_url || '').trim().slice(0, 300)
  );

  res.json({ ok: true, settings: db.prepare(`SELECT * FROM ad_settings WHERE id = 1`).get() });
});

app.post('/api/admin/ads-settings/action', requireAdminAuth, requireUnlockedAdmin, (req: AdminAuthedRequest, res: Response) => {
  const action = String(req.body?.action || '');
  const row = db.prepare(`SELECT * FROM ad_settings WHERE id = 1`).get() as Record<string, any>;

  if (action === 'activate') {
    db.prepare(`UPDATE ad_settings SET rewarded_ads_enabled = 1, updated_at = datetime('now') WHERE id = 1`).run();
    res.json({ ok: true, message: 'Rewarded Ads activated.', settings: db.prepare(`SELECT * FROM ad_settings WHERE id = 1`).get() });
    return;
  }
  if (action === 'deactivate') {
    db.prepare(`UPDATE ad_settings SET rewarded_ads_enabled = 0, updated_at = datetime('now') WHERE id = 1`).run();
    res.json({ ok: true, message: 'Rewarded Ads deactivated.', settings: db.prepare(`SELECT * FROM ad_settings WHERE id = 1`).get() });
    return;
  }
  if (action === 'reset') {
    db.prepare(
      `UPDATE ad_settings SET
         provider = 'google_admob',
         environment_mode = 'TEST',
         admob_app_id = 'ca-app-pub-5166694059080293~4669749929',
         admob_rewarded_unit_id = 'ca-app-pub-5166694059080293/7827551258',
         rewarded_ads_enabled = 1,
         reward_enabled = 1,
         reward_amount = 50,
         match_reward_amount = 50,
         daily_reward_limit = 10,
         cooldown_seconds = 30,
         sponsor_text = '',
         sponsor_url = '',
         updated_at = datetime('now')
       WHERE id = 1`
    ).run();
    res.json({ ok: true, message: 'Ad settings reset to safe defaults (TEST mode).', settings: db.prepare(`SELECT * FROM ad_settings WHERE id = 1`).get() });
    return;
  }
  if (action === 'test') {
    const activeApp = row.environment_mode === 'TEST' ? row.test_app_id : row.admob_app_id;
    const activeUnit = row.environment_mode === 'TEST' ? row.test_rewarded_unit_id : row.admob_rewarded_unit_id;
    const check = validateAdProviderIds({
      provider: row.provider,
      admob_app_id: activeApp,
      admob_rewarded_unit_id: activeUnit,
      strictValidation: row.provider === 'google_admob',
    });
    res.json({
      ok: check.ok,
      message: check.ok
        ? `Configuration verified (${row.provider}, ${row.environment_mode}, Unit ${activeUnit}). Ready for Android Mobile Ads SDK.`
        : check.error,
    });
    return;
  }

  res.status(400).json({ error: 'Unknown action.' });
});

app.get('/api/admin/points', requireAdminAuth, (_req: AdminAuthedRequest, res: Response) => {
  const users = db
    .prepare(`SELECT id, username, avatar, elo, points_balance, status, flagged_suspicious FROM users ORDER BY points_balance DESC`)
    .all();
  const ad = db.prepare(`SELECT reward_amount, match_reward_amount FROM ad_settings WHERE id = 1`).get() as {
    reward_amount: number;
    match_reward_amount: number;
  };
  const ai = db.prepare(`SELECT image_cost_points FROM ai_settings WHERE id = 1`).get() as { image_cost_points: number };
  const totalPoints = (db.prepare(`SELECT COALESCE(SUM(points_balance), 0) AS total FROM users`).get() as { total: number }).total;

  res.json({
    totalPoints,
    rates: {
      matchRewardAmount: ad.match_reward_amount,
      adRewardAmount: ad.reward_amount,
      imageGenerationCost: ai.image_cost_points,
    },
    users,
  });
});

app.put('/api/admin/points/rates', requireAdminAuth, requireUnlockedAdmin, (req: AdminAuthedRequest, res: Response) => {
  const b = req.body || {};
  const matchReward = Math.max(0, Math.min(1000, Math.floor(Number(b.matchRewardAmount) ?? 50)));
  const adReward = Math.max(0, Math.min(1000, Math.floor(Number(b.adRewardAmount) ?? 50)));
  const imageCost = Math.max(0, Math.min(1000, Math.floor(Number(b.imageGenerationCost) ?? 10)));

  db.prepare(`UPDATE ad_settings SET match_reward_amount = ?, reward_amount = ?, updated_at = datetime('now') WHERE id = 1`).run(
    matchReward,
    adReward
  );
  db.prepare(`UPDATE ai_settings SET image_cost_points = ?, updated_at = datetime('now') WHERE id = 1`).run(imageCost);

  res.json({ ok: true });
});

app.post('/api/admin/points/adjust', requireAdminAuth, requireUnlockedAdmin, (req: AdminAuthedRequest, res: Response) => {
  const userId = String(req.body?.userId || '').trim();
  const operation = req.body?.operation === 'deduct' ? 'deduct' : 'add';
  const amount = Math.floor(Number(req.body?.amount) || 0);
  const reason = String(req.body?.reason || '').trim().slice(0, 200);

  if (!userId || amount <= 0 || amount > 100000 || !reason) {
    res.status(400).json({ error: 'Provide a valid user, positive amount (1-100000), and adjustment reason.' });
    return;
  }

  try {
    const updated = db.transaction(() => {
      const user = db.prepare(`SELECT points_balance FROM users WHERE id = ?`).get(userId) as
        | { points_balance: number }
        | undefined;
      if (!user) throw new Error('User not found.');
      const signedAmount = operation === 'deduct' ? -amount : amount;
      const nextBalance = Math.max(0, user.points_balance + signedAmount);
      const actualDelta = nextBalance - user.points_balance;

      db.prepare(`UPDATE users SET points_balance = ?, updated_at = datetime('now') WHERE id = ?`).run(nextBalance, userId);
      db.prepare(
        `INSERT INTO transactions (user_id, type, amount, balance_after, reference_id, description, status, created_by)
         VALUES (?, ?, ?, ?, ?, ?, 'completed', ?)`
      ).run(
        userId,
        operation === 'deduct' ? 'admin_debit' : 'admin_credit',
        actualDelta,
        nextBalance,
        `adm_${Date.now()}`,
        reason,
        req.admin!.username
      );

      return { balanceAfter: nextBalance };
    })();

    res.json({ ok: true, balanceAfter: updated.balanceAfter });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Points adjustment failed.' });
  }
});

app.get('/api/admin/users', requireAdminAuth, (_req: AdminAuthedRequest, res: Response) => {
  const users = db
    .prepare(
      `SELECT u.id, u.username, u.avatar, u.elo, u.wins, u.losses, u.draws, u.puzzle_score, u.points_balance,
              u.status, u.flagged_suspicious, u.flag_reason, u.created_at, u.updated_at,
              (SELECT COUNT(*) FROM match_rewards mr WHERE mr.user_id = u.id) AS match_rewards_count,
              (SELECT COUNT(*) FROM ad_reward_records ar WHERE ar.user_id = u.id) AS ad_rewards_count
       FROM users u
       ORDER BY u.updated_at DESC`
    )
    .all();
  res.json({ users });
});

app.patch('/api/admin/users/:id', requireAdminAuth, requireUnlockedAdmin, (req: AdminAuthedRequest, res: Response) => {
  const id = String(req.params.id || '');
  const status = req.body?.status === 'disabled' ? 'disabled' : 'active';
  const flagged = Boolean(req.body?.flagged_suspicious);
  const flagReason = String(req.body?.flag_reason || '').trim().slice(0, 200);

  const info = db
    .prepare(
      `UPDATE users SET status = ?, flagged_suspicious = ?, flag_reason = ?, updated_at = datetime('now') WHERE id = ?`
    )
    .run(status, flagged ? 1 : 0, flagReason, id);

  if (info.changes === 0) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  res.json({ ok: true });
});

app.get('/api/admin/ai-settings', requireAdminAuth, (_req: AdminAuthedRequest, res: Response) => {
  const settings = db.prepare(`SELECT * FROM ai_settings WHERE id = 1`).get();
  res.json({
    settings,
    geminiKeyConfigured: Boolean(getGeminiClient()),
  });
});

app.put('/api/admin/ai-settings', requireAdminAuth, requireUnlockedAdmin, (req: AdminAuthedRequest, res: Response) => {
  const b = req.body || {};
  const allowedChatModels = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
  const allowedImageModels = ['gemini-3.1-flash-lite-image', 'gemini-nano-banana-2.1'];
  const chatModel = allowedChatModels.includes(b.chat_model) ? b.chat_model : 'gemini-4-hydrogen';
  const imageModel = allowedImageModels.includes(b.image_model) ? b.image_model : 'gemini-3.1-flash-lite-image';

  db.prepare(
    `UPDATE ai_settings SET
       ai_enabled = ?,
       chat_model = ?,
       chat_daily_limit = ?,
       system_prompt = ?,
       temperature = ?,
       image_gen_enabled = ?,
       image_model = ?,
       image_cost_points = ?,
       image_daily_limit = ?,
       updated_at = datetime('now')
     WHERE id = 1`
  ).run(
    b.ai_enabled ? 1 : 0,
    chatModel,
    Math.max(1, Math.min(500, Math.floor(Number(b.chat_daily_limit) || 40))),
    String(b.system_prompt || '').trim().slice(0, 1000) || 'You are PRO CHESS AI by Protik.',
    Math.max(0, Math.min(1.5, Number(b.temperature) || 0.6)),
    b.image_gen_enabled ? 1 : 0,
    imageModel,
    Math.max(0, Math.min(1000, Math.floor(Number(b.image_cost_points) ?? 10))),
    Math.max(1, Math.min(200, Math.floor(Number(b.image_daily_limit) || 10)))
  );

  res.json({ ok: true, settings: db.prepare(`SELECT * FROM ai_settings WHERE id = 1`).get() });
});

app.get('/api/admin/transactions', requireAdminAuth, (req: AdminAuthedRequest, res: Response) => {
  const type = String(req.query.type || 'all');
  const rows =
    type === 'all'
      ? db
          .prepare(
            `SELECT t.*, u.username FROM transactions t LEFT JOIN users u ON u.id = t.user_id ORDER BY t.id DESC LIMIT 200`
          )
          .all()
      : db
          .prepare(
            `SELECT t.*, u.username FROM transactions t LEFT JOIN users u ON u.id = t.user_id WHERE t.type = ? ORDER BY t.id DESC LIMIT 200`
          )
          .all(type);
  res.json({ transactions: rows });
});

app.get('/api/admin/ad-stats', requireAdminAuth, (_req: AdminAuthedRequest, res: Response) => {
  const summary = db
    .prepare(
      `SELECT
         SUM(CASE WHEN event_type = 'requested' THEN 1 ELSE 0 END) AS requestedCount,
         SUM(CASE WHEN event_type = 'completed' THEN 1 ELSE 0 END) AS completedCount,
         SUM(CASE WHEN event_type = 'failed' THEN 1 ELSE 0 END) AS failedCount,
         SUM(CASE WHEN event_type = 'closed_early' THEN 1 ELSE 0 END) AS closedEarlyCount,
         SUM(CASE WHEN event_type = 'verification_failed' THEN 1 ELSE 0 END) AS rejectedCount
       FROM ad_events`
    )
    .get() as Record<string, number>;

  const totalPointsAwarded = (
    db.prepare(`SELECT COALESCE(SUM(points_awarded), 0) AS total FROM ad_reward_records`).get() as { total: number }
  ).total;

  const dailyBreakdown = db
    .prepare(
      `SELECT date(created_at) AS day,
              SUM(CASE WHEN event_type = 'requested' THEN 1 ELSE 0 END) AS requests,
              SUM(CASE WHEN event_type = 'completed' THEN 1 ELSE 0 END) AS completed,
              SUM(CASE WHEN event_type IN ('failed', 'closed_early', 'verification_failed') THEN 1 ELSE 0 END) AS failures
       FROM ad_events
       WHERE created_at >= datetime('now', '-30 days')
       GROUP BY date(created_at)
       ORDER BY day DESC`
    )
    .all();

  const recentEvents = db
    .prepare(
      `SELECT e.*, u.username FROM ad_events e LEFT JOIN users u ON u.id = e.user_id ORDER BY e.id DESC LIMIT 50`
    )
    .all();

  res.json({
    summary: {
      requestedCount: summary.requestedCount || 0,
      completedCount: summary.completedCount || 0,
      failedCount: summary.failedCount || 0,
      closedEarlyCount: summary.closedEarlyCount || 0,
      rejectedCount: summary.rejectedCount || 0,
      totalPointsAwarded,
    },
    dailyBreakdown,
    recentEvents,
  });
});

app.get('/api/admin/revenue', requireAdminAuth, (_req: AdminAuthedRequest, res: Response) => {
  const records = db.prepare(`SELECT * FROM revenue_records ORDER BY id DESC LIMIT 100`).all();
  const totals = db
    .prepare(
      `SELECT COALESCE(SUM(estimated_network_usd), 0) AS estimatedTotal,
              COALESCE(SUM(finalized_payout_usd), 0) AS finalizedTotal
       FROM revenue_records`
    )
    .get() as { estimatedTotal: number; finalizedTotal: number };

  res.json({ records, totals });
});

app.post('/api/admin/revenue', requireAdminAuth, requireUnlockedAdmin, (req: AdminAuthedRequest, res: Response) => {
  const b = req.body || {};
  const periodLabel = String(b.period_label || '').trim().slice(0, 60);
  const provider = String(b.provider || 'google_admob').trim().slice(0, 40);
  const est = Math.max(0, Number(b.estimated_network_usd) || 0);
  const fin = Math.max(0, Number(b.finalized_payout_usd) || 0);
  const status = b.status === 'finalized' ? 'finalized' : 'estimated';
  const notes = String(b.notes || '').trim().slice(0, 240);

  if (!periodLabel) {
    res.status(400).json({ error: 'Reporting period label is required (e.g. 2026-11).' });
    return;
  }

  db.prepare(
    `INSERT INTO revenue_records (period_label, provider, estimated_network_usd, finalized_payout_usd, status, notes, recorded_by)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(periodLabel, provider, est, fin, status, notes, req.admin!.username);

  res.status(201).json({ ok: true });
});

app.get('/api/admin/features', requireAdminAuth, (_req: AdminAuthedRequest, res: Response) => {
  res.json({ features: db.prepare(`SELECT * FROM feature_flags WHERE id = 1`).get() });
});

app.put('/api/admin/features', requireAdminAuth, requireUnlockedAdmin, (req: AdminAuthedRequest, res: Response) => {
  const b = req.body || {};
  db.prepare(
    `UPDATE feature_flags SET
       ai_assistant = ?,
       image_generation = ?,
       rewarded_ads = ?,
       match_rewards = ?,
       puzzles = ?,
       online_rooms = ?,
       sound_effects = ?,
       updated_at = datetime('now')
     WHERE id = 1`
  ).run(
    b.ai_assistant ? 1 : 0,
    b.image_generation ? 1 : 0,
    b.rewarded_ads ? 1 : 0,
    b.match_rewards ? 1 : 0,
    b.puzzles ? 1 : 0,
    b.online_rooms ? 1 : 0,
    b.sound_effects ? 1 : 0
  );
  res.json({ ok: true, features: db.prepare(`SELECT * FROM feature_flags WHERE id = 1`).get() });
});

app.get('/api/admin/security', requireAdminAuth, (_req: AdminAuthedRequest, res: Response) => {
  const settings = db.prepare(`SELECT * FROM security_settings WHERE id = 1`).get();
  const flaggedUsers = db
    .prepare(`SELECT id, username, points_balance, status, flag_reason FROM users WHERE flagged_suspicious = 1`)
    .all();
  res.json({ settings, flaggedUsers });
});

app.put('/api/admin/security', requireAdminAuth, requireUnlockedAdmin, (req: AdminAuthedRequest, res: Response) => {
  const b = req.body || {};
  db.prepare(
    `UPDATE security_settings SET
       session_ttl_minutes = ?,
       max_failed_logins = ?,
       lockout_minutes = ?,
       require_strict_unit_validation = ?,
       anti_fraud_cooldown_enabled = ?,
       updated_at = datetime('now')
     WHERE id = 1`
  ).run(
    Math.max(15, Math.min(1440, Math.floor(Number(b.session_ttl_minutes) || 240))),
    Math.max(3, Math.min(20, Math.floor(Number(b.max_failed_logins) || 5))),
    Math.max(1, Math.min(120, Math.floor(Number(b.lockout_minutes) || 15))),
    b.require_strict_unit_validation ? 1 : 0,
    b.anti_fraud_cooldown_enabled ? 1 : 0
  );
  res.json({ ok: true, settings: db.prepare(`SELECT * FROM security_settings WHERE id = 1`).get() });
});

app.post('/api/admin/security/revoke-sessions', requireAdminAuth, requireUnlockedAdmin, (req: AdminAuthedRequest, res: Response) => {
  db.prepare(`DELETE FROM admin_sessions WHERE admin_id = ? AND token_hash != ?`).run(
    req.admin!.adminId,
    req.admin!.sessionTokenHash
  );
  res.json({ ok: true });
});

app.get('/api/admin/backup', requireAdminAuth, (_req: AdminAuthedRequest, res: Response) => {
  const snapshot = {
    version: '1.0',
    exportedAt: new Date().toISOString(),
    ad_settings: db.prepare(`SELECT * FROM ad_settings WHERE id = 1`).get(),
    ai_settings: db.prepare(`SELECT * FROM ai_settings WHERE id = 1`).get(),
    feature_flags: db.prepare(`SELECT * FROM feature_flags WHERE id = 1`).get(),
    security_settings: db.prepare(`SELECT * FROM security_settings WHERE id = 1`).get(),
    revenue_records: db.prepare(`SELECT * FROM revenue_records`).all(),
    users: db
      .prepare(
        `SELECT id, username, avatar, player2_name, player2_avatar, elo, wins, losses, draws, puzzle_score, points_balance, status, flagged_suspicious, flag_reason, created_at FROM users`
      )
      .all(),
  };
  res.json(snapshot);
});

app.post('/api/admin/restore', requireAdminAuth, requireUnlockedAdmin, (req: AdminAuthedRequest, res: Response) => {
  const snap = req.body;
  if (!snap || typeof snap !== 'object' || snap.version !== '1.0') {
    res.status(400).json({ error: 'Invalid backup snapshot format.' });
    return;
  }

  try {
    db.transaction(() => {
      if (snap.ad_settings) {
        const a = snap.ad_settings;
        const v = validateAdProviderIds({
          provider: a.provider || 'google_admob',
          admob_app_id: String(a.admob_app_id || ''),
          admob_rewarded_unit_id: String(a.admob_rewarded_unit_id || ''),
          admob_banner_unit_id: String(a.admob_banner_unit_id || ''),
          admob_interstitial_unit_id: String(a.admob_interstitial_unit_id || ''),
          admob_native_unit_id: String(a.admob_native_unit_id || ''),
          admob_app_open_unit_id: String(a.admob_app_open_unit_id || ''),
          sponsor_url: String(a.sponsor_url || ''),
        });
        if (!v.ok) throw new Error(`Backup ad_settings invalid: ${v.error}`);

        db.prepare(
          `UPDATE ad_settings SET
             provider = ?, environment_mode = ?, admob_app_id = ?, admob_rewarded_unit_id = ?,
             rewarded_ads_enabled = ?, reward_enabled = ?, reward_amount = ?, match_reward_amount = ?,
             daily_reward_limit = ?, cooldown_seconds = ?, sponsor_text = ?, sponsor_url = ?, updated_at = datetime('now')
           WHERE id = 1`
        ).run(
          a.provider || 'google_admob',
          a.environment_mode === 'PRODUCTION' ? 'PRODUCTION' : 'TEST',
          a.admob_app_id,
          a.admob_rewarded_unit_id,
          a.rewarded_ads_enabled ? 1 : 0,
          a.reward_enabled ? 1 : 0,
          Math.max(0, Math.floor(Number(a.reward_amount) || 50)),
          Math.max(0, Math.floor(Number(a.match_reward_amount) || 50)),
          Math.max(0, Math.floor(Number(a.daily_reward_limit) || 10)),
          Math.max(0, Math.floor(Number(a.cooldown_seconds) || 30)),
          String(a.sponsor_text || ''),
          String(a.sponsor_url || '')
        );
      }

      if (snap.feature_flags) {
        const f = snap.feature_flags;
        db.prepare(
          `UPDATE feature_flags SET ai_assistant = ?, image_generation = ?, rewarded_ads = ?, match_rewards = ?, puzzles = ?, online_rooms = ?, sound_effects = ?, updated_at = datetime('now') WHERE id = 1`
        ).run(
          f.ai_assistant ? 1 : 0,
          f.image_generation ? 1 : 0,
          f.rewarded_ads ? 1 : 0,
          f.match_rewards ? 1 : 0,
          f.puzzles ? 1 : 0,
          f.online_rooms ? 1 : 0,
          f.sound_effects ? 1 : 0
        );
      }

      if (snap.ai_settings) {
        const ai = snap.ai_settings;
        db.prepare(
          `UPDATE ai_settings SET ai_enabled = ?, chat_daily_limit = ?, system_prompt = ?, image_gen_enabled = ?, image_cost_points = ?, image_daily_limit = ?, updated_at = datetime('now') WHERE id = 1`
        ).run(
          ai.ai_enabled ? 1 : 0,
          Math.max(1, Math.floor(Number(ai.chat_daily_limit) || 40)),
          String(ai.system_prompt || 'You are PRO CHESS AI by Protik.'),
          ai.image_gen_enabled ? 1 : 0,
          Math.max(0, Math.floor(Number(ai.image_cost_points) ?? 10)),
          Math.max(1, Math.floor(Number(ai.image_daily_limit) || 10))
        );
      }
    })();

    res.json({ ok: true, message: 'Settings backup restored cleanly.' });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Restore failed.' });
  }
});

/* ========================================================================= */
/* VITE MIDDLEWARE (DEV) OR STATIC PRODUCTION SERVING                        */
/* ========================================================================= */
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PRO CHESS SERVER listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PRO CHESS SERVER:', err);
  process.exit(1);
});

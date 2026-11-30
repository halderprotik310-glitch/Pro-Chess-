import React, { useEffect, useRef, useState } from 'react';
import {
  Coins,
  PlayCircle,
  ShieldCheck,
  Trophy,
  AlertTriangle,
  Loader2,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  Play,
} from 'lucide-react';
import type { DailyQuotaSummary, PublicConfigPayload, WalletTransaction } from '../types/chess';
import { ProtikAdBridge, userAuthHeaders, type StoredPlayerCredentials } from '../utils/storage';

declare global {
  interface Window {
    google?: {
      ima?: any;
    };
  }
}

const GOOGLE_IMA_SDK_URL = 'https://imasdk.googleapis.com/js/sdkloader/ima3.js';
const GOOGLE_IMA_TEST_VAST_TAG =
  'https://pubads.g.doubleclick.net/gampad/ads?iu=/21775744923/external/single_ad_samples&sz=640x480&cust_params=sample_ct%3Dlinear&ciu_szs=300x250%2C728x90&gdfp_req=1&output=vast&unviewed_position_start=1&env=vp&impl=s&correlator=';

let imaLoadPromise: Promise<any> | null = null;
function loadGoogleImaSdk(): Promise<any> {
  if (window.google?.ima) return Promise.resolve(window.google.ima);
  if (imaLoadPromise) return imaLoadPromise;

  imaLoadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GOOGLE_IMA_SDK_URL}"]`);
    if (existing) {
      existing.addEventListener('load', () => {
        if (window.google?.ima) resolve(window.google.ima);
        else reject(new Error('Google IMA SDK unavailable'));
      });
      existing.addEventListener('error', () => {
        imaLoadPromise = null;
        reject(new Error('Google IMA SDK blocked or failed to load'));
      });
      return;
    }

    const script = document.createElement('script');
    script.src = GOOGLE_IMA_SDK_URL;
    script.async = true;
    script.onload = () => {
      if (window.google?.ima) {
        resolve(window.google.ima);
      } else {
        imaLoadPromise = null;
        reject(new Error('Google IMA SDK failed to initialize'));
      }
    };
    script.onerror = () => {
      imaLoadPromise = null;
      reject(new Error('Google IMA SDK blocked by browser/ad-blocker or network'));
    };
    document.head.appendChild(script);
  });
  return imaLoadPromise;
}

interface RewardsWalletViewProps {
  creds: StoredPlayerCredentials | null;
  pointsBalance: number;
  dailyQuota: DailyQuotaSummary;
  transactions: WalletTransaction[];
  publicConfig: PublicConfigPayload | null;
  onBalanceChanged: (newBalance: number) => void;
  onRefreshWallet: () => void;
  onNotify: (msg: string) => void;
  onGoToPlay: () => void;
  onGoToAiStudio: () => void;
}

interface WebAdSession {
  rewardNonce: string;
  customData: string;
  rewardedUnitId: string;
  environmentMode: 'TEST' | 'PRODUCTION';
}

export const RewardsWalletView: React.FC<RewardsWalletViewProps> = ({
  creds,
  pointsBalance,
  dailyQuota,
  transactions,
  publicConfig,
  onBalanceChanged,
  onRefreshWallet,
  onNotify,
  onGoToPlay,
  onGoToAiStudio,
}) => {
  const [adState, setAdState] = useState<'idle' | 'requesting' | 'showing' | 'verifying'>('idle');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [webAdSession, setWebAdSession] = useState<WebAdSession | null>(null);
  const [webAdStatus, setWebAdStatus] = useState<string>('Initializing Google Video Ad...');
  const [adMuted, setAdMuted] = useState<boolean>(true);
  const [adNeedsManualTap, setAdNeedsManualTap] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const adContainerRef = useRef<HTMLDivElement | null>(null);
  const adDisplayContainerRef = useRef<any>(null);
  const adsManagerRef = useRef<any>(null);
  const adsLoaderRef = useRef<any>(null);
  const completedRef = useRef(false);
  const startedRef = useRef(false);

  const adsCfg = publicConfig?.ads;
  const aiCfg = publicConfig?.ai;
  const isNativeAndroid = ProtikAdBridge.isNativeAndroidAvailable();

  // Preload official Google IMA HTML5 SDK silently on Web
  useEffect(() => {
    if (!isNativeAndroid) {
      loadGoogleImaSdk().catch(() => {});
    }
  }, [isNativeAndroid]);

  const cleanupImaInstances = () => {
    try {
      adsManagerRef.current?.destroy?.();
    } catch {
      // Ignore cleanup errors
    }
    try {
      adsLoaderRef.current?.destroy?.();
    } catch {
      // Ignore cleanup errors
    }
    adsManagerRef.current = null;
    adsLoaderRef.current = null;
  };

  useEffect(() => {
    window.__onProChessAdRewardEarned = async (payload) => {
      if (!creds) return;
      setAdState('verifying');
      setStatusMessage('Verifying rewarded advertisement callback with server...');
      setStatusError(null);
      try {
        const res = await fetch('/api/ads/verify-reward', {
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
          pendingSsv?: boolean;
          message?: string;
          error?: string;
        };

        if (data.pendingSsv) {
          setStatusMessage(data.message || 'Waiting for Google AdMob SSV verification.');
          onRefreshWallet();
          setAdState('idle');
          return;
        }

        if (!res.ok) {
          setStatusError(data.error || 'Reward verification failed. No points awarded.');
          setAdState('idle');
          return;
        }

        if (typeof data.balanceAfter === 'number') {
          onBalanceChanged(data.balanceAfter);
        }
        onRefreshWallet();
        setStatusMessage(`Verified reward credited: +${data.pointsAwarded ?? 50} points.`);
        onNotify(`+${data.pointsAwarded ?? 50} Points Awarded!`);
      } catch {
        setStatusError('Network error during reward verification.');
      } finally {
        setAdState('idle');
      }
    };

    window.__onProChessAdFailed = async (payload) => {
      setAdState('idle');
      setStatusError(`Advertisement failed to load or display (${payload.reason || 'SDK error'}). No points awarded.`);
      if (creds) {
        await fetch('/api/ads/log-failure', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...userAuthHeaders(creds) },
          body: JSON.stringify({ rewardNonce: payload.rewardNonce, eventType: 'failed', reason: payload.reason }),
        }).catch(() => {});
      }
    };

    window.__onProChessAdClosedEarly = async (payload) => {
      setAdState('idle');
      setStatusError('Advertisement was closed before completion. No points were awarded.');
      if (creds) {
        await fetch('/api/ads/log-failure', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...userAuthHeaders(creds) },
          body: JSON.stringify({ rewardNonce: payload.rewardNonce, eventType: 'closed_early', reason: payload.reason }),
        }).catch(() => {});
      }
    };

    return () => {
      cleanupImaInstances();
      delete window.__onProChessAdRewardEarned;
      delete window.__onProChessAdFailed;
      delete window.__onProChessAdClosedEarly;
    };
  }, [creds, onBalanceChanged, onRefreshWallet, onNotify]);

  // Run Google IMA HTML5 Video Ad when webAdSession is active
  useEffect(() => {
    if (!webAdSession || !creds) return;
    let cancelled = false;
    completedRef.current = false;
    startedRef.current = false;
    setAdNeedsManualTap(false);

    const loadTimeout = window.setTimeout(() => {
      if (!cancelled && !startedRef.current && !completedRef.current) {
        void failWebAd('Google video ad request timed out (check ad blocker or network)');
      }
    }, 15000);

    const verifyWebImaCompletion = async (session: WebAdSession) => {
      setAdState('verifying');
      setStatusMessage('Verifying completed Google Video Ad with server...');
      try {
        const res = await fetch('/api/ads/verify-reward', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...userAuthHeaders(creds),
          },
          body: JSON.stringify({
            platform: 'web_google_ima_sdk',
            rewardNonce: session.rewardNonce,
            customData: session.customData,
            adUnitId: 'google_ima_html5_test',
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          pointsAwarded?: number;
          balanceAfter?: number;
          error?: string;
        };
        if (!res.ok) {
          setStatusError(data.error || 'Ad reward verification failed. No points awarded.');
          return;
        }
        if (typeof data.balanceAfter === 'number') {
          onBalanceChanged(data.balanceAfter);
        }
        onRefreshWallet();
        setStatusMessage(`Verified Google Video Ad completed: +${data.pointsAwarded ?? 50} points credited.`);
        onNotify(`+${data.pointsAwarded ?? 50} Points Awarded!`);
      } catch {
        setStatusError('Network error while verifying ad reward.');
      } finally {
        setAdState('idle');
      }
    };

    async function failWebAd(reason: string) {
      if (cancelled || completedRef.current) return;
      window.clearTimeout(loadTimeout);
      cleanupImaInstances();
      adDisplayContainerRef.current = null;
      setWebAdSession(null);
      setAdState('idle');
      setStatusError(`Google Video Ad failed (${reason}). No points awarded.`);
      await fetch('/api/ads/log-failure', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...userAuthHeaders(creds!) },
        body: JSON.stringify({
          rewardNonce: webAdSession!.rewardNonce,
          eventType: 'failed',
          reason,
        }),
      }).catch(() => {});
    }

    const handleCompleteSuccess = () => {
      if (cancelled || completedRef.current) return;
      completedRef.current = true;
      window.clearTimeout(loadTimeout);
      const finishedSession = webAdSession;
      cleanupImaInstances();
      adDisplayContainerRef.current = null;
      setWebAdSession(null);
      void verifyWebImaCompletion(finishedSession);
    };

    const startImaPlayback = async () => {
      try {
        setWebAdStatus('Loading Google IMA HTML5 Video Ad SDK...');
        const ima = await loadGoogleImaSdk();
        if (cancelled) return;

        const containerEl = adContainerRef.current;
        const videoEl = videoRef.current;
        if (!containerEl || !videoEl) {
          await failWebAd('Video container unavailable');
          return;
        }

        // Reuse the AdDisplayContainer initialized synchronously inside click handler when available
        let adDisplayContainer = adDisplayContainerRef.current;
        if (!adDisplayContainer) {
          adDisplayContainer = new ima.AdDisplayContainer(containerEl, videoEl);
          adDisplayContainer.initialize();
          adDisplayContainerRef.current = adDisplayContainer;
        }

        const adsLoader = new ima.AdsLoader(adDisplayContainer);
        adsLoaderRef.current = adsLoader;

        adsLoader.addEventListener(
          ima.AdsManagerLoadedEvent.Type.ADS_MANAGER_LOADED,
          (loadedEvent: any) => {
            if (cancelled) return;
            const adsRenderingSettings = new ima.AdsRenderingSettings();
            adsRenderingSettings.restoreCustomPlaybackStateOnAdBreakComplete = true;

            const adsManager = loadedEvent.getAdsManager(videoEl, adsRenderingSettings);
            adsManagerRef.current = adsManager;

            adsManager.addEventListener(ima.AdErrorEvent.Type.AD_ERROR, (errEvent: any) => {
              const msg = errEvent?.getError?.()?.getMessage?.() || 'IMA playback error';
              void failWebAd(msg);
            });

            adsManager.addEventListener(ima.AdEvent.Type.STARTED, () => {
              startedRef.current = true;
              window.clearTimeout(loadTimeout);
              setAdNeedsManualTap(false);
              setWebAdStatus('Playing Google Video Ad — watch until finished to earn points');
            });

            adsManager.addEventListener(ima.AdEvent.Type.PAUSED, () => {
              if (!completedRef.current) {
                setAdNeedsManualTap(true);
                setWebAdStatus('Video paused — tap Play to continue watching');
              }
            });

            adsManager.addEventListener(ima.AdEvent.Type.RESUMED, () => {
              setAdNeedsManualTap(false);
              setWebAdStatus('Playing Google Video Ad — watch until finished to earn points');
            });

            adsManager.addEventListener(ima.AdEvent.Type.SKIPPED, () => {
              if (cancelled || completedRef.current) return;
              window.clearTimeout(loadTimeout);
              cleanupImaInstances();
              adDisplayContainerRef.current = null;
              setWebAdSession(null);
              setAdState('idle');
              setStatusError('Video ad was skipped before completion. No points were awarded.');
              void fetch('/api/ads/log-failure', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...userAuthHeaders(creds) },
                body: JSON.stringify({
                  rewardNonce: webAdSession.rewardNonce,
                  eventType: 'closed_early',
                  reason: 'User skipped Google IMA video ad before completion',
                }),
              }).catch(() => {});
            });

            adsManager.addEventListener(ima.AdEvent.Type.COMPLETE, handleCompleteSuccess);
            adsManager.addEventListener(ima.AdEvent.Type.ALL_ADS_COMPLETED, () => {
              if (startedRef.current) handleCompleteSuccess();
            });

            try {
              const width = Math.max(300, containerEl.clientWidth || 640);
              const height = Math.max(200, containerEl.clientHeight || 360);
              videoEl.muted = true;
              setAdMuted(true);
              adsManager.init(width, height, ima.ViewMode.NORMAL);
              adsManager.setVolume(0);
              adsManager.start();
              // Prompt manual tap if playback didn't begin within 2.5s (strict mobile gesture environments)
              window.setTimeout(() => {
                if (!cancelled && !startedRef.current && !completedRef.current) {
                  setAdNeedsManualTap(true);
                }
              }, 2500);
            } catch (startErr) {
              void failWebAd(startErr instanceof Error ? startErr.message : 'Unable to start video ad');
            }
          },
          false
        );

        adsLoader.addEventListener(
          ima.AdErrorEvent.Type.AD_ERROR,
          (errEvent: any) => {
            const msg = errEvent?.getError?.()?.getMessage?.() || 'No ad fill / blocked by browser';
            void failWebAd(msg);
          },
          false
        );

        setWebAdStatus('Requesting verified Google Test Video Ad...');
        const adsRequest = new ima.AdsRequest();
        adsRequest.adTagUrl = `${GOOGLE_IMA_TEST_VAST_TAG}${Date.now()}`;
        adsRequest.linearAdSlotWidth = Math.max(300, containerEl.clientWidth || 640);
        adsRequest.linearAdSlotHeight = Math.max(200, containerEl.clientHeight || 360);
        adsLoader.requestAds(adsRequest);
      } catch (err) {
        await failWebAd(err instanceof Error ? err.message : 'Failed to initialize Google IMA SDK');
      }
    };

    void startImaPlayback();

    return () => {
      cancelled = true;
      window.clearTimeout(loadTimeout);
      cleanupImaInstances();
    };
  }, [webAdSession]);

  const handleCloseWebAdEarly = async () => {
    const session = webAdSession;
    cleanupImaInstances();
    adDisplayContainerRef.current = null;
    setWebAdSession(null);
    setAdState('idle');
    if (completedRef.current) return;

    setStatusError('Advertisement was closed before completion. No points were awarded.');
    if (creds && session) {
      await fetch('/api/ads/log-failure', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...userAuthHeaders(creds) },
        body: JSON.stringify({
          rewardNonce: session.rewardNonce,
          eventType: 'closed_early',
          reason: 'User closed Google IMA modal before completion',
        }),
      }).catch(() => {});
    }
  };

  const handleWatchVideoAd = async () => {
    if (!creds) {
      onNotify('Player wallet session is initializing...');
      return;
    }
    setStatusMessage(null);
    setStatusError(null);
    setAdState('requesting');

    // Capture browser user-gesture activation synchronously BEFORE async fetch on Web
    if (!ProtikAdBridge.isNativeAndroidAvailable() && window.google?.ima && adContainerRef.current && videoRef.current) {
      try {
        const container = new window.google.ima.AdDisplayContainer(adContainerRef.current, videoRef.current);
        container.initialize();
        adDisplayContainerRef.current = container;
      } catch {
        adDisplayContainerRef.current = null;
      }
    }

    try {
      const res = await fetch('/api/ads/session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...userAuthHeaders(creds),
        },
      });
      const session = (await res.json().catch(() => ({}))) as {
        rewardNonce?: string;
        customData?: string;
        rewardedUnitId?: string;
        environmentMode?: 'TEST' | 'PRODUCTION';
        rewardAmount?: number;
        error?: string;
      };

      if (!res.ok || !session.rewardNonce || !session.customData || !session.rewardedUnitId) {
        adDisplayContainerRef.current = null;
        setStatusError(session.error || 'Rewarded ads are currently unavailable.');
        setAdState('idle');
        return;
      }

      if (ProtikAdBridge.isNativeAndroidAvailable() && window.AndroidAdMob?.showRewardedAdWithVerification) {
        setAdState('showing');
        setStatusMessage('Loading verified rewarded advertisement from Google Mobile Ads SDK...');
        window.AndroidAdMob.showRewardedAdWithVerification(
          session.rewardedUnitId,
          session.rewardNonce,
          session.customData,
          creds.userId
        );
        return;
      }

      if (session.environmentMode === 'PRODUCTION') {
        adDisplayContainerRef.current = null;
        setAdState('idle');
        await fetch('/api/ads/log-failure', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...userAuthHeaders(creds) },
          body: JSON.stringify({
            rewardNonce: session.rewardNonce,
            eventType: 'failed',
            reason: 'PRODUCTION AdMob rewarded ad unit requires Android app',
          }),
        }).catch(() => {});
        setStatusError(
          'Live PRODUCTION AdMob rewarded units only run inside the Android app. Switch AdMob Configuration to TEST mode in Admin Panel to watch test video ads in this browser.'
        );
        return;
      }

      setAdState('showing');
      setWebAdStatus('Starting Google Video Ad...');
      setWebAdSession({
        rewardNonce: session.rewardNonce,
        customData: session.customData,
        rewardedUnitId: session.rewardedUnitId,
        environmentMode: session.environmentMode || 'TEST',
      });
    } catch {
      adDisplayContainerRef.current = null;
      setAdState('idle');
      setStatusError('Failed to contact rewarded ad server.');
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Wallet Hero */}
      <div className="glass-panel rounded-2xl p-6 sm:p-8 border border-amber-500/30 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="text-xs font-mono uppercase tracking-[0.22em] text-amber-700 dark:text-amber-400 font-bold">
            AUTHORITATIVE POINTS WALLET · BY PROTIK
          </div>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-300 via-amber-500 to-amber-700 text-slate-950 flex items-center justify-center shadow-md">
              <Coins className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Current Balance</div>
              <div className="font-mono tabular-nums text-3xl sm:text-4xl font-black gold-gradient-text">
                {pointsBalance} PTS
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={adState !== 'idle' || adsCfg?.rewardedAdsEnabled === false}
            onClick={() => void handleWatchVideoAd()}
            className="gold-btn px-6 py-3.5 rounded-xl text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {adState !== 'idle' ? <Loader2 className="w-4 h-4 animate-spin" /> : <PlayCircle className="w-4 h-4" />}
            <span>Watch Video Ad (+{adsCfg?.rewardAmount ?? 50} pts)</span>
          </button>
          <button
            type="button"
            onClick={onGoToPlay}
            className="px-5 py-3.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer hover:border-amber-400"
          >
            <Trophy className="w-4 h-4 text-amber-500" />
            <span>Play Match (+{adsCfg?.matchRewardAmount ?? 50} pts)</span>
          </button>
          <button
            type="button"
            onClick={onGoToAiStudio}
            className="px-5 py-3.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer hover:border-amber-400"
          >
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span>AI Image ({aiCfg?.imageCostPoints ?? 10} pts)</span>
          </button>
        </div>
      </div>

      {/* Verification / Status Alerts */}
      {statusMessage && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/35 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2.5">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {statusError && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{statusError}</span>
        </div>
      )}

      {/* Rules & Native Status Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="glass-panel rounded-2xl p-5 space-y-1.5">
          <div className="text-xs font-bold text-amber-700 dark:text-amber-400 uppercase">Eligible Chess Match</div>
          <div className="font-mono tabular-nums text-2xl font-extrabold text-slate-900 dark:text-white">
            +{adsCfg?.matchRewardAmount ?? 50} Points
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Awarded once per verified completed match via server-side match ID lock.
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-5 space-y-1.5">
          <div className="text-xs font-bold text-amber-700 dark:text-amber-400 uppercase">Verified Rewarded Ad</div>
          <div className="font-mono tabular-nums text-2xl font-extrabold text-slate-900 dark:text-white">
            +{adsCfg?.rewardAmount ?? 50} Points
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Today: {dailyQuota.adsToday}/{adsCfg?.dailyRewardLimit ?? 10} ·{' '}
            {isNativeAndroid ? 'Android AdMob SDK Ready' : `Web Google IMA (${adsCfg?.environmentMode || 'TEST'})`}
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-5 space-y-1.5">
          <div className="text-xs font-bold text-amber-700 dark:text-amber-400 uppercase">AI Image Generation</div>
          <div className="font-mono tabular-nums text-2xl font-extrabold text-slate-900 dark:text-white">
            -{aiCfg?.imageCostPoints ?? 10} Points
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Deducted only after AI artwork generation succeeds cleanly.
          </p>
        </div>
      </div>

      {/* Transaction History Ledger */}
      <div className="glass-panel rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-amber-500/20 pb-3">
          <h2 className="font-[family-name:var(--font-display)] text-lg font-bold text-slate-900 dark:text-amber-300">
            Points Transaction Ledger
          </h2>
          <button
            type="button"
            onClick={onRefreshWallet}
            className="text-xs text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
          >
            Refresh Ledger
          </button>
        </div>

        {transactions.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
            No wallet transactions recorded yet. Complete an eligible chess match or watch a verified video ad to earn 50 points.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-amber-500/20 font-mono uppercase text-amber-700 dark:text-amber-400">
                  <th className="py-2.5 px-3">Date (UTC)</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Description</th>
                  <th className="py-2.5 px-3 text-right">Amount</th>
                  <th className="py-2.5 px-3 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-500/10">
                {transactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {tx.created_at}
                    </td>
                    <td className="py-2.5 px-3 font-mono uppercase">{tx.type.replace(/_/g, ' ')}</td>
                    <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">{tx.description}</td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono tabular-nums font-bold ${
                        tx.amount >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                      {tx.balance_after}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Permanently Mounted Google IMA HTML5 Video Ad Overlay Container (preserves mobile user-gesture activation) */}
      <div
        className={
          webAdSession
            ? 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md'
            : 'fixed -left-[9999px] -top-[9999px] w-[640px] h-[360px] opacity-0 pointer-events-none'
        }
        aria-hidden={!webAdSession}
      >
        <div className="w-full max-w-2xl rounded-2xl bg-[#070d1d] border border-amber-500/40 shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-amber-500/20">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-widest text-amber-400">
                Google IMA HTML5 SDK · Verified Rewarded Video ({webAdSession?.environmentMode || 'TEST'})
              </div>
              <div className="text-xs font-semibold text-white mt-0.5">{webAdStatus}</div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const nextMuted = !adMuted;
                  setAdMuted(nextMuted);
                  if (videoRef.current) videoRef.current.muted = nextMuted;
                  try {
                    adsManagerRef.current?.setVolume?.(nextMuted ? 0 : 1);
                  } catch {
                    // Ignore volume toggle errors
                  }
                }}
                title={adMuted ? 'Unmute Ad' : 'Mute Ad'}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-amber-500/30 text-amber-300 cursor-pointer"
              >
                {adMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => void handleCloseWebAdEarly()}
                title="Close Ad Early (0 points)"
                className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-500/40 text-rose-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Close</span>
              </button>
            </div>
          </div>

          <div className="relative w-full aspect-video bg-black flex items-center justify-center">
            <video ref={videoRef} muted playsInline className="w-full h-full object-contain" />
            <div ref={adContainerRef} className="absolute inset-0 w-full h-full" />
            {adNeedsManualTap && (
              <button
                type="button"
                onClick={() => {
                  try {
                    adsManagerRef.current?.resume?.();
                    adsManagerRef.current?.start?.();
                    setAdNeedsManualTap(false);
                  } catch {
                    // Ignore manual start errors
                  }
                }}
                className="relative z-10 gold-btn px-5 py-3 rounded-xl text-xs uppercase flex items-center gap-2 cursor-pointer shadow-xl"
              >
                <Play className="w-4 h-4" />
                <span>Tap to Start / Resume Video Ad</span>
              </button>
            )}
          </div>

          <div className="px-4 py-2.5 bg-slate-950/90 text-[11px] text-slate-400 flex items-center justify-between">
            <span>Complete the full video ad to earn +{adsCfg?.rewardAmount ?? 50} pts.</span>
            <span className="font-mono text-amber-300">Closing early awards 0 pts</span>
          </div>
        </div>
      </div>
    </div>
  );
};

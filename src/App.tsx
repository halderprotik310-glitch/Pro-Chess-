import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, Moon, Sun, Volume2, VolumeX, ArrowRight, Lock, Coins } from 'lucide-react';
import { AdminPanel } from './components/AdminPanel';
import { ArenaView } from './components/ArenaView';
import {
  AcademyView,
  AnalysisView,
  BestMoveHintsView,
  OpeningExplorerView,
  PuzzlesView,
} from './components/ChessCenterViews';
import { DashboardView } from './components/DashboardView';
import {
  EditPlayersModal,
  GameOverModal,
  PromotionModal,
  QuickPlayModal,
} from './components/Modals';
import {
  AboutView,
  AppSettingsView,
  BoardThemesView,
  HelpSupportView,
  LeaderboardView,
  MatchHistoryView,
  PieceStylesView,
  PlayerStatsView,
  PrivacyPolicyView,
  ProfileView,
  SoundSettingsView,
} from './components/PlayerAndSettingsViews';
import { ProChessAiView } from './components/ProChessAiView';
import { RewardsWalletView } from './components/RewardsWalletView';
import {
  AiSetupView,
  LocalMultiplayerSetupView,
  OnlineMultiplayerView,
  PlayChessHubView,
} from './components/SetupViews';
import { AI_ICON_URL, APP_ICON_URL, Sidebar } from './components/Sidebar';
import { I18N } from './data/chessContent';
import { ChessAIEngine } from './engine/chessAI';
import type {
  AiDifficulty,
  AppLanguage,
  AppSettings,
  AppState,
  DailyQuotaSummary,
  GameConfig,
  NavSectionId,
  PlayerColor,
  PlayerProfile,
  PublicConfigPayload,
  SideChoice,
  WalletTransaction,
} from './types/chess';
import {
  DEFAULT_STATE,
  ProtikAdBridge,
  SoundFX,
  STORAGE_KEY,
  claimCompletedMatchReward,
  ensureUserSession,
  fetchPublicConfig,
  fetchWalletSnapshot,
  loadAppState,
  saveAppState,
  syncProfileToServer,
  type StoredPlayerCredentials,
} from './utils/storage';

const SECTION_TITLES: Record<NavSectionId, string> = {
  dashboard: 'Dashboard',
  'play-chess': 'Play Chess',
  'local-multiplayer': 'Local Multiplayer',
  'play-vs-ai': 'Play vs AI',
  'online-multiplayer': 'Online Multiplayer',
  'pro-chess-ai': 'PRO CHESS AI',
  'rewards-wallet': 'Rewards & Wallet',
  puzzles: 'Chess Puzzles',
  academy: 'Training Academy',
  openings: 'Opening Explorer',
  analysis: 'Game Analysis',
  hints: 'Best Move & Hints',
  profile: 'My Profile',
  leaderboard: 'Leaderboard',
  history: 'Match History',
  statistics: 'Player Statistics',
  'board-themes': 'Board Themes',
  'piece-styles': 'Chess Piece Styles',
  'sound-settings': 'Sound Settings',
  'app-settings': 'Application Settings',
  'admin-panel': 'Admin Control Center',
  help: 'Help & Support',
  about: 'About Pro Chess',
  privacy: 'Privacy Policy',
  arena: 'Chess Arena',
};

export default function App() {
  const [appState, setAppState] = useState<AppState>(() => loadAppState());
  const [bootStage, setBootStage] = useState<'loading' | 'splash' | 'app'>('loading');
  const [loadProgress, setLoadProgress] = useState(20);

  const [activeSection, setActiveSection] = useState<NavSectionId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Active Match Engine State (Untimed — zero clocks or timers)
  const gameRef = useRef<Chess>(new Chess());
  const activeMatchIdRef = useRef<string>(`match_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  const [fenState, setFenState] = useState<string>(() => gameRef.current.fen());
  const [hasActiveMatch, setHasActiveMatch] = useState(false);
  const [gameConfig, setGameConfig] = useState<GameConfig>({
    mode: 'ai',
    aiLevel: 'intermediate',
    playerSide: 'w',
    boardOrientation: 'w',
    isAiThinking: false,
    gameOverHandled: false,
  });

  // Server Authoritative Wallet & Config State
  const [userCreds, setUserCreds] = useState<StoredPlayerCredentials | null>(null);
  const [pointsBalance, setPointsBalance] = useState<number>(0);
  const [dailyQuota, setDailyQuota] = useState<DailyQuotaSummary>({ adsToday: 0, chatsToday: 0, imagesToday: 0 });
  const [walletTransactions, setWalletTransactions] = useState<WalletTransaction[]>([]);
  const [publicConfig, setPublicConfig] = useState<PublicConfigPayload | null>(null);

  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [legalTargets, setLegalTargets] = useState<Move[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [hintMove, setHintMove] = useState<{ from: string; to: string } | null>(null);
  const [redoStack, setRedoStack] = useState<Move[]>([]);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: string; to: string } | null>(null);

  // Analysis PGN seed
  const [analysisSeedPgn, setAnalysisSeedPgn] = useState('');

  // Modals
  const [quickPlayOpen, setQuickPlayOpen] = useState(false);
  const [editPlayersOpen, setEditPlayersOpen] = useState(false);
  const [gameOverState, setGameOverState] = useState<{
    open: boolean;
    icon: string;
    title: string;
    reason: string;
    eloSummary: string;
    isCheckmate: boolean;
  }>({
    open: false,
    icon: '🏆',
    title: 'Victory!',
    reason: 'Checkmate',
    eloSummary: '',
    isCheckmate: false,
  });

  // Toast Notification
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2800);
  }, []);

  const refreshPublicConfig = useCallback(async () => {
    try {
      const cfg = await fetchPublicConfig();
      setPublicConfig(cfg);
    } catch {
      // Ignore transient network errors cleanly
    }
  }, []);

  const refreshWallet = useCallback(async () => {
    if (!userCreds) return;
    try {
      const snap = await fetchWalletSnapshot(userCreds);
      setPointsBalance(snap.user.pointsBalance);
      setDailyQuota(snap.daily);
      setWalletTransactions(snap.transactions);
    } catch {
      // Ignore transient wallet refresh errors
    }
  }, [userCreds]);

  // Persist appState changes & sync Dark/Light + CSS vars
  useEffect(() => {
    saveAppState(appState);

    const root = document.documentElement;
    if (appState.settings.uiMode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.style.setProperty('--anim-speed', appState.settings.animSpeed || '0.18s');
  }, [appState]);

  // Boot Loading -> Splash sequence + Initialize Server Session & Public Config
  useEffect(() => {
    void refreshPublicConfig();
    void ensureUserSession(appState.profile)
      .then((res) => {
        setUserCreds(res.creds);
        setPointsBalance(res.user.pointsBalance);
        setDailyQuota(res.daily);
        setWalletTransactions(res.transactions);
      })
      .catch(() => {});

    const t1 = window.setTimeout(() => setLoadProgress(65), 180);
    const t2 = window.setTimeout(() => setLoadProgress(100), 420);
    const t3 = window.setTimeout(() => setBootStage('splash'), 700);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, []);

  const updateProfile = (patch: Partial<PlayerProfile>) => {
    setAppState((prev) => {
      const nextProfile = { ...prev.profile, ...patch };
      if (userCreds) {
        void syncProfileToServer(userCreds, nextProfile);
      }
      return {
        ...prev,
        profile: nextProfile,
      };
    });
  };

  const updateSettings = (patch: Partial<AppSettings>) => {
    setAppState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const copyText = (text: string, successMsg: string) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast(successMsg),
        () => showToast(successMsg)
      );
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast(successMsg);
    }
  };

  /* ========================================================================= */
  /* CORE CHESS ENGINE CONTROLLERS                                             */
  /* ========================================================================= */
  const playMoveAudio = (mv: Move, instance: Chess) => {
    const soundOn = appState.settings.sound;
    if (instance.isCheckmate()) {
      SoundFX.play('victory', soundOn);
    } else if (instance.isCheck()) {
      SoundFX.play('check', soundOn);
    } else if (mv.captured) {
      SoundFX.play('capture', soundOn);
    } else {
      SoundFX.play('move', soundOn);
    }
  };

  const handleMatchCompletion = (
    winner: 'w' | 'b' | 'draw',
    reason: string,
    cfg: GameConfig,
    isCheckmate = false
  ) => {
    if (cfg.gameOverHandled) return;
    setGameConfig((prev) => ({ ...prev, gameOverHandled: true, isAiThinking: false }));

    const p1Name = appState.profile.username || 'Player 1';
    const p2Name = appState.profile.player2Name || 'Player 2';

    let icon = '🤝';
    let title = 'Match Drawn';
    let eloDelta = 2;
    let resultTag = 'Draw';
    let outcome: 'win' | 'loss' | 'draw' = 'draw';

    if (winner === 'draw') {
      icon = '🤝';
      title = 'Match Drawn';
      eloDelta = 2;
      resultTag = 'Draw';
      outcome = 'draw';
    } else if (cfg.mode === 'local') {
      icon = '👑';
      title = winner === 'w' ? `${p1Name} Wins!` : `${p2Name} Wins!`;
      eloDelta = 5;
      resultTag = winner === 'w' ? `${p1Name} Won` : `${p2Name} Won`;
      outcome = 'win';
      SoundFX.play('victory', appState.settings.sound);
    } else if (winner === cfg.playerSide) {
      icon = '🏆';
      title = 'Victory!';
      const bonusMap: Record<AiDifficulty, number> = {
        beginner: 8,
        intermediate: 14,
        advanced: 20,
        expert: 28,
      };
      eloDelta = bonusMap[cfg.aiLevel] || 12;
      resultTag = 'Win';
      outcome = 'win';
      SoundFX.play('victory', appState.settings.sound);
    } else {
      icon = '🛡️';
      title = 'Defeat';
      eloDelta = -10;
      resultTag = 'Loss';
      outcome = 'loss';
    }

    const nextElo = Math.max(400, appState.profile.elo + eloDelta);
    const pgn = gameRef.current.pgn();
    const movesCount = gameRef.current.history().length;
    const matchId = activeMatchIdRef.current;

    const updatedProfile: PlayerProfile = {
      ...appState.profile,
      elo: nextElo,
      wins: appState.profile.wins + (outcome === 'win' ? 1 : 0),
      losses: appState.profile.losses + (outcome === 'loss' ? 1 : 0),
      draws: appState.profile.draws + (outcome === 'draw' ? 1 : 0),
      history: [
        {
          id: matchId,
          date: new Date().toLocaleDateString(),
          opponent: cfg.mode === 'ai' ? `Computer (${cfg.aiLevel})` : p2Name,
          mode: cfg.mode,
          playerSide: cfg.playerSide,
          result: resultTag,
          outcome,
          reason,
          eloDelta,
          movesCount,
          pgn,
        },
        ...appState.profile.history,
      ].slice(0, 30),
    };

    setAppState((prev) => ({
      ...prev,
      profile: updatedProfile,
    }));

    if (userCreds) {
      void syncProfileToServer(userCreds, updatedProfile);
      void claimCompletedMatchReward(userCreds, {
        matchId,
        mode: cfg.mode,
        outcome,
        pgn,
        reason,
      }).then((rewardRes) => {
        if (rewardRes.ok && typeof rewardRes.pointsAwarded === 'number' && rewardRes.pointsAwarded > 0) {
          if (typeof rewardRes.balanceAfter === 'number') {
            setPointsBalance(rewardRes.balanceAfter);
          }
          void refreshWallet();
          showToast(`Match Reward Credited: +${rewardRes.pointsAwarded} Points!`);
        }
      });
    }

    ProtikAdBridge.showInterstitialAfterMatch(publicConfig?.ads.activeInterstitialUnitId);

    window.setTimeout(() => {
      setGameOverState({
        open: true,
        icon,
        title,
        reason,
        eloSummary: `Rating: ${eloDelta >= 0 ? '+' : ''}${eloDelta} ELO (Now ${nextElo})`,
        isCheckmate,
      });
    }, 320);
  };

  const checkEndOfGame = (cfg: GameConfig): boolean => {
    const g = gameRef.current;
    if (!g.isGameOver()) return false;

    if (g.isCheckmate()) {
      const winner = g.turn() === 'w' ? 'b' : 'w';
      handleMatchCompletion(winner, 'Checkmate!', cfg, true);
    } else if (g.isStalemate()) {
      handleMatchCompletion('draw', 'Draw by Stalemate', cfg);
    } else if (g.isThreefoldRepetition()) {
      handleMatchCompletion('draw', 'Draw by Threefold Repetition', cfg);
    } else if (g.isInsufficientMaterial()) {
      handleMatchCompletion('draw', 'Draw by Insufficient Material', cfg);
    } else if (g.isDraw()) {
      handleMatchCompletion('draw', 'Draw by 50-Move Rule', cfg);
    }
    return true;
  };

  const triggerAiTurn = async (cfg: GameConfig) => {
    setGameConfig((prev) => ({ ...prev, isAiThinking: true }));
    await new Promise((r) => setTimeout(r, 320));

    const g = gameRef.current;
    if (g.isGameOver() || cfg.gameOverHandled) {
      setGameConfig((prev) => ({ ...prev, isAiThinking: false }));
      return;
    }

    const aiMove = await ChessAIEngine.computeBestMove(g.fen(), cfg.aiLevel);
    if (!aiMove) {
      setGameConfig((prev) => ({ ...prev, isAiThinking: false }));
      return;
    }

    try {
      const executed = g.move({
        from: aiMove.from,
        to: aiMove.to,
        promotion: aiMove.promotion || 'q',
      });
      setFenState(g.fen());
      setLastMove({ from: executed.from, to: executed.to });
      playMoveAudio(executed, g);
      setGameConfig((prev) => ({ ...prev, isAiThinking: false }));
      checkEndOfGame(cfg);
    } catch {
      setGameConfig((prev) => ({ ...prev, isAiThinking: false }));
    }
  };

  const startMatch = (opts: {
    mode: 'ai' | 'local';
    aiLevel?: AiDifficulty;
    playerSide?: SideChoice;
    initialFen?: string;
  }) => {
    const g = new Chess();
    if (opts.initialFen) {
      try {
        g.load(opts.initialFen);
      } catch {
        // Default starting position
      }
    }
    gameRef.current = g;
    activeMatchIdRef.current = `match_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    setFenState(g.fen());
    setSelectedSquare(null);
    setLegalTargets([]);
    setLastMove(null);
    setHintMove(null);
    setRedoStack([]);
    setPendingPromotion(null);
    setGameOverState((prev) => ({ ...prev, open: false }));

    let chosenSide: PlayerColor = opts.playerSide === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : opts.playerSide || 'w';
    if (opts.initialFen) {
      chosenSide = g.turn();
    }

    const nextCfg: GameConfig = {
      mode: opts.mode,
      aiLevel: opts.aiLevel || 'intermediate',
      playerSide: chosenSide,
      boardOrientation: chosenSide,
      isAiThinking: false,
      gameOverHandled: false,
    };

    setGameConfig(nextCfg);
    setHasActiveMatch(true);
    setBootStage('app');
    setActiveSection('arena');

    if (nextCfg.mode === 'ai' && g.turn() !== nextCfg.playerSide && !g.isGameOver()) {
      void triggerAiTurn(nextCfg);
    }
  };

  const executePlayerMove = (moveObj: { from: string; to: string; promotion?: PieceSymbol }) => {
    const g = gameRef.current;
    try {
      const result = g.move(moveObj);
      setFenState(g.fen());
      setSelectedSquare(null);
      setLegalTargets([]);
      setHintMove(null);
      setRedoStack([]);
      setLastMove({ from: result.from, to: result.to });
      playMoveAudio(result, g);

      if (gameConfig.mode === 'local' && appState.settings.autoFlipLocal) {
        setGameConfig((prev) => ({ ...prev, boardOrientation: g.turn() }));
      }

      if (checkEndOfGame(gameConfig)) return;

      if (gameConfig.mode === 'ai' && g.turn() !== gameConfig.playerSide) {
        void triggerAiTurn(gameConfig);
      }
    } catch {
      // Illegal move ignored safely
    }
  };

  const handleArenaSquareClick = (sq: Square) => {
    const g = gameRef.current;
    if (g.isGameOver() || gameConfig.gameOverHandled || gameConfig.isAiThinking) return;
    if (gameConfig.mode === 'ai' && g.turn() !== gameConfig.playerSide) return;

    const targetMove = legalTargets.find((m) => m.to === sq);
    if (targetMove && selectedSquare) {
      if (targetMove.isPromotion()) {
        setPendingPromotion({ from: selectedSquare, to: sq });
        return;
      }
      executePlayerMove({ from: selectedSquare, to: sq });
      return;
    }

    const piece = g.get(sq);
    if (piece && piece.color === g.turn()) {
      setSelectedSquare(sq);
      setLegalTargets(g.moves({ square: sq, verbose: true }));
    } else {
      setSelectedSquare(null);
      setLegalTargets([]);
    }
  };

  const handleUndo = () => {
    const g = gameRef.current;
    if (gameConfig.isAiThinking || g.history().length === 0) return;

    const undone: Move[] = [];
    if (gameConfig.mode === 'ai' && g.history().length >= 2) {
      const m1 = g.undo();
      const m2 = g.undo();
      if (m1) undone.push(m1);
      if (m2) undone.push(m2);
    } else {
      const m = g.undo();
      if (m) undone.push(m);
    }

    setRedoStack((prev) => [...prev, ...undone]);
    setFenState(g.fen());
    setSelectedSquare(null);
    setLegalTargets([]);
    setHintMove(null);
    setLastMove(null);
    showToast('Move undone');
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const g = gameRef.current;
    const nextStack = [...redoStack];
    const m = nextStack.pop();
    if (m) {
      g.move(m);
      setLastMove({ from: m.from, to: m.to });
    }
    if (gameConfig.mode === 'ai' && nextStack.length > 0 && g.turn() !== gameConfig.playerSide) {
      const m2 = nextStack.pop();
      if (m2) {
        g.move(m2);
        setLastMove({ from: m2.from, to: m2.to });
      }
    }
    setRedoStack(nextStack);
    setFenState(g.fen());
    showToast('Move redone');
  };

  const handleHint = async () => {
    const g = gameRef.current;
    if (g.isGameOver() || gameConfig.isAiThinking) return;
    showToast('Calculating Grandmaster Hint...');
    const best = await ChessAIEngine.computeBestMove(g.fen(), 'advanced');
    if (best) {
      setHintMove({ from: best.from, to: best.to });
      showToast(`Suggested Move: ${best.from.toUpperCase()} → ${best.to.toUpperCase()} (${best.san})`);
    }
  };

  const handleOfferDraw = () => {
    const g = gameRef.current;
    if (g.isGameOver() || gameConfig.gameOverHandled) return;
    if (gameConfig.mode === 'local') {
      handleMatchCompletion('draw', 'Draw agreed by both players', gameConfig);
      return;
    }
    const evalCp = ChessAIEngine.evaluateBoard(g);
    const aiIsWhite = gameConfig.playerSide === 'b';
    const aiAdvantage = aiIsWhite ? evalCp : -evalCp;
    if (aiAdvantage <= 50 && g.history().length >= 10) {
      handleMatchCompletion('draw', 'Computer accepted your draw offer', gameConfig);
    } else {
      showToast('Computer declined the draw offer');
    }
  };

  const handleResign = () => {
    const g = gameRef.current;
    if (g.isGameOver() || gameConfig.gameOverHandled) return;
    const winner =
      gameConfig.mode === 'local'
        ? g.turn() === 'w'
          ? 'b'
          : 'w'
        : gameConfig.playerSide === 'w'
          ? 'b'
          : 'w';
    handleMatchCompletion(winner, 'Match resigned', gameConfig);
  };

  const handleSaveMatch = () => {
    const g = gameRef.current;
    setAppState((prev) => ({
      ...prev,
      savedGame: {
        fen: g.fen(),
        pgn: g.pgn(),
        mode: gameConfig.mode,
        aiLevel: gameConfig.aiLevel,
        playerSide: gameConfig.playerSide,
      },
    }));
    showToast('Match saved to local storage!');
  };

  const handleResumeSaved = () => {
    const sg = appState.savedGame;
    if (!sg) return;
    const g = new Chess();
    if (sg.pgn) {
      try {
        g.loadPgn(sg.pgn);
      } catch {
        g.load(sg.fen);
      }
    } else if (sg.fen) {
      g.load(sg.fen);
    }
    gameRef.current = g;
    setFenState(g.fen());
    setSelectedSquare(null);
    setLegalTargets([]);
    setLastMove(null);
    setHintMove(null);
    setRedoStack([]);
    setGameConfig({
      mode: sg.mode,
      aiLevel: sg.aiLevel,
      playerSide: sg.playerSide,
      boardOrientation: sg.playerSide,
      isAiThinking: false,
      gameOverHandled: false,
    });
    setHasActiveMatch(true);
    setBootStage('app');
    setActiveSection('arena');
    showToast('Saved match resumed!');
  };

  const handleSolvePuzzle = (points: number, puzzleId: number) => {
    setAppState((prev) => {
      const alreadySolved = prev.profile.solvedPuzzleIds.includes(puzzleId);
      return {
        ...prev,
        profile: {
          ...prev.profile,
          puzzleScore: prev.profile.puzzleScore + (alreadySolved ? 0 : points),
          solvedPuzzleIds: alreadySolved
            ? prev.profile.solvedPuzzleIds
            : [...prev.profile.solvedPuzzleIds, puzzleId],
        },
      };
    });
    showToast(`Puzzle solved! (+${points} pts)`);
  };

  const openAnalysisWithPgn = (pgn: string) => {
    setAnalysisSeedPgn(pgn);
    setActiveSection('analysis');
  };

  /* ========================================================================= */
  /* 1. LOADING SCREEN                                                         */
  /* ========================================================================= */
  if (bootStage === 'loading') {
    return (
      <div className="fixed inset-0 z-50 bg-[#04070e] text-white flex flex-col items-center justify-center p-6">
        <div className="animate-crown mb-6">
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl p-1 bg-gradient-to-br from-amber-300 via-amber-500 to-amber-700 shadow-[0_0_30px_rgba(212,175,55,0.3)] overflow-hidden">
            <img
              src={APP_ICON_URL}
              alt="PRO CHESS GAME BY PROTIK"
              className="w-full h-full object-cover rounded-[20px]"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
        <h1 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-extrabold tracking-widest text-center gold-gradient-text">
          PRO CHESS GAME
        </h1>
        <p className="text-xs font-bold tracking-[0.28em] text-amber-300 mt-1">BY PROTIK</p>
        <p className="text-xs sm:text-sm tracking-[0.35em] text-amber-400/80 mt-2 font-semibold">
          PLAY • THINK • MASTER
        </p>
        <div className="w-64 sm:w-80 h-1.5 bg-slate-900 rounded-full overflow-hidden mt-7 border border-amber-500/25">
          <div
            className="h-full bg-gradient-to-r from-amber-600 via-amber-400 to-amber-500 transition-all duration-300"
            style={{ width: `${loadProgress}%` }}
          />
        </div>
        <p className="text-xs text-slate-400 mt-3 font-mono">Preparing Chess Arena...</p>
      </div>
    );
  }

  /* ========================================================================= */
  /* 2. SPLASH SCREEN                                                          */
  /* ========================================================================= */
  if (bootStage === 'splash') {
    return (
      <div className="min-h-screen bg-[#04070e] text-white flex flex-col items-center justify-between p-6 sm:p-10 text-center">
        <div className="w-full max-w-5xl flex justify-between items-center pt-1 text-xs font-mono text-amber-300/80">
          <span>PRO CHESS PLATFORM</span>
          <span>UNTIMED TOURNAMENT EDITION</span>
        </div>

        <div className="my-auto py-8 flex flex-col items-center max-w-2xl">
          <div className="relative mb-6">
            <div className="absolute inset-0 bg-amber-500/20 blur-2xl rounded-full" />
            <div className="relative w-28 h-28 sm:w-36 sm:h-36 rounded-3xl p-1 bg-gradient-to-br from-amber-300 via-amber-500 to-amber-700 shadow-[0_0_35px_rgba(212,175,55,0.3)] overflow-hidden">
              <img
                src={APP_ICON_URL}
                alt="PRO CHESS GAME BY PROTIK"
                className="w-full h-full object-cover rounded-[20px]"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>

          <h1 className="font-[family-name:var(--font-display)] text-3xl sm:text-5xl font-black tracking-wider gold-gradient-text leading-tight text-balance">
            PRO CHESS GAME
          </h1>
          <div className="text-sm sm:text-base font-bold tracking-[0.28em] text-amber-300 mt-2">
            BY PROTIK
          </div>
          <div className="h-0.5 w-32 bg-gradient-to-r from-transparent via-amber-500 to-transparent my-4" />
          <p className="text-sm sm:text-base tracking-[0.35em] font-bold text-amber-200 uppercase">
            PLAY • THINK • MASTER
          </p>
          <p className="text-slate-400 text-sm sm:text-base mt-4 max-w-lg leading-relaxed">
            Pure, unrestricted chess with Grandmaster AI, customizable two-player local arena, tactical puzzles, opening explorer, and real-time evaluation analysis.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row gap-4 w-full sm:w-auto justify-center">
            <button
              type="button"
              onClick={() => {
                SoundFX.play('move', appState.settings.sound);
                setBootStage('app');
              }}
              className="gold-btn px-10 py-4 rounded-xl text-base tracking-wider uppercase flex items-center justify-center gap-3 cursor-pointer"
            >
              <span>Enter Arena</span>
              <ArrowRight className="w-5 h-5" />
            </button>
            {appState.savedGame && (
              <button
                type="button"
                onClick={handleResumeSaved}
                className="px-8 py-4 rounded-xl border border-amber-500/50 bg-slate-900 hover:bg-slate-800 text-amber-300 font-semibold text-sm sm:text-base transition cursor-pointer"
              >
                Resume Saved Match
              </button>
            )}
          </div>
        </div>

        <div className="text-xs text-slate-500 pb-2">
          PRO CHESS GAME · BY PROTIK · PLAY • THINK • MASTER
        </div>
      </div>
    );
  }

  /* ========================================================================= */
  /* 3. MAIN APPLICATION SHELL WITH COLLAPSIBLE SIDEBAR                        */
  /* ========================================================================= */
  return (
    <div className="min-h-screen flex bg-[var(--surface-canvas)] text-[var(--text-main)]">
      {/* Collapsible Sidebar + Mobile Drawer */}
      <Sidebar
        activeSection={activeSection}
        collapsed={appState.settings.sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        language={appState.settings.language}
        profile={appState.profile}
        hasActiveMatch={hasActiveMatch}
        onNavigate={(sec) => setActiveSection(sec)}
        onChangeLanguage={(lang) => updateSettings({ language: lang })}
        onToggleCollapse={() =>
          updateSettings({ sidebarCollapsed: !appState.settings.sidebarCollapsed })
        }
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Right Main Column */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Clean 3-Zone Header Bar */}
        <header className="sticky top-0 z-20 glass-panel border-b border-amber-500/20 px-3 sm:px-6 py-3">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden p-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/25 text-amber-600 dark:text-amber-400 cursor-pointer shrink-0"
              >
                <Menu className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('dashboard')}
                className="w-9 h-9 rounded-xl p-0.5 bg-gradient-to-br from-amber-300 via-amber-500 to-amber-700 shadow-sm shrink-0 overflow-hidden cursor-pointer"
                title="PRO CHESS GAME BY PROTIK"
              >
                <img
                  src={APP_ICON_URL}
                  alt="PRO CHESS GAME BY PROTIK"
                  className="w-full h-full object-cover rounded-[10px]"
                  referrerPolicy="no-referrer"
                />
              </button>
              <span className="font-[family-name:var(--font-display)] text-sm sm:text-lg font-bold tracking-wide text-slate-900 dark:text-amber-300 truncate">
                {(I18N[appState.settings.language] || I18N.en).navLabels[activeSection] || SECTION_TITLES[activeSection]}
              </span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Quick PRO CHESS AI Button with Official AI Icon */}
              <button
                type="button"
                onClick={() => setActiveSection('pro-chess-ai')}
                title="Open PRO CHESS AI Assistant"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-900 hover:border-amber-400 border border-amber-500/35 text-xs font-bold text-amber-700 dark:text-amber-300 cursor-pointer"
              >
                <img
                  src={AI_ICON_URL}
                  alt="PRO CHESS AI"
                  className="w-5 h-5 rounded-md object-cover shrink-0"
                  referrerPolicy="no-referrer"
                />
                <span className="hidden xl:inline">AI</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveSection('rewards-wallet')}
                title="Points Wallet & Rewards"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-700 dark:text-amber-300 text-xs font-mono tabular-nums font-bold cursor-pointer"
              >
                <Coins className="w-3.5 h-3.5" />
                <span>{pointsBalance} pts</span>
              </button>

              <button
                type="button"
                onClick={() => updateSettings({ sound: !appState.settings.sound })}
                title={appState.settings.sound ? 'Mute Sound' : 'Enable Sound'}
                aria-label="Toggle Sound"
                className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 hover:border-amber-400 border border-amber-500/25 text-amber-600 dark:text-amber-400 transition cursor-pointer"
              >
                {appState.settings.sound ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
              </button>

              <button
                type="button"
                onClick={() =>
                  updateSettings({
                    uiMode: appState.settings.uiMode === 'dark' ? 'light' : 'dark',
                  })
                }
                title="Switch Light / Dark Mode"
                aria-label="Switch theme"
                className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 hover:border-amber-400 border border-amber-500/25 text-amber-600 dark:text-amber-400 transition cursor-pointer"
              >
                {appState.settings.uiMode === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => setActiveSection('profile')}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-900 hover:border-amber-400 border border-amber-500/30 transition cursor-pointer"
              >
                <span className="text-base">{appState.profile.avatar}</span>
                <span className="hidden sm:inline text-xs font-bold truncate max-w-[110px]">
                  {appState.profile.username}
                </span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-7">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeSection}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: appState.settings.animSpeed === '0s' ? 0 : 0.16 }}
            >
              {activeSection === 'dashboard' && (
                <DashboardView
                  profile={appState.profile}
                  settings={appState.settings}
                  customAds={appState.customAds}
                  pointsBalance={pointsBalance}
                  publicConfig={publicConfig}
                  hasSavedGame={Boolean(appState.savedGame)}
                  onNavigate={(sec) => setActiveSection(sec)}
                  onOpenQuickPlay={() => setQuickPlayOpen(true)}
                  onQuickAiMatch={() => startMatch({ mode: 'ai', aiLevel: 'intermediate', playerSide: 'w' })}
                  onQuickLocalMatch={() => setActiveSection('local-multiplayer')}
                  onResumeSaved={handleResumeSaved}
                  onSolveDailyPuzzle={handleSolvePuzzle}
                  onOpenAdConfig={() => setActiveSection('admin-panel')}
                  onAnalyzeHistoryItem={openAnalysisWithPgn}
                />
              )}

              {activeSection === 'play-chess' && (
                <PlayChessHubView
                  profile={appState.profile}
                  hasSavedGame={Boolean(appState.savedGame)}
                  onStartLocal={() => startMatch({ mode: 'local', playerSide: 'w' })}
                  onStartAi={(lvl, side) => startMatch({ mode: 'ai', aiLevel: lvl, playerSide: side })}
                  onOpenQuickPlay={() => setQuickPlayOpen(true)}
                  onResumeSaved={handleResumeSaved}
                  onGoToLocalCustom={() => setActiveSection('local-multiplayer')}
                  onGoToAiCustom={() => setActiveSection('play-vs-ai')}
                />
              )}

              {activeSection === 'local-multiplayer' && (
                <LocalMultiplayerSetupView
                  profile={appState.profile}
                  onStartLocalMatch={(p1Name, p1Avatar, p2Name, p2Avatar, p1Side) => {
                    const whiteName = p1Side === 'w' ? p1Name : p2Name;
                    const whiteAvatar = p1Side === 'w' ? p1Avatar : p2Avatar;
                    const blackName = p1Side === 'w' ? p2Name : p1Name;
                    const blackAvatar = p1Side === 'w' ? p2Avatar : p1Avatar;

                    updateProfile({
                      username: whiteName,
                      avatar: whiteAvatar,
                      player2Name: blackName,
                      player2Avatar: blackAvatar,
                    });
                    startMatch({ mode: 'local', playerSide: 'w' });
                  }}
                  onBack={() => setActiveSection('dashboard')}
                />
              )}

              {activeSection === 'play-vs-ai' && (
                <AiSetupView
                  onStartAi={(lvl, side) => startMatch({ mode: 'ai', aiLevel: lvl, playerSide: side })}
                  onBack={() => setActiveSection('dashboard')}
                />
              )}

              {activeSection === 'online-multiplayer' && (
                <OnlineMultiplayerView
                  onCopyText={copyText}
                  onStartLocalFallback={() => setActiveSection('local-multiplayer')}
                />
              )}

              {activeSection === 'arena' && (
                <ArenaView
                  game={gameRef.current}
                  gameConfig={gameConfig}
                  profile={appState.profile}
                  settings={appState.settings}
                  selectedSquare={selectedSquare}
                  legalTargets={legalTargets}
                  lastMove={lastMove}
                  hintMove={hintMove}
                  onSquareClick={handleArenaSquareClick}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  onFlip={() =>
                    setGameConfig((prev) => ({
                      ...prev,
                      boardOrientation: prev.boardOrientation === 'w' ? 'b' : 'w',
                    }))
                  }
                  onEditNames={() => setEditPlayersOpen(true)}
                  onHint={handleHint}
                  onOfferDraw={handleOfferDraw}
                  onRestart={() => {
                    startMatch({
                      mode: gameConfig.mode,
                      aiLevel: gameConfig.aiLevel,
                      playerSide: gameConfig.playerSide,
                    });
                    showToast('Match restarted!');
                  }}
                  onResign={handleResign}
                  onSaveGame={handleSaveMatch}
                  onCopyFen={() => copyText(gameRef.current.fen(), 'FEN copied to clipboard!')}
                  onCopyPgn={() => copyText(gameRef.current.pgn() || '1. *', 'PGN copied to clipboard!')}
                  onAnalyzeMatch={() => openAnalysisWithPgn(gameRef.current.pgn())}
                />
              )}

              {activeSection === 'puzzles' && (
                <PuzzlesView
                  profile={appState.profile}
                  settings={appState.settings}
                  onSolvePuzzle={handleSolvePuzzle}
                  onNotify={showToast}
                />
              )}

              {activeSection === 'academy' && (
                <AcademyView
                  settings={appState.settings}
                  onPracticeFen={(fen) => {
                    startMatch({ mode: 'ai', aiLevel: 'intermediate', initialFen: fen });
                    showToast('Practicing Academy position vs AI!');
                  }}
                />
              )}

              {activeSection === 'openings' && (
                <OpeningExplorerView
                  settings={appState.settings}
                  onPracticeFen={(fen) => {
                    startMatch({ mode: 'ai', aiLevel: 'intermediate', initialFen: fen });
                    showToast('Practicing opening line vs AI!');
                  }}
                />
              )}

              {activeSection === 'analysis' && (
                <AnalysisView
                  settings={appState.settings}
                  initialPgn={analysisSeedPgn}
                  onCopyText={copyText}
                  onNotify={showToast}
                />
              )}

              {activeSection === 'hints' && (
                <BestMoveHintsView
                  settings={appState.settings}
                  activeGameFen={fenState}
                  onNotify={showToast}
                />
              )}

              {activeSection === 'profile' && (
                <ProfileView
                  profile={appState.profile}
                  onUpdateProfile={updateProfile}
                  onAnalyzePgn={openAnalysisWithPgn}
                  onNotify={showToast}
                />
              )}

              {activeSection === 'leaderboard' && <LeaderboardView profile={appState.profile} />}

              {activeSection === 'history' && (
                <MatchHistoryView
                  profile={appState.profile}
                  onAnalyzePgn={openAnalysisWithPgn}
                  onCopyText={copyText}
                />
              )}

              {activeSection === 'statistics' && <PlayerStatsView profile={appState.profile} />}

              {activeSection === 'board-themes' && (
                <BoardThemesView
                  settings={appState.settings}
                  onSelectTheme={(theme) => {
                    updateSettings({ boardTheme: theme });
                    showToast('Board theme updated!');
                  }}
                />
              )}

              {activeSection === 'piece-styles' && (
                <PieceStylesView
                  settings={appState.settings}
                  onSelectStyle={(style) => {
                    updateSettings({ pieceStyle: style });
                    showToast('Piece style updated!');
                  }}
                />
              )}

              {activeSection === 'sound-settings' && (
                <SoundSettingsView
                  settings={appState.settings}
                  onUpdateSettings={(patch) => {
                    updateSettings(patch);
                    showToast('Audio preferences saved!');
                  }}
                />
              )}

              {activeSection === 'pro-chess-ai' && (
                <ProChessAiView
                  creds={userCreds}
                  language={appState.settings.language}
                  pointsBalance={pointsBalance}
                  dailyQuota={dailyQuota}
                  publicConfig={publicConfig}
                  activeBoardFen={fenState}
                  activeBoardPgn={gameRef.current.pgn()}
                  onChangeLanguage={(lang) => updateSettings({ language: lang })}
                  onBalanceChanged={setPointsBalance}
                  onRefreshWallet={() => void refreshWallet()}
                  onNotify={showToast}
                  onGoToRewards={() => setActiveSection('rewards-wallet')}
                />
              )}

              {activeSection === 'rewards-wallet' && (
                <RewardsWalletView
                  creds={userCreds}
                  pointsBalance={pointsBalance}
                  dailyQuota={dailyQuota}
                  transactions={walletTransactions}
                  publicConfig={publicConfig}
                  onBalanceChanged={setPointsBalance}
                  onRefreshWallet={() => void refreshWallet()}
                  onNotify={showToast}
                  onGoToPlay={() => setActiveSection('play-chess')}
                  onGoToAiStudio={() => setActiveSection('pro-chess-ai')}
                />
              )}

              {activeSection === 'admin-panel' && (
                <AdminPanel
                  onPublicConfigChanged={() => void refreshPublicConfig()}
                  onRefreshWallet={() => void refreshWallet()}
                  onNotify={showToast}
                />
              )}

              {activeSection === 'app-settings' && (
                <AppSettingsView
                  settings={appState.settings}
                  onUpdateSettings={(patch) => {
                    updateSettings(patch);
                    showToast('Application settings updated!');
                  }}
                  onOpenAdConfig={() => setActiveSection('admin-panel')}
                  onResetAllData={() => {
                    localStorage.removeItem(STORAGE_KEY);
                    setAppState(structuredClone(DEFAULT_STATE));
                    showToast('All local data reset to default.');
                  }}
                />
              )}

              {activeSection === 'help' && <HelpSupportView />}
              {activeSection === 'about' && <AboutView />}
              {activeSection === 'privacy' && <PrivacyPolicyView />}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Quiet Footer Branding & Ad Slot */}
        <footer className="mt-auto border-t border-amber-500/20 px-4 py-3 text-xs">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="text-slate-500 dark:text-slate-400">
              <strong className="text-amber-700 dark:text-amber-300">PRO CHESS GAME &amp; AI</strong> · BY PROTIK · PLAY • THINK • MASTER
            </div>
            <div className="flex items-center gap-3">
              {publicConfig?.ads.sponsorText && publicConfig?.ads.sponsorUrl ? (
                <a
                  href={publicConfig.ads.sponsorUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-amber-700 dark:text-amber-300 font-semibold hover:underline"
                >
                  {publicConfig.ads.sponsorText} ↗
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveSection('rewards-wallet')}
                  className="text-amber-700 dark:text-amber-300 hover:underline font-mono cursor-pointer"
                >
                  Watch Ad +50 pts ({publicConfig?.ads.environmentMode || 'TEST'})
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveSection('admin-panel')}
                className="text-amber-700 dark:text-amber-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Lock className="w-3 h-3" />
                <span>Admin Panel</span>
              </button>
            </div>
          </div>
        </footer>
      </div>

      {/* Modals */}
      <QuickPlayModal
        open={quickPlayOpen}
        profile={appState.profile}
        onClose={() => setQuickPlayOpen(false)}
        onLaunch={(opts) => {
          updateProfile({ username: opts.p1Name, player2Name: opts.p2Name });
          startMatch({ mode: opts.mode, aiLevel: opts.aiLevel, playerSide: opts.side });
        }}
      />

      <EditPlayersModal
        open={editPlayersOpen}
        profile={appState.profile}
        onClose={() => setEditPlayersOpen(false)}
        onSave={(p1Name, p1Avatar, p2Name, p2Avatar) => {
          updateProfile({
            username: p1Name,
            avatar: p1Avatar,
            player2Name: p2Name,
            player2Avatar: p2Avatar,
          });
          showToast('Player names & avatars updated!');
        }}
      />

      <PromotionModal
        open={Boolean(pendingPromotion)}
        color={gameRef.current.turn()}
        pieceStyle={appState.settings.pieceStyle}
        onSelect={(piece) => {
          if (pendingPromotion) {
            executePlayerMove({
              from: pendingPromotion.from,
              to: pendingPromotion.to,
              promotion: piece,
            });
            setPendingPromotion(null);
          }
        }}
      />

      <GameOverModal
        open={gameOverState.open}
        icon={gameOverState.icon}
        title={gameOverState.title}
        reason={gameOverState.reason}
        eloSummary={gameOverState.eloSummary}
        isCheckmate={gameOverState.isCheckmate}
        onPlayAgain={() =>
          startMatch({
            mode: gameConfig.mode,
            aiLevel: gameConfig.aiLevel,
            playerSide: gameConfig.playerSide,
          })
        }
        onAnalyze={() => {
          setGameOverState((prev) => ({ ...prev, open: false }));
          openAnalysisWithPgn(gameRef.current.pgn());
        }}
        onClose={() => setGameOverState((prev) => ({ ...prev, open: false }))}
      />

      {/* Non-blocking Toast */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-14 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-slate-900 border border-amber-400 text-amber-300 text-xs font-bold shadow-lg"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}

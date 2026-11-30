import React, { useState } from 'react';
import { Chess, type Square } from 'chess.js';
import {
  Crown,
  Bot,
  Users,
  BookOpen,
  BarChart3,
  Palette,
  ArrowRight,
  Lock,
  Sparkles,
  Coins,
} from 'lucide-react';
import { I18N, PUZZLES_DB } from '../data/chessContent';
import type { AppSettings, CustomAdConfig, NavSectionId, PlayerProfile, PublicConfigPayload } from '../types/chess';
import { ChessBoard } from './ChessBoard';
import { AI_ICON_URL, APP_ICON_URL } from './Sidebar';

const HERO_BACKDROP_URL = '/src/assets/images/royal_arena_backdrop_1796013528177.jpg';

interface DashboardViewProps {
  profile: PlayerProfile;
  settings: AppSettings;
  customAds: CustomAdConfig;
  pointsBalance: number;
  publicConfig: PublicConfigPayload | null;
  hasSavedGame: boolean;
  onNavigate: (section: NavSectionId) => void;
  onOpenQuickPlay: () => void;
  onQuickAiMatch: () => void;
  onQuickLocalMatch: () => void;
  onResumeSaved: () => void;
  onSolveDailyPuzzle: (points: number, puzzleId: number) => void;
  onOpenAdConfig: () => void;
  onAnalyzeHistoryItem: (pgn: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  settings,
  customAds,
  pointsBalance,
  publicConfig,
  hasSavedGame,
  onNavigate,
  onOpenQuickPlay,
  onQuickAiMatch,
  onQuickLocalMatch,
  onResumeSaved,
  onSolveDailyPuzzle,
  onOpenAdConfig,
  onAnalyzeHistoryItem,
}) => {
  const t = I18N[settings.language] || I18N.en;
  const totalGames = profile.wins + profile.losses + profile.draws;
  const winRate = totalGames > 0 ? Math.round((profile.wins / totalGames) * 100) : 0;

  // Daily Puzzle based on date index
  const dayIndex = new Date().getDate() % PUZZLES_DB.length;
  const dailyPuzzle = PUZZLES_DB[dayIndex];
  const [dailyFen, setDailyFen] = useState(dailyPuzzle.fen);
  const [dailySelected, setDailySelected] = useState<string | null>(null);
  const [dailyStatus, setDailyStatus] = useState<'idle' | 'solved' | 'wrong'>('idle');

  const handleDailySquareClick = (sq: Square) => {
    if (dailyStatus === 'solved') return;
    const temp = new Chess(dailyFen);
    if (dailySelected) {
      try {
        const mv = temp.move({ from: dailySelected, to: sq, promotion: 'q' });
        if (mv) {
          const uci = mv.from + mv.to;
          setDailyFen(temp.fen());
          setDailySelected(null);
          if (dailyPuzzle.solution.includes(uci) || temp.isCheckmate()) {
            setDailyStatus('solved');
            onSolveDailyPuzzle(dailyPuzzle.points, dailyPuzzle.id);
          } else {
            setDailyStatus('wrong');
            setTimeout(() => {
              setDailyFen(dailyPuzzle.fen);
              setDailyStatus('idle');
            }, 650);
          }
          return;
        }
      } catch {
        // Not a legal move; fall through to piece selection
      }
    }
    const pc = temp.get(sq);
    setDailySelected(pc && pc.color === temp.turn() ? sq : null);
  };

  const dailyLegalMoves = dailySelected
    ? new Chess(dailyFen).moves({ square: dailySelected as Square, verbose: true })
    : [];

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-amber-500/30 bg-[#070d1d] text-white shadow-xl">
        <img
          src={HERO_BACKDROP_URL}
          alt="Luxury royal navy and gold tournament chessboard"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#050914] via-[#070d1d]/85 to-[#050914]/70"
        />

        <div className="relative z-10 p-6 sm:p-8 lg:p-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl p-0.5 bg-gradient-to-br from-amber-300 via-amber-500 to-amber-700 shadow-[0_0_24px_rgba(212,175,55,0.35)] shrink-0 overflow-hidden">
                <img
                  src={APP_ICON_URL}
                  alt="PRO CHESS GAME BY PROTIK"
                  className="w-full h-full object-cover rounded-[14px]"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div>
                <div className="text-xs font-medium tracking-wide text-amber-300">
                  {t.welcome} · {t.untimedNotice}
                </div>
                <h1 className="font-[family-name:var(--font-display)] text-2xl sm:text-4xl font-black gold-gradient-text text-balance leading-tight mt-0.5">
                  {t.dashboardTitle}
                </h1>
              </div>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed max-w-xl">
              <span className="font-bold text-amber-300">{profile.username}</span> — {t.welcomeDesc}
            </p>

            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onOpenQuickPlay}
                className="gold-btn px-5 py-3 rounded-xl text-sm uppercase tracking-wider flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Crown className="w-4 h-4" />
                <span>{t.playChess}</span>
              </button>
              <button
                type="button"
                onClick={onQuickAiMatch}
                className="px-5 py-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-amber-400/40 text-amber-200 text-sm font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap"
              >
                <Bot className="w-4 h-4" />
                <span>{t.playVsAi}</span>
              </button>
              <button
                type="button"
                onClick={onQuickLocalMatch}
                className="px-5 py-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-600 text-slate-100 text-sm font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap"
              >
                <Users className="w-4 h-4 text-amber-400" />
                <span>{t.localMultiplayer}</span>
              </button>
              {hasSavedGame && (
                <button
                  type="button"
                  onClick={onResumeSaved}
                  className="px-5 py-3 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-400/50 text-emerald-200 text-sm font-semibold transition cursor-pointer whitespace-nowrap"
                >
                  {t.resumeSaved}
                </button>
              )}
            </div>
          </div>

          {/* Player Profile & Win Statistics Summary */}
          <div className="w-full lg:w-[340px] rounded-2xl bg-[#091124]/90 backdrop-blur-md border border-amber-400/30 p-4 space-y-3 shrink-0">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-300 to-amber-600 text-slate-950 flex items-center justify-center text-2xl shrink-0">
                  {profile.avatar}
                </div>
                <div className="min-w-0">
                  <div className="text-xs text-slate-400">{t.playerProfile}</div>
                  <div className="font-bold text-sm text-white truncate">{profile.username}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className="text-xs text-amber-300 hover:underline cursor-pointer shrink-0"
              >
                {t.editProfile}
              </button>
            </div>
            <div className="grid grid-cols-4 gap-2 pt-2 border-t border-amber-500/15 text-center">
              <div>
                <div className="text-[11px] text-slate-400">{t.totalGames}</div>
                <div className="font-mono tabular-nums text-lg font-bold text-white">{totalGames}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">{t.wins}</div>
                <div className="font-mono tabular-nums text-lg font-bold text-emerald-400">{profile.wins}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">{t.winRate}</div>
                <div className="font-mono tabular-nums text-lg font-bold text-amber-300">{winRate}%</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">{t.points}</div>
                <div className="font-mono tabular-nums text-lg font-bold text-sky-400">{pointsBalance}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Dashboard Split: Puzzle of the Day + Recent Matches & Quick Access */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Chess Puzzle of the Day */}
        <div className="lg:col-span-5 glass-panel rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-amber-500/20 pb-3">
            <div>
              <div className="text-xs text-amber-700 dark:text-amber-400 font-semibold">
                {t.puzzleOfTheDay} · {dailyPuzzle.theme}
              </div>
              <h2 className="font-[family-name:var(--font-display)] text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                {dailyPuzzle.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('puzzles')}
              className="text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>{t.allPuzzles}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <ChessBoard
            fen={dailyFen}
            boardTheme={settings.boardTheme}
            pieceStyle={settings.pieceStyle}
            selectedSquare={dailySelected}
            legalTargets={dailyLegalMoves}
            showCoordinates={settings.showCoordinates}
            onSquareClick={handleDailySquareClick}
            maxWidthClass="max-w-[340px]"
          />

          <div className="flex items-center justify-between text-xs pt-1">
            <span className="text-slate-600 dark:text-slate-300">{dailyPuzzle.desc}</span>
            {dailyStatus === 'solved' && (
              <span className="font-bold text-emerald-600 dark:text-emerald-400 shrink-0 ml-2">
                Solved (+{dailyPuzzle.points})
              </span>
            )}
            {dailyStatus === 'wrong' && (
              <span className="font-bold text-rose-500 shrink-0 ml-2">Try again</span>
            )}
          </div>
        </div>

        {/* Right Column: Quick Access Grid + Recent Matches */}
        <div className="lg:col-span-7 space-y-6">
          {/* Quick Access Cards */}
          <div className="space-y-3">
            <h2 className="font-[family-name:var(--font-display)] text-lg font-bold text-slate-900 dark:text-amber-300">
              {t.quickAccess}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  id: 'pro-chess-ai' as NavSectionId,
                  title: 'PRO CHESS AI Studio',
                  desc: 'Chat with your Grandmaster AI coach and generate custom chess artwork.',
                  icon: Sparkles,
                },
                {
                  id: 'rewards-wallet' as NavSectionId,
                  title: 'Rewards & Points Wallet',
                  desc: 'Earn +50 pts per completed match or verified video ad and track ledger.',
                  icon: Coins,
                },
                {
                  id: 'local-multiplayer' as NavSectionId,
                  title: 'Two-Player Customization',
                  desc: 'Set Player 1 & Player 2 names, avatars, and White/Black sides.',
                  icon: Users,
                },
                {
                  id: 'openings' as NavSectionId,
                  title: 'Opening Explorer',
                  desc: 'Study Ruy Lopez, Sicilian, Queen’s Gambit, and London setups.',
                  icon: BookOpen,
                },
                {
                  id: 'analysis' as NavSectionId,
                  title: 'Game Analysis & Eval Bar',
                  desc: 'Review moves, detect blunders, and inspect FEN/PGN lines.',
                  icon: BarChart3,
                },
                {
                  id: 'board-themes' as NavSectionId,
                  title: 'Board Themes & Pieces',
                  desc: 'Switch between Wooden, Marble, Royal Blue, and 3D Gold pieces.',
                  icon: Palette,
                },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => onNavigate(card.id)}
                    className="glass-panel hover:border-amber-400 p-4 rounded-2xl text-left transition-all duration-150 hover:-translate-y-0.5 cursor-pointer group flex items-start gap-3.5"
                  >
                    {card.id === 'pro-chess-ai' ? (
                      <img
                        src={AI_ICON_URL}
                        alt="PRO CHESS AI"
                        className="w-11 h-11 rounded-xl object-cover shrink-0 border border-amber-400/50 group-hover:scale-105 transition shadow-sm"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0 group-hover:scale-105 transition">
                        <Icon className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900 dark:text-amber-200">{card.title}</div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">{card.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Recent Matches */}
          <div className="glass-panel rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-amber-500/20 pb-2.5">
              <h2 className="font-[family-name:var(--font-display)] text-base font-bold text-slate-900 dark:text-amber-300">
                {t.recentMatches}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
              >
                {t.viewAll}
              </button>
            </div>

            {profile.history.length === 0 ? (
              <div className="text-xs text-slate-500 dark:text-slate-400 py-5 text-center">
                No completed matches yet. Start a match to record your game history.
              </div>
            ) : (
              <div className="space-y-2">
                {profile.history.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border border-amber-500/15 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-slate-100 truncate">
                        <span
                          className={
                            item.outcome === 'win'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : item.outcome === 'loss'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-sky-600 dark:text-sky-400'
                          }
                        >
                          {item.result}
                        </span>{' '}
                        · vs {item.opponent}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {item.reason} · {item.date}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAnalyzeHistoryItem(item.pgn)}
                      className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-800 dark:text-amber-300 font-semibold shrink-0 cursor-pointer"
                    >
                      Analyze
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Native Ad Slot Card */}
          <div className="glass-panel border-dashed border-amber-500/40 p-4 rounded-2xl flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-[11px] font-mono text-amber-700 dark:text-amber-400">
                Native Ad Slot · {publicConfig?.ads.environmentMode || customAds.envMode}
              </div>
              {publicConfig?.ads.sponsorText && publicConfig?.ads.sponsorUrl ? (
                <a
                  href={publicConfig.ads.sponsorUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-sm font-bold text-amber-700 dark:text-amber-300 hover:underline truncate mt-0.5"
                >
                  {publicConfig.ads.sponsorText} ↗
                </a>
              ) : (
                <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 font-mono truncate">
                  {publicConfig?.ads.activeNativeUnitId || 'Native Unit Configured on Server'}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={onOpenAdConfig}
              className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-amber-500/30 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 text-amber-500" />
              <span>Admin</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

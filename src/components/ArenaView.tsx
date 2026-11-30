import React from 'react';
import { Chess, type Move, type Square } from 'chess.js';
import {
  Undo2,
  Redo2,
  RefreshCw,
  Users,
  Lightbulb,
  Handshake,
  RotateCcw,
  Flag,
  Save,
  Copy,
  BarChart3,
  Pencil,
} from 'lucide-react';
import type { AppSettings, GameConfig, PlayerProfile } from '../types/chess';
import { ChessBoard } from './ChessBoard';
import { APP_ICON_URL } from './Sidebar';

interface ArenaViewProps {
  game: Chess;
  gameConfig: GameConfig;
  profile: PlayerProfile;
  settings: AppSettings;
  selectedSquare: string | null;
  legalTargets: Move[];
  lastMove: { from: string; to: string } | null;
  hintMove: { from: string; to: string } | null;
  onSquareClick: (sq: Square) => void;
  onUndo: () => void;
  onRedo: () => void;
  onFlip: () => void;
  onEditNames: () => void;
  onHint: () => void;
  onOfferDraw: () => void;
  onRestart: () => void;
  onResign: () => void;
  onSaveGame: () => void;
  onCopyFen: () => void;
  onCopyPgn: () => void;
  onAnalyzeMatch: () => void;
}

export const ArenaView: React.FC<ArenaViewProps> = ({
  game,
  gameConfig,
  profile,
  settings,
  selectedSquare,
  legalTargets,
  lastMove,
  hintMove,
  onSquareClick,
  onUndo,
  onRedo,
  onFlip,
  onEditNames,
  onHint,
  onOfferDraw,
  onRestart,
  onResign,
  onSaveGame,
  onCopyFen,
  onCopyPgn,
  onAnalyzeMatch,
}) => {
  const capLevel = gameConfig.aiLevel.charAt(0).toUpperCase() + gameConfig.aiLevel.slice(1);
  const p1User = profile.username || 'Player 1';
  const p1Avatar = profile.avatar || '👑';
  const p2User = profile.player2Name || 'Player 2';
  const p2Avatar = profile.player2Avatar || '⚔️';

  let whiteName = p1User;
  let whiteAvatar = p1Avatar;
  let whiteRole = `Player 1 · ELO ${profile.elo}`;
  let blackName = p2User;
  let blackAvatar = p2Avatar;
  let blackRole = 'Player 2 · Local';

  if (gameConfig.mode === 'ai') {
    const aiTitle = `Protik AI (${capLevel})`;
    if (gameConfig.playerSide === 'w') {
      blackName = aiTitle;
      blackAvatar = '🤖';
      blackRole = 'Computer Engine';
    } else {
      whiteName = aiTitle;
      whiteAvatar = '🤖';
      whiteRole = 'Computer Engine';
      blackName = p1User;
      blackAvatar = p1Avatar;
      blackRole = `Player 1 · ELO ${profile.elo}`;
    }
  }

  const turn = game.turn();
  const history = game.history();

  // Compute captured pieces cleanly
  const initialCounts: Record<string, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  const current: Record<'w' | 'b', Record<string, number>> = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0 },
  };
  game.board().forEach((row) =>
    row.forEach((pc) => {
      if (pc && pc.type !== 'k') {
        current[pc.color][pc.type]++;
      }
    })
  );

  const symbols = {
    w: { p: '♙', n: '♘', b: '♗', r: '♖', q: '♕' },
    b: { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛' },
  };

  let capturedByWhite = '';
  let capturedByBlack = '';
  (['q', 'r', 'b', 'n', 'p'] as const).forEach((t) => {
    capturedByWhite += symbols.b[t].repeat(Math.max(0, initialCounts[t] - current.b[t]));
    capturedByBlack += symbols.w[t].repeat(Math.max(0, initialCounts[t] - current.w[t]));
  });

  let statusText = `${turn === 'w' ? 'White' : 'Black'} to move · Untimed Play`;
  if (game.isCheckmate()) {
    statusText = `Checkmate — ${turn === 'w' ? 'Black' : 'White'} wins`;
  } else if (game.isDraw()) {
    statusText = 'Draw Game';
  } else if (game.isCheck()) {
    statusText = `Check — ${turn === 'w' ? 'White' : 'Black'} to move`;
  } else if (gameConfig.isAiThinking) {
    statusText = 'Engine calculating best response...';
  }

  return (
    <div className="space-y-4">
      {/* Arena Header Banner (No Timers / No Clocks) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-amber-500/20">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl p-0.5 bg-gradient-to-br from-amber-300 via-amber-500 to-amber-700 shadow-sm overflow-hidden shrink-0">
            <img src={APP_ICON_URL} alt="PRO CHESS GAME" className="w-full h-full object-cover rounded-[10px]" referrerPolicy="no-referrer" />
          </div>
          <div>
            <h1 className="font-[family-name:var(--font-display)] text-lg sm:text-xl font-black gold-gradient-text leading-tight">
              PRO CHESS GAME BY PROTIK
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {gameConfig.mode === 'local' ? 'Local Two-Player Arena' : `Computer Match (${capLevel})`} · Untimed Free Play
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onEditNames}
          className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 hover:border-amber-400 border border-amber-500/30 text-xs font-semibold flex items-center gap-2 cursor-pointer transition"
        >
          <Users className="w-4 h-4 text-amber-500" />
          <span>Customize Players</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left/Center: Dual Player Cards + Chessboard + Action Bar */}
        <div className="lg:col-span-7 flex flex-col items-center space-y-3">
          {/* Dual Player Profile Cards Above Chessboard */}
          <div className="w-full max-w-[540px] grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* White Player Card */}
            <div
              className={`glass-panel rounded-2xl p-3.5 transition-all duration-200 ${
                turn === 'w'
                  ? 'border-2 border-amber-400 shadow-[0_0_20px_rgba(212,175,55,0.2)]'
                  : 'border border-amber-500/20 opacity-90'
              }`}
            >
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onEditNames}
                  title="Edit Player Name & Avatar"
                  className="w-11 h-11 rounded-xl bg-gradient-to-br from-slate-100 to-slate-300 text-slate-950 border-2 border-amber-400 flex items-center justify-center text-xl shrink-0 cursor-pointer hover:scale-105 transition"
                >
                  {whiteAvatar}
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="font-bold text-slate-800 dark:text-amber-300">WHITE</span>
                    <span className={turn === 'w' ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-slate-400'}>
                      {turn === 'w' ? 'Active Turn' : 'Waiting'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="font-bold text-sm truncate text-slate-900 dark:text-white">{whiteName}</span>
                    <button type="button" onClick={onEditNames} aria-label="Edit player names" className="text-slate-400 hover:text-amber-500 cursor-pointer">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{whiteRole}</div>
                </div>
              </div>
              <div className="mt-2 pt-1.5 border-t border-amber-500/15 min-h-[20px] text-xs text-slate-700 dark:text-slate-300 tracking-wider">
                {capturedByWhite || <span className="text-[11px] text-slate-400">No captures</span>}
              </div>
            </div>

            {/* Black Player Card */}
            <div
              className={`glass-panel rounded-2xl p-3.5 transition-all duration-200 ${
                turn === 'b'
                  ? 'border-2 border-amber-400 shadow-[0_0_20px_rgba(212,175,55,0.2)]'
                  : 'border border-amber-500/20 opacity-90'
              }`}
            >
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onEditNames}
                  title="Edit Player Name & Avatar"
                  className="w-11 h-11 rounded-xl bg-gradient-to-br from-slate-800 to-slate-950 text-amber-300 border-2 border-amber-500/60 flex items-center justify-center text-xl shrink-0 cursor-pointer hover:scale-105 transition"
                >
                  {blackAvatar}
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="font-bold text-slate-800 dark:text-amber-300">BLACK</span>
                    <span className={turn === 'b' ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-slate-400'}>
                      {turn === 'b' ? (gameConfig.isAiThinking ? 'Thinking...' : 'Active Turn') : 'Waiting'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="font-bold text-sm truncate text-slate-900 dark:text-white">{blackName}</span>
                    <button type="button" onClick={onEditNames} aria-label="Edit player names" className="text-slate-400 hover:text-amber-500 cursor-pointer">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{blackRole}</div>
                </div>
              </div>
              <div className="mt-2 pt-1.5 border-t border-amber-500/15 min-h-[20px] text-xs text-slate-700 dark:text-slate-300 tracking-wider">
                {capturedByBlack || <span className="text-[11px] text-slate-400">No captures</span>}
              </div>
            </div>
          </div>

          {/* Interactive 8x8 Chessboard */}
          <ChessBoard
            fen={game.fen()}
            orientation={gameConfig.boardOrientation}
            boardTheme={settings.boardTheme}
            pieceStyle={settings.pieceStyle}
            selectedSquare={selectedSquare}
            legalTargets={legalTargets}
            lastMove={lastMove}
            hintMove={hintMove}
            showCoordinates={settings.showCoordinates}
            onSquareClick={onSquareClick}
          />

          {/* Controls Toolbar */}
          <div className="w-full max-w-[540px] grid grid-cols-4 sm:grid-cols-8 gap-2 pt-1">
            {[
              { label: 'Undo', icon: Undo2, onClick: onUndo },
              { label: 'Redo', icon: Redo2, onClick: onRedo },
              { label: 'Flip', icon: RefreshCw, onClick: onFlip },
              { label: 'Names', icon: Users, onClick: onEditNames },
              { label: 'Hint', icon: Lightbulb, onClick: onHint, accent: true },
              { label: 'Draw', icon: Handshake, onClick: onOfferDraw },
              { label: 'Restart', icon: RotateCcw, onClick: onRestart },
              { label: 'Resign', icon: Flag, onClick: onResign, danger: true },
            ].map((btn) => {
              const Icon = btn.icon;
              return (
                <button
                  key={btn.label}
                  type="button"
                  onClick={btn.onClick}
                  className={`glass-panel hover:border-amber-400 py-2.5 px-1.5 rounded-xl text-[11px] font-semibold flex flex-col items-center justify-center gap-1 cursor-pointer transition hover:-translate-y-0.5 ${
                    btn.danger
                      ? 'text-rose-600 dark:text-rose-400 hover:border-rose-500'
                      : btn.accent
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{btn.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Panel: Move History, FEN/PGN & Match Actions */}
        <div className="lg:col-span-5 space-y-4">
          <div className="glass-panel rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-amber-500/20 pb-3">
              <div>
                <h2 className="font-bold text-sm text-amber-700 dark:text-amber-300">
                  Match Notation & Controls
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Algebraic PGN Log · Untimed Session
                </p>
              </div>
              <button
                type="button"
                onClick={onSaveGame}
                className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-800 dark:text-amber-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>
            </div>

            <div className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900/90 border border-amber-500/20 text-xs font-semibold text-center text-amber-800 dark:text-amber-300">
              {statusText}
            </div>

            <div className="bg-slate-50 dark:bg-slate-950/85 rounded-xl border border-amber-500/15 h-64 overflow-y-auto p-2.5 font-mono text-xs tabular-nums">
              {history.length === 0 ? (
                <div className="text-slate-500 text-center py-12">No moves played yet. Select a piece to begin.</div>
              ) : (
                <div className="space-y-1">
                  {Array.from({ length: Math.ceil(history.length / 2) }).map((_, rowIdx) => {
                    const wMove = history[rowIdx * 2] || '';
                    const bMove = history[rowIdx * 2 + 1] || '';
                    return (
                      <div
                        key={rowIdx}
                        className="grid grid-cols-12 px-2 py-1 rounded hover:bg-amber-500/10"
                      >
                        <span className="col-span-2 text-slate-400">{rowIdx + 1}.</span>
                        <span className="col-span-5 font-semibold text-amber-800 dark:text-amber-300">{wMove}</span>
                        <span className="col-span-5 text-slate-700 dark:text-slate-200">{bMove}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={onCopyFen}
                className="py-2.5 px-2 rounded-xl bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-amber-500/20 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy FEN</span>
              </button>
              <button
                type="button"
                onClick={onCopyPgn}
                className="py-2.5 px-2 rounded-xl bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-amber-500/20 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy PGN</span>
              </button>
              <button
                type="button"
                onClick={onAnalyzeMatch}
                className="py-2.5 px-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-800 dark:text-amber-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Analyze</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

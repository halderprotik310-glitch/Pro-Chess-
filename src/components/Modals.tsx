import React, { useState } from 'react';
import type { Color, PieceSymbol } from 'chess.js';
import { X, Trophy, RotateCcw, BarChart3 } from 'lucide-react';
import { AVATAR_OPTIONS } from '../data/chessContent';
import type { AiDifficulty, PieceStyleId, PlayerProfile, SideChoice } from '../types/chess';
import { ChessPieceSvg } from './ChessPieces';

interface QuickPlayModalProps {
  open: boolean;
  profile: PlayerProfile;
  onClose: () => void;
  onLaunch: (opts: {
    mode: 'ai' | 'local';
    aiLevel: AiDifficulty;
    side: SideChoice;
    p1Name: string;
    p2Name: string;
  }) => void;
}

export const QuickPlayModal: React.FC<QuickPlayModalProps> = ({
  open,
  profile,
  onClose,
  onLaunch,
}) => {
  const [modeVal, setModeVal] = useState<string>('ai-intermediate');
  const [sideVal, setSideVal] = useState<SideChoice>('w');
  const [p1Name, setP1Name] = useState<string>(profile.username || 'Player 1');
  const [p2Name, setP2Name] = useState<string>(profile.player2Name || 'Player 2');

  if (!open) return null;

  const isLocal = modeVal === 'local';

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="glass-panel rounded-2xl max-w-md w-full p-6 space-y-4 text-slate-900 dark:text-slate-100 animate-victory">
        <div className="flex justify-between items-center border-b border-amber-500/20 pb-3">
          <h3 className="font-[family-name:var(--font-display)] text-xl font-bold gold-gradient-text">
            Quick Match Setup
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Quick Match modal"
            className="p-1.5 rounded-lg text-slate-500 hover:text-amber-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-amber-700 dark:text-amber-400 mb-1">
              Opponent Mode
            </label>
            <select
              value={modeVal}
              onChange={(e) => setModeVal(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-600/30 text-sm"
            >
              <option value="ai-beginner">Computer — Beginner (~800 ELO)</option>
              <option value="ai-intermediate">Computer — Intermediate (~1250 ELO)</option>
              <option value="ai-advanced">Computer — Advanced (~1750 ELO)</option>
              <option value="ai-expert">Computer — Expert (~2200 ELO)</option>
              <option value="local">Local 2-Player (Pass & Play)</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-amber-700 dark:text-amber-400 mb-1">
                Player 1 Name
              </label>
              <input
                type="text"
                maxLength={20}
                value={p1Name}
                onChange={(e) => setP1Name(e.target.value)}
                placeholder="Player 1"
                className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-600/30 text-sm"
              />
            </div>
            <div className={isLocal ? '' : 'opacity-50'}>
              <label className="block text-xs font-semibold text-amber-700 dark:text-amber-400 mb-1">
                Player 2 Name
              </label>
              <input
                type="text"
                maxLength={20}
                value={p2Name}
                onChange={(e) => setP2Name(e.target.value)}
                placeholder="Player 2"
                className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-600/30 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-amber-700 dark:text-amber-400 mb-1">
              Player 1 Color
            </label>
            <select
              value={sideVal}
              onChange={(e) => setSideVal(e.target.value as SideChoice)}
              className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-600/30 text-sm"
            >
              <option value="w">White</option>
              <option value="b">Black</option>
              <option value="random">Random Side</option>
            </select>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900/90 border border-amber-500/20 text-xs text-amber-800 dark:text-amber-300 text-center">
            Untimed Free Play · Play at your own pace with no clocks or time limits
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            onLaunch({
              mode: isLocal ? 'local' : 'ai',
              aiLevel: (isLocal ? 'intermediate' : modeVal.replace('ai-', '')) as AiDifficulty,
              side: sideVal,
              p1Name: p1Name.trim() || 'Player 1',
              p2Name: p2Name.trim() || 'Player 2',
            })
          }
          className="w-full gold-btn py-3 rounded-xl text-sm uppercase tracking-wider cursor-pointer"
        >
          Launch Match
        </button>
      </div>
    </div>
  );
};

interface EditPlayersModalProps {
  open: boolean;
  profile: PlayerProfile;
  onClose: () => void;
  onSave: (p1Name: string, p1Avatar: string, p2Name: string, p2Avatar: string) => void;
}

export const EditPlayersModal: React.FC<EditPlayersModalProps> = ({
  open,
  profile,
  onClose,
  onSave,
}) => {
  const [p1Name, setP1Name] = useState(profile.username);
  const [p1Avatar, setP1Avatar] = useState(profile.avatar);
  const [p2Name, setP2Name] = useState(profile.player2Name);
  const [p2Avatar, setP2Avatar] = useState(profile.player2Avatar);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="glass-panel rounded-2xl max-w-md w-full p-6 space-y-4 text-slate-900 dark:text-slate-100 animate-victory">
        <div className="flex justify-between items-center border-b border-amber-500/20 pb-3">
          <h3 className="font-[family-name:var(--font-display)] text-lg font-bold gold-gradient-text">
            Customize Players
          </h3>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 text-slate-500 hover:text-amber-500 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border border-amber-500/25 space-y-2">
            <label className="block text-xs font-bold text-amber-700 dark:text-amber-400">
              Player 1 Name & Avatar
            </label>
            <input
              type="text"
              maxLength={20}
              value={p1Name}
              onChange={(e) => setP1Name(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-amber-500/30 text-sm font-bold"
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {AVATAR_OPTIONS.slice(0, 6).map((emoji) => (
                <button
                  key={`p1-${emoji}`}
                  type="button"
                  onClick={() => setP1Avatar(emoji)}
                  className={`p-1.5 rounded-lg text-base cursor-pointer transition ${
                    p1Avatar === emoji
                      ? 'bg-amber-500/30 ring-2 ring-amber-400'
                      : 'bg-white dark:bg-slate-800 hover:bg-amber-500/15'
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border border-amber-500/25 space-y-2">
            <label className="block text-xs font-bold text-amber-700 dark:text-amber-400">
              Player 2 Name & Avatar (Local Mode)
            </label>
            <input
              type="text"
              maxLength={20}
              value={p2Name}
              onChange={(e) => setP2Name(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-amber-500/30 text-sm font-bold"
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {AVATAR_OPTIONS.slice(3, 9).map((emoji) => (
                <button
                  key={`p2-${emoji}`}
                  type="button"
                  onClick={() => setP2Avatar(emoji)}
                  className={`p-1.5 rounded-lg text-base cursor-pointer transition ${
                    p2Avatar === emoji
                      ? 'bg-amber-500/30 ring-2 ring-amber-400'
                      : 'bg-white dark:bg-slate-800 hover:bg-amber-500/15'
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onSave(p1Name.trim() || 'Player 1', p1Avatar, p2Name.trim() || 'Player 2', p2Avatar);
            onClose();
          }}
          className="w-full gold-btn py-3 rounded-xl text-xs uppercase tracking-wider cursor-pointer"
        >
          Apply Player Names
        </button>
      </div>
    </div>
  );
};

interface PromotionModalProps {
  open: boolean;
  color: Color;
  pieceStyle: PieceStyleId;
  onSelect: (piece: Exclude<PieceSymbol, 'p' | 'k'>) => void;
}

export const PromotionModal: React.FC<PromotionModalProps> = ({
  open,
  color,
  pieceStyle,
  onSelect,
}) => {
  if (!open) return null;

  const choices: Array<{ type: Exclude<PieceSymbol, 'p' | 'k'>; label: string }> = [
    { type: 'q', label: 'Queen' },
    { type: 'r', label: 'Rook' },
    { type: 'b', label: 'Bishop' },
    { type: 'n', label: 'Knight' },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="glass-panel rounded-2xl max-w-sm w-full p-6 space-y-4 text-center text-slate-900 dark:text-slate-100 animate-victory">
        <h3 className="font-[family-name:var(--font-display)] text-lg font-bold gold-gradient-text">
          Promote Pawn
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Choose the piece to promote your pawn to.
        </p>
        <div className="grid grid-cols-4 gap-3">
          {choices.map((c) => (
            <button
              key={c.type}
              type="button"
              onClick={() => onSelect(c.type)}
              className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 hover:bg-amber-500/20 border border-amber-500/40 flex flex-col items-center gap-1 cursor-pointer transition hover:scale-105"
            >
              <div className="w-12 h-12 flex items-center justify-center">
                <ChessPieceSvg color={color} type={c.type} styleId={pieceStyle} className="w-full h-full" />
              </div>
              <span className="text-[11px] font-semibold">{c.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

interface GameOverModalProps {
  open: boolean;
  icon: string;
  title: string;
  reason: string;
  eloSummary: string;
  isCheckmate: boolean;
  onPlayAgain: () => void;
  onAnalyze: () => void;
  onClose: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  open,
  icon,
  title,
  reason,
  eloSummary,
  isCheckmate,
  onPlayAgain,
  onAnalyze,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="glass-panel rounded-2xl max-w-md w-full p-7 text-center space-y-4 border-2 border-amber-400/60 shadow-[0_0_50px_rgba(212,175,55,0.28)] text-slate-900 dark:text-slate-100 animate-victory">
        <div className="mx-auto w-20 h-20 rounded-2xl bg-gradient-to-br from-amber-300/25 via-amber-500/20 to-amber-700/25 border border-amber-400/50 flex items-center justify-center text-4xl shadow-lg animate-crown">
          {icon}
        </div>
        {isCheckmate && (
          <div className="text-xs font-mono uppercase tracking-[0.25em] text-amber-600 dark:text-amber-400 font-bold">
            Checkmate Sequence Complete
          </div>
        )}
        <h3 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-black gold-gradient-text">
          {title}
        </h3>
        <p className="text-sm text-slate-600 dark:text-slate-300">{reason}</p>
        <div className="py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-slate-900/90 border border-amber-500/25 text-xs font-mono tabular-nums text-amber-700 dark:text-amber-300 font-semibold">
          {eloSummary}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
          <button
            type="button"
            onClick={onPlayAgain}
            className="gold-btn py-3 rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Play Again</span>
          </button>
          <button
            type="button"
            onClick={onAnalyze}
            className="py-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-amber-500/35 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
          >
            <BarChart3 className="w-4 h-4 text-amber-500" />
            <span>Analyze Match</span>
          </button>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-xs text-slate-500 hover:text-amber-500 underline cursor-pointer flex items-center gap-1 mx-auto pt-1"
        >
          <Trophy className="w-3.5 h-3.5" />
          <span>Inspect Final Board</span>
        </button>
      </div>
    </div>
  );
};


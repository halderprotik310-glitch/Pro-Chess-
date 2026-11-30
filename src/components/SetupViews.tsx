import React, { useState } from 'react';
import { Bot, Users, Crown, Globe, ArrowLeftRight, Copy, Link2 } from 'lucide-react';
import { AVATAR_OPTIONS } from '../data/chessContent';
import type { AiDifficulty, PlayerColor, PlayerProfile, SideChoice } from '../types/chess';

interface PlayChessHubViewProps {
  profile: PlayerProfile;
  hasSavedGame: boolean;
  onStartLocal: () => void;
  onStartAi: (level: AiDifficulty, side: SideChoice) => void;
  onOpenQuickPlay: () => void;
  onResumeSaved: () => void;
  onGoToLocalCustom: () => void;
  onGoToAiCustom: () => void;
}

export const PlayChessHubView: React.FC<PlayChessHubViewProps> = ({
  profile,
  hasSavedGame,
  onStartLocal,
  onStartAi,
  onOpenQuickPlay,
  onResumeSaved,
  onGoToLocalCustom,
  onGoToAiCustom,
}) => {
  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="glass-panel rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-black gold-gradient-text">
            Play Chess
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Choose your preferred untimed game mode. No chess clocks, countdowns, or time limits.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onOpenQuickPlay}
            className="gold-btn px-5 py-2.5 rounded-xl text-xs uppercase tracking-wider cursor-pointer"
          >
            Quick Match Setup
          </button>
          {hasSavedGame && (
            <button
              type="button"
              onClick={onResumeSaved}
              className="px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold cursor-pointer"
            >
              Resume Saved Game
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Play vs Computer Card */}
        <div className="glass-panel rounded-2xl p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
              <Bot className="w-6 h-6 text-amber-500" />
            </div>
            <h2 className="font-[family-name:var(--font-display)] text-xl font-bold text-slate-900 dark:text-amber-300">
              Play vs Computer AI
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Challenge our Alpha-Beta & Piece-Square Table chess engine across four calibrated skill tiers from Beginner to Expert.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => onStartAi('intermediate', 'w')}
              className="gold-btn px-5 py-2.5 rounded-xl text-xs uppercase tracking-wider cursor-pointer"
            >
              Instant Match (White)
            </button>
            <button
              type="button"
              onClick={onGoToAiCustom}
              className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 text-xs font-semibold cursor-pointer"
            >
              Configure AI & Side
            </button>
          </div>
        </div>

        {/* Local Two-Player Card */}
        <div className="glass-panel rounded-2xl p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center">
              <Users className="w-6 h-6 text-sky-500" />
            </div>
            <h2 className="font-[family-name:var(--font-display)] text-xl font-bold text-slate-900 dark:text-amber-300">
              Local Two-Player
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Pass-and-play on the same device. Currently set as <strong className="text-slate-900 dark:text-white">{profile.username}</strong> vs <strong className="text-slate-900 dark:text-white">{profile.player2Name}</strong>.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              type="button"
              onClick={onStartLocal}
              className="gold-btn px-5 py-2.5 rounded-xl text-xs uppercase tracking-wider cursor-pointer"
            >
              Start Pass & Play
            </button>
            <button
              type="button"
              onClick={onGoToLocalCustom}
              className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 text-xs font-semibold cursor-pointer"
            >
              Customize Names & Sides
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface LocalMultiplayerSetupViewProps {
  profile: PlayerProfile;
  onStartLocalMatch: (p1Name: string, p1Avatar: string, p2Name: string, p2Avatar: string, p1Side: PlayerColor) => void;
  onBack: () => void;
}

export const LocalMultiplayerSetupView: React.FC<LocalMultiplayerSetupViewProps> = ({
  profile,
  onStartLocalMatch,
  onBack,
}) => {
  const [p1Name, setP1Name] = useState(profile.username || 'Player 1');
  const [p1Avatar, setP1Avatar] = useState(profile.avatar || '👑');
  const [p2Name, setP2Name] = useState(profile.player2Name || 'Player 2');
  const [p2Avatar, setP2Avatar] = useState(profile.player2Avatar || '⚔️');
  const [p1Side, setP1Side] = useState<PlayerColor>('w');

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="glass-panel rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-500/20 pb-4">
          <div>
            <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold gold-gradient-text">
              Local Multiplayer Setup
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Customize both player names, avatars, and White/Black sides before starting · Untimed Play
            </p>
          </div>
          <button
            type="button"
            onClick={() => setP1Side((s) => (s === 'w' ? 'b' : 'w'))}
            className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/35 text-xs font-bold flex items-center gap-2 hover:border-amber-400 cursor-pointer transition"
          >
            <ArrowLeftRight className="w-4 h-4 text-amber-500" />
            <span>Swap White / Black Sides</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Player 1 Customization */}
          <div className="p-5 rounded-2xl bg-slate-100/80 dark:bg-slate-900/80 border border-amber-500/30 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                Player 1
              </span>
              <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-white dark:bg-slate-950 border border-amber-500/30">
                {p1Side === 'w' ? '♔ Playing White' : '♚ Playing Black'}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-300 to-amber-600 text-slate-950 flex items-center justify-center text-3xl shrink-0">
                {p1Avatar}
              </div>
              <div className="flex-1">
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Player 1 Name</label>
                <input
                  type="text"
                  maxLength={20}
                  value={p1Name}
                  onChange={(e) => setP1Name(e.target.value)}
                  placeholder="Enter Player 1 name"
                  className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-amber-500/30 text-sm font-bold"
                />
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mb-2">Choose Avatar</div>
              <div className="flex flex-wrap gap-1.5">
                {AVATAR_OPTIONS.map((emoji) => (
                  <button
                    key={`local-p1-${emoji}`}
                    type="button"
                    onClick={() => setP1Avatar(emoji)}
                    className={`p-2 rounded-lg text-lg cursor-pointer transition ${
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
          </div>

          {/* Player 2 Customization */}
          <div className="p-5 rounded-2xl bg-slate-100/80 dark:bg-slate-900/80 border border-amber-500/30 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                Player 2
              </span>
              <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-white dark:bg-slate-950 border border-amber-500/30">
                {p1Side === 'w' ? '♚ Playing Black' : '♔ Playing White'}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-slate-800 text-amber-300 border border-amber-500/40 flex items-center justify-center text-3xl shrink-0">
                {p2Avatar}
              </div>
              <div className="flex-1">
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Player 2 Name</label>
                <input
                  type="text"
                  maxLength={20}
                  value={p2Name}
                  onChange={(e) => setP2Name(e.target.value)}
                  placeholder="Enter Player 2 name"
                  className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-amber-500/30 text-sm font-bold"
                />
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mb-2">Choose Avatar</div>
              <div className="flex flex-wrap gap-1.5">
                {AVATAR_OPTIONS.map((emoji) => (
                  <button
                    key={`local-p2-${emoji}`}
                    type="button"
                    onClick={() => setP2Avatar(emoji)}
                    className={`p-2 rounded-lg text-lg cursor-pointer transition ${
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
        </div>

        {/* Direct Side Selection */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-amber-500/15">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-400">White Side:</span>
            <button
              type="button"
              onClick={() => setP1Side('w')}
              className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                p1Side === 'w' ? 'gold-btn' : 'bg-slate-100 dark:bg-slate-900 border border-amber-500/25'
              }`}
            >
              {p1Name || 'Player 1'}
            </button>
            <button
              type="button"
              onClick={() => setP1Side('b')}
              className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                p1Side === 'b' ? 'gold-btn' : 'bg-slate-100 dark:bg-slate-900 border border-amber-500/25'
              }`}
            >
              {p2Name || 'Player 2'}
            </button>
          </div>

          <div className="flex gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={onBack}
              className="px-5 py-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 text-sm font-semibold cursor-pointer"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() =>
                onStartLocalMatch(
                  p1Name.trim() || 'Player 1',
                  p1Avatar,
                  p2Name.trim() || 'Player 2',
                  p2Avatar,
                  p1Side
                )
              }
              className="flex-1 sm:flex-initial gold-btn px-8 py-3 rounded-xl text-sm uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
            >
              <Crown className="w-4 h-4" />
              <span>Start Two-Player Match</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface AiSetupViewProps {
  onStartAi: (level: AiDifficulty, side: SideChoice) => void;
  onBack: () => void;
}

export const AiSetupView: React.FC<AiSetupViewProps> = ({ onStartAi, onBack }) => {
  const [level, setLevel] = useState<AiDifficulty>('intermediate');
  const [side, setSide] = useState<SideChoice>('w');

  const levels: Array<{ id: AiDifficulty; name: string; elo: string; desc: string }> = [
    { id: 'beginner', name: 'Beginner', elo: '~800 ELO', desc: 'Casual play, ideal for learning fundamentals.' },
    { id: 'intermediate', name: 'Intermediate', elo: '~1250 ELO', desc: 'Balanced tactical play and solid opening development.' },
    { id: 'advanced', name: 'Advanced', elo: '~1750 ELO', desc: 'Deep 3-ply Alpha-Beta search with positional awareness.' },
    { id: 'expert', name: 'Expert', elo: '~2200 ELO', desc: 'Maximum pruning and relentless tactical calculation.' },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="glass-panel rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="border-b border-amber-500/20 pb-4">
          <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold gold-gradient-text">
            Play vs Computer AI
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Select AI strength and your piece color · Untimed Play (No Clocks)
          </p>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 mb-3">
            1. Choose Difficulty Level
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {levels.map((lvl) => (
              <button
                key={lvl.id}
                type="button"
                onClick={() => setLevel(lvl.id)}
                className={`p-4 rounded-xl text-left transition cursor-pointer ${
                  level === lvl.id
                    ? 'border-2 border-amber-400 bg-amber-500/15'
                    : 'border border-amber-500/25 bg-slate-100/80 dark:bg-slate-900/80 hover:border-amber-400'
                }`}
              >
                <div className="flex justify-between items-center">
                  <span className="font-bold text-base">{lvl.name}</span>
                  <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400">{lvl.elo}</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{lvl.desc}</p>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 mb-2">
            2. Choose Your Side (No Time Restrictions)
          </label>
          <div className="grid grid-cols-3 gap-3">
            {[
              { id: 'w' as SideChoice, label: '♔ White' },
              { id: 'b' as SideChoice, label: '♚ Black' },
              { id: 'random' as SideChoice, label: '🎲 Random' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSide(opt.id)}
                className={`py-3.5 rounded-xl font-bold text-sm cursor-pointer transition ${
                  side === opt.id
                    ? 'border-2 border-amber-400 bg-amber-500/15'
                    : 'border border-amber-500/25 bg-slate-100 dark:bg-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-2 flex gap-3">
          <button
            type="button"
            onClick={() => onStartAi(level, side)}
            className="flex-1 gold-btn py-3.5 rounded-xl text-sm uppercase tracking-wider cursor-pointer"
          >
            Start Match vs AI
          </button>
          <button
            type="button"
            onClick={onBack}
            className="px-6 py-3.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 text-sm font-semibold cursor-pointer"
          >
            Back
          </button>
        </div>
      </div>
    </div>
  );
};

interface OnlineMultiplayerViewProps {
  onCopyText: (text: string, msg: string) => void;
  onStartLocalFallback: () => void;
}

export const OnlineMultiplayerView: React.FC<OnlineMultiplayerViewProps> = ({
  onCopyText,
  onStartLocalFallback,
}) => {
  const [roomCode, setRoomCode] = useState('PRTK-842');
  const [joinCode, setJoinCode] = useState('');
  const [statusLog, setStatusLog] = useState(
    'Standalone Mode Active · Create a room invite link or connect a backend WebSocket server.'
  );

  const generateRoom = () => {
    const code = `PRTK-${Math.floor(100 + Math.random() * 900)}`;
    setRoomCode(code);
    setStatusLog(`Room ${code} generated. Copy the invite link to share with your opponent.`);
  };

  const handleJoin = () => {
    const clean = joinCode.trim().toUpperCase();
    if (!clean) {
      setStatusLog('Enter a valid room code before connecting.');
      return;
    }
    setStatusLog(`Room ${clean} queued. No external WebSocket server is configured in standalone mode; launch Local Pass & Play or AI mode anytime.`);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="glass-panel rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-500/20 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center">
              <Globe className="w-5 h-5 text-purple-400" />
            </div>
            <div>
              <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold gold-gradient-text">
                Online Multiplayer Arena
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Room Code Matchmaking & Invite Link Sharing
              </p>
            </div>
          </div>
          <span className="text-xs font-mono text-amber-600 dark:text-amber-300">
            Standalone Ready
          </span>
        </div>

        <div className="p-4 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border border-amber-500/25 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          <strong className="text-amber-700 dark:text-amber-300">Network Transparency:</strong> No fake online bots are simulated here. Generate a room invite code below or switch straight into Two-Player Local Mode on this device.
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-5 rounded-xl bg-slate-100/70 dark:bg-slate-900/70 border border-amber-500/25 space-y-3">
            <h2 className="font-bold text-base text-amber-700 dark:text-amber-300">Create Private Room</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Generate a unique arena code and copy the invite link.</p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={roomCode}
                className="w-full py-2.5 px-3 rounded-lg bg-white dark:bg-slate-950 border border-amber-500/30 font-mono text-sm font-bold text-amber-700 dark:text-amber-400"
              />
              <button
                type="button"
                onClick={generateRoom}
                className="px-3 py-2.5 rounded-lg bg-slate-200 dark:bg-slate-800 border border-amber-500/30 text-xs font-bold cursor-pointer"
              >
                New
              </button>
            </div>
            <button
              type="button"
              onClick={() =>
                onCopyText(
                  `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(roomCode)}`,
                  `Room ${roomCode} invite link copied!`
                )
              }
              className="w-full gold-btn py-2.5 rounded-xl text-xs uppercase flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Link2 className="w-4 h-4" />
              <span>Copy Room Invite Link</span>
            </button>
          </div>

          <div className="p-5 rounded-xl bg-slate-100/70 dark:bg-slate-900/70 border border-amber-500/25 space-y-3">
            <h2 className="font-bold text-base text-amber-700 dark:text-amber-300">Join Existing Room</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Enter a friend’s room code to attempt handshake.</p>
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              placeholder="e.g. PRTK-842"
              className="w-full py-2.5 px-3 rounded-lg bg-white dark:bg-slate-950 border border-amber-500/30 font-mono text-sm uppercase"
            />
            <button
              type="button"
              onClick={handleJoin}
              className="w-full py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 border border-amber-500/40 text-amber-800 dark:text-amber-300 text-xs font-bold uppercase cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Connect to Room</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-950 p-3.5 rounded-xl border border-amber-500/15">
          <span>{statusLog}</span>
          <button
            type="button"
            onClick={onStartLocalFallback}
            className="text-amber-700 dark:text-amber-300 font-sans font-bold underline cursor-pointer shrink-0"
          >
            Play Local 2-Player Instead →
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { Volume2, Lock, Check, Shield, HelpCircle, Info, Copy } from 'lucide-react';
import { AVATAR_OPTIONS, BOARD_THEMES, PIECE_STYLES } from '../data/chessContent';
import type {
  AnimSpeed,
  AppLanguage,
  AppSettings,
  BoardThemeId,
  PieceStyleId,
  PlayerProfile,
  UiMode,
} from '../types/chess';
import { SoundFX } from '../utils/storage';
import { ChessPieceSvg } from './ChessPieces';
import { APP_ICON_URL } from './Sidebar';

/* ========================================================================= */
/* 1. MY PROFILE VIEW                                                        */
/* ========================================================================= */
interface ProfileViewProps {
  profile: PlayerProfile;
  onUpdateProfile: (patch: Partial<PlayerProfile>) => void;
  onAnalyzePgn: (pgn: string) => void;
  onNotify: (msg: string) => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  onUpdateProfile,
  onAnalyzePgn,
  onNotify,
}) => {
  const [p1Input, setP1Input] = useState(profile.username);
  const [p2Input, setP2Input] = useState(profile.player2Name);

  const total = profile.wins + profile.losses + profile.draws;
  const winrate = total > 0 ? Math.round((profile.wins / total) * 100) : 0;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="glass-panel rounded-2xl p-6 space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-amber-500/20 pb-5">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-300 to-amber-600 text-slate-950 flex items-center justify-center text-3xl shrink-0">
              {profile.avatar}
            </div>
            <div>
              <div className="text-xs font-mono text-amber-700 dark:text-amber-400 uppercase mb-1">
                Player 1 (Primary Profile)
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={20}
                  value={p1Input}
                  onChange={(e) => setP1Input(e.target.value)}
                  className="bg-slate-100 dark:bg-slate-900 border border-amber-500/30 rounded-lg px-3 py-1.5 font-bold text-base"
                />
                <button
                  type="button"
                  onClick={() => {
                    onUpdateProfile({ username: p1Input.trim() || 'Player 1' });
                    onNotify('Player 1 profile saved!');
                  }}
                  className="gold-btn px-3.5 py-1.5 rounded-lg text-xs cursor-pointer"
                >
                  Save
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {AVATAR_OPTIONS.slice(0, 6).map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => {
                      onUpdateProfile({ avatar: emoji });
                      onNotify('Avatar updated!');
                    }}
                    className={`p-1.5 rounded text-sm cursor-pointer ${
                      profile.avatar === emoji ? 'bg-amber-500/30 ring-1 ring-amber-400' : 'bg-slate-100 dark:bg-slate-800'
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="text-left sm:text-right">
            <div className="text-xs text-slate-500 dark:text-slate-400">Arena Rating</div>
            <div className="font-mono tabular-nums text-3xl font-extrabold text-amber-600 dark:text-amber-400">
              {profile.elo}
            </div>
          </div>
        </div>

        {/* Player 2 Local Opponent Customization */}
        <div className="p-4 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border border-amber-500/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-slate-800 text-amber-300 border border-amber-500/40 flex items-center justify-center text-2xl">
              {profile.player2Avatar}
            </div>
            <div>
              <div className="text-[11px] font-mono text-amber-700 dark:text-amber-400 uppercase">
                Player 2 (Local Two-Player Opponent)
              </div>
              <div className="flex items-center gap-2 mt-1">
                <input
                  type="text"
                  maxLength={20}
                  value={p2Input}
                  onChange={(e) => setP2Input(e.target.value)}
                  className="bg-white dark:bg-slate-950 border border-amber-500/30 rounded-lg px-3 py-1 text-sm font-bold"
                />
                <button
                  type="button"
                  onClick={() => {
                    onUpdateProfile({ player2Name: p2Input.trim() || 'Player 2' });
                    onNotify('Player 2 name saved!');
                  }}
                  className="px-3 py-1 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-800 dark:text-amber-300 text-xs font-bold cursor-pointer"
                >
                  Save P2
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {AVATAR_OPTIONS.slice(3, 9).map((emoji) => (
              <button
                key={`p2-${emoji}`}
                type="button"
                onClick={() => {
                  onUpdateProfile({ player2Avatar: emoji });
                  onNotify('Player 2 avatar updated!');
                }}
                className={`p-1.5 rounded text-sm cursor-pointer ${
                  profile.player2Avatar === emoji ? 'bg-amber-500/30 ring-1 ring-amber-400' : 'bg-white dark:bg-slate-800'
                }`}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>

        {/* Stat Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
          {[
            { label: 'Total Matches', val: total, cls: 'text-slate-900 dark:text-white' },
            { label: 'Wins', val: profile.wins, cls: 'text-emerald-600 dark:text-emerald-400' },
            { label: 'Losses', val: profile.losses, cls: 'text-rose-600 dark:text-rose-400' },
            { label: 'Draws', val: profile.draws, cls: 'text-sky-600 dark:text-sky-400' },
            { label: 'Win Rate', val: `${winrate}%`, cls: 'text-amber-600 dark:text-amber-400' },
          ].map((stat) => (
            <div key={stat.label} className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border border-amber-500/20">
              <div className="text-xs text-slate-500 dark:text-slate-400">{stat.label}</div>
              <div className={`font-mono tabular-nums text-xl font-bold mt-1 ${stat.cls}`}>{stat.val}</div>
            </div>
          ))}
        </div>

        {/* Recent History */}
        <div>
          <h2 className="font-bold text-base text-amber-700 dark:text-amber-300 mb-3">Recent Match History</h2>
          {profile.history.length === 0 ? (
            <div className="text-xs text-slate-500 bg-slate-100 dark:bg-slate-900/70 p-4 rounded-xl text-center">
              No completed matches yet. Play a game to build your match history.
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {profile.history.map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border border-amber-500/20 text-xs"
                >
                  <div>
                    <span
                      className={`font-bold ${
                        h.outcome === 'win'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : h.outcome === 'loss'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-sky-600 dark:text-sky-400'
                      }`}
                    >
                      {h.result}
                    </span>
                    <span className="ml-2 font-medium">vs {h.opponent}</span>
                    <div className="text-[11px] text-slate-500">{h.reason} · {h.date}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAnalyzePgn(h.pgn)}
                    className="px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-800 dark:text-amber-300 font-semibold cursor-pointer"
                  >
                    Analyze
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ========================================================================= */
/* 2. LEADERBOARD VIEW                                                       */
/* ========================================================================= */
export const LeaderboardView: React.FC<{ profile: PlayerProfile }> = ({ profile }) => {
  const entries = [
    { name: 'GM Protik (Founder)', tier: 'Grandmaster', elo: 2480, record: '142W - 11L', isUser: false },
    { name: 'Aurelia_Crown', tier: 'International Master', elo: 2150, record: '98W - 24L', isUser: false },
    { name: 'ObsidianKnight', tier: 'Candidate Master', elo: 1840, record: '76W - 31L', isUser: false },
    {
      name: `${profile.avatar} ${profile.username} (You)`,
      tier: 'Local Player',
      elo: profile.elo,
      record: `${profile.wins}W - ${profile.losses}L - ${profile.draws}D`,
      isUser: true,
    },
    { name: 'TacticalRook99', tier: 'Club Master', elo: 1120, record: '34W - 29L', isUser: false },
  ].sort((a, b) => b.elo - a.elo);

  return (
    <div className="max-w-4xl mx-auto">
      <div className="glass-panel rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-500/20 pb-4">
          <div>
            <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold gold-gradient-text">
              Arena Leaderboard
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Compare your local ELO rating against benchmark club masters
            </p>
          </div>
          <span className="text-xs font-mono text-amber-700 dark:text-amber-300">
            Hall of Fame · Live Local Rank
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-amber-500/20 text-xs uppercase text-amber-700 dark:text-amber-400 font-mono">
                <th className="py-3 px-3">Rank</th>
                <th className="py-3 px-3">Player</th>
                <th className="py-3 px-3">Class</th>
                <th className="py-3 px-3">ELO</th>
                <th className="py-3 px-3">Record</th>
              </tr>
            </thead>
            <tbody className="text-sm divide-y divide-amber-500/10">
              {entries.map((e, i) => (
                <tr key={e.name} className={e.isUser ? 'bg-amber-500/15 font-bold text-amber-800 dark:text-amber-200' : ''}>
                  <td className="py-3 px-3 font-mono tabular-nums">#{i + 1}</td>
                  <td className="py-3 px-3">{e.name}</td>
                  <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-400">{e.tier}</td>
                  <td className="py-3 px-3 font-mono tabular-nums text-amber-700 dark:text-amber-400">{e.elo}</td>
                  <td className="py-3 px-3 font-mono tabular-nums text-xs">{e.record}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* ========================================================================= */
/* 3. MATCH HISTORY VIEW                                                     */
/* ========================================================================= */
interface MatchHistoryViewProps {
  profile: PlayerProfile;
  onAnalyzePgn: (pgn: string) => void;
  onCopyText: (text: string, msg: string) => void;
}

export const MatchHistoryView: React.FC<MatchHistoryViewProps> = ({
  profile,
  onAnalyzePgn,
  onCopyText,
}) => {
  const [filter, setFilter] = useState<'all' | 'win' | 'loss' | 'draw'>('all');
  const rows = profile.history.filter((h) => filter === 'all' || h.outcome === filter);

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="glass-panel rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-500/20 pb-4">
          <div>
            <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold gold-gradient-text">
              Match History
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Complete log of your completed games with PGN export and engine review
            </p>
          </div>
          <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl">
            {(['all', 'win', 'loss', 'draw'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                  filter === f ? 'gold-btn' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="text-sm text-slate-500 py-10 text-center">
            No matches recorded for this filter yet.
          </div>
        ) : (
          <div className="space-y-2.5">
            {rows.map((h) => (
              <div
                key={h.id}
                className="p-4 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border border-amber-500/20 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="font-bold text-sm">
                    <span
                      className={
                        h.outcome === 'win'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : h.outcome === 'loss'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-sky-600 dark:text-sky-400'
                      }
                    >
                      {h.result}
                    </span>{' '}
                    · vs {h.opponent}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                    {h.reason} · {h.movesCount} plies · {h.date} · {h.eloDelta >= 0 ? `+${h.eloDelta}` : h.eloDelta} ELO
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onCopyText(h.pgn || '1. *', 'Match PGN copied!')}
                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-950 border border-amber-500/25 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>PGN</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onAnalyzePgn(h.pgn)}
                    className="gold-btn px-3.5 py-1.5 rounded-lg text-xs cursor-pointer"
                  >
                    Analyze
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

/* ========================================================================= */
/* 4. PLAYER STATISTICS VIEW                                                 */
/* ========================================================================= */
export const PlayerStatsView: React.FC<{ profile: PlayerProfile }> = ({ profile }) => {
  const total = profile.wins + profile.losses + profile.draws;
  const winPct = total > 0 ? Math.round((profile.wins / total) * 100) : 0;
  const lossPct = total > 0 ? Math.round((profile.losses / total) * 100) : 0;
  const drawPct = total > 0 ? Math.max(0, 100 - winPct - lossPct) : 0;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="glass-panel rounded-2xl p-6 space-y-6">
        <div className="border-b border-amber-500/20 pb-4">
          <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold gold-gradient-text">
            Player Statistics
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Performance breakdown for {profile.username}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: 'Current ELO', value: profile.elo, accent: 'text-amber-600 dark:text-amber-400' },
            { label: 'Total Matches', value: total, accent: 'text-slate-900 dark:text-white' },
            { label: 'Win Percentage', value: `${winPct}%`, accent: 'text-emerald-600 dark:text-emerald-400' },
            { label: 'Puzzle Points', value: profile.puzzleScore, accent: 'text-sky-600 dark:text-sky-400' },
          ].map((kpi) => (
            <div key={kpi.label} className="p-4 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border border-amber-500/20">
              <div className="text-xs text-slate-500 dark:text-slate-400">{kpi.label}</div>
              <div className={`font-mono tabular-nums text-2xl font-extrabold mt-1 ${kpi.accent}`}>{kpi.value}</div>
            </div>
          ))}
        </div>

        {/* Distribution Bar */}
        <div className="space-y-3 p-5 rounded-xl bg-slate-100/70 dark:bg-slate-900/70 border border-amber-500/20">
          <div className="flex justify-between text-xs font-semibold">
            <span>Outcome Distribution</span>
            <span className="font-mono tabular-nums">
              {profile.wins}W · {profile.draws}D · {profile.losses}L
            </span>
          </div>
          <div className="h-4 w-full rounded-full overflow-hidden bg-slate-300 dark:bg-slate-800 flex">
            {total > 0 ? (
              <>
                <div className="bg-emerald-500 h-full" style={{ width: `${winPct}%` }} />
                <div className="bg-sky-500 h-full" style={{ width: `${drawPct}%` }} />
                <div className="bg-rose-500 h-full" style={{ width: `${lossPct}%` }} />
              </>
            ) : (
              <div className="bg-amber-500/30 h-full w-full" />
            )}
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-slate-600 dark:text-slate-400">
            <span>Wins: <strong className="text-emerald-600 dark:text-emerald-400">{winPct}%</strong></span>
            <span>Draws: <strong className="text-sky-600 dark:text-sky-400">{drawPct}%</strong></span>
            <span>Losses: <strong className="text-rose-600 dark:text-rose-400">{lossPct}%</strong></span>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ========================================================================= */
/* 5. BOARD THEMES GALLERY                                                   */
/* ========================================================================= */
interface BoardThemesViewProps {
  settings: AppSettings;
  onSelectTheme: (theme: BoardThemeId) => void;
}

export const BoardThemesView: React.FC<BoardThemesViewProps> = ({ settings, onSelectTheme }) => {
  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="glass-panel rounded-2xl p-6 space-y-2">
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold gold-gradient-text">
          Board Themes
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Select a handcrafted board finish. Applied instantly across the Arena, Puzzles, Academy, and Analysis boards.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {(Object.keys(BOARD_THEMES) as BoardThemeId[]).map((id) => {
          const theme = BOARD_THEMES[id];
          const active = settings.boardTheme === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTheme(id)}
              className={`glass-panel p-5 rounded-2xl text-left transition cursor-pointer hover:-translate-y-0.5 ${
                active ? 'border-2 border-amber-400 shadow-[0_0_24px_rgba(212,175,55,0.22)]' : 'hover:border-amber-400'
              }`}
            >
              {/* 4x4 Mini Chessboard Preview */}
              <div className="p-1.5 rounded-xl mb-4" style={{ background: theme.frame }}>
                <div className="grid grid-cols-4 rounded-lg overflow-hidden aspect-square">
                  {Array.from({ length: 16 }).map((_, idx) => {
                    const r = Math.floor(idx / 4);
                    const c = idx % 4;
                    const isLight = (r + c) % 2 === 0;
                    return (
                      <div
                        key={idx}
                        className="flex items-center justify-center"
                        style={{ backgroundColor: isLight ? theme.light : theme.dark }}
                      >
                        {idx === 5 && (
                          <ChessPieceSvg color="w" type="k" styleId={settings.pieceStyle} className="w-7 h-7" />
                        )}
                        {idx === 10 && (
                          <ChessPieceSvg color="b" type="n" styleId={settings.pieceStyle} className="w-7 h-7" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <div className="font-bold text-base text-slate-900 dark:text-amber-300">{theme.name}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{theme.subtitle}</div>
                </div>
                {active && <Check className="w-5 h-5 text-emerald-500 shrink-0" />}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

/* ========================================================================= */
/* 6. CHESS PIECE STYLES GALLERY                                             */
/* ========================================================================= */
interface PieceStylesViewProps {
  settings: AppSettings;
  onSelectStyle: (style: PieceStyleId) => void;
}

export const PieceStylesView: React.FC<PieceStylesViewProps> = ({ settings, onSelectStyle }) => {
  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="glass-panel rounded-2xl p-6 space-y-2">
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold gold-gradient-text">
          Chess Piece Styles
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Choose your preferred 3D or classical piece rendering style.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {(Object.keys(PIECE_STYLES) as PieceStyleId[]).map((id) => {
          const style = PIECE_STYLES[id];
          const active = settings.pieceStyle === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectStyle(id)}
              className={`glass-panel p-5 rounded-2xl text-left transition cursor-pointer hover:-translate-y-0.5 ${
                active ? 'border-2 border-amber-400 shadow-[0_0_24px_rgba(212,175,55,0.22)]' : 'hover:border-amber-400'
              }`}
            >
              <div className="flex items-center justify-between mb-4">
                <div>
                  <div className="font-bold text-base text-slate-900 dark:text-amber-300">{style.name}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{style.subtitle}</div>
                </div>
                {active && <Check className="w-5 h-5 text-emerald-500" />}
              </div>

              <div className="grid grid-cols-6 gap-2 p-3 rounded-xl bg-slate-200/70 dark:bg-slate-900/90 border border-amber-500/20">
                <ChessPieceSvg color="w" type="k" styleId={id} className="w-10 h-10 mx-auto" />
                <ChessPieceSvg color="w" type="q" styleId={id} className="w-10 h-10 mx-auto" />
                <ChessPieceSvg color="w" type="n" styleId={id} className="w-10 h-10 mx-auto" />
                <ChessPieceSvg color="b" type="k" styleId={id} className="w-10 h-10 mx-auto" />
                <ChessPieceSvg color="b" type="q" styleId={id} className="w-10 h-10 mx-auto" />
                <ChessPieceSvg color="b" type="r" styleId={id} className="w-10 h-10 mx-auto" />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

/* ========================================================================= */
/* 7. SOUND SETTINGS VIEW                                                    */
/* ========================================================================= */
interface SoundSettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
}

export const SoundSettingsView: React.FC<SoundSettingsViewProps> = ({
  settings,
  onUpdateSettings,
}) => {
  return (
    <div className="max-w-3xl mx-auto">
      <div className="glass-panel rounded-2xl p-6 space-y-6">
        <div className="flex items-center gap-3 border-b border-amber-500/20 pb-4">
          <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
            <Volume2 className="w-5 h-5 text-amber-500" />
          </div>
          <div>
            <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold gold-gradient-text">
              Sound Settings
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Synthesized Web Audio effects for piece movement, captures, checks, and victory chimes
            </p>
          </div>
        </div>

        <label className="flex items-center justify-between p-4 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/25 cursor-pointer">
          <div>
            <div className="font-bold text-sm">Enable Chess Sound Effects</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Toggle all board & tournament audio cues</div>
          </div>
          <input
            type="checkbox"
            checked={settings.sound}
            onChange={(e) => onUpdateSettings({ sound: e.target.checked })}
            className="w-5 h-5 accent-amber-500 cursor-pointer"
          />
        </label>

        <div className="space-y-2">
          <div className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Preview Audio Cues</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {(['move', 'capture', 'check', 'victory'] as const).map((fx) => (
              <button
                key={fx}
                type="button"
                onClick={() => SoundFX.play(fx, true)}
                className="py-3 px-4 rounded-xl bg-slate-100 dark:bg-slate-900 hover:border-amber-400 border border-amber-500/25 text-xs font-bold capitalize cursor-pointer"
              >
                Test {fx}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ========================================================================= */
/* 8. APPLICATION SETTINGS VIEW                                              */
/* ========================================================================= */
interface AppSettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onOpenAdConfig: () => void;
  onResetAllData: () => void;
}

export const AppSettingsView: React.FC<AppSettingsViewProps> = ({
  settings,
  onUpdateSettings,
  onOpenAdConfig,
  onResetAllData,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="max-w-3xl mx-auto">
      <div className="glass-panel rounded-2xl p-6 space-y-5">
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold gold-gradient-text border-b border-amber-500/20 pb-3">
          Application Settings
        </h1>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-amber-700 dark:text-amber-400 uppercase mb-1.5">
              Interface Mode
            </label>
            <select
              value={settings.uiMode}
              onChange={(e) => onUpdateSettings({ uiMode: e.target.value as UiMode })}
              className="w-full p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 text-sm"
            >
              <option value="dark">Royal Navy & Gold (Dark)</option>
              <option value="light">Daylight Ivory & Gold (Light)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-amber-700 dark:text-amber-400 uppercase mb-1.5">
              Language
            </label>
            <select
              value={settings.language}
              onChange={(e) => onUpdateSettings({ language: e.target.value as AppLanguage })}
              className="w-full p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 text-sm"
            >
              <option value="en">English (International)</option>
              <option value="bn">বাংলা (Bengali)</option>
              <option value="hi">हिन्दी (Hindi)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-amber-700 dark:text-amber-400 uppercase mb-1.5">
              Board Theme
            </label>
            <select
              value={settings.boardTheme}
              onChange={(e) => onUpdateSettings({ boardTheme: e.target.value as BoardThemeId })}
              className="w-full p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 text-sm"
            >
              {(Object.keys(BOARD_THEMES) as BoardThemeId[]).map((id) => (
                <option key={id} value={id}>{BOARD_THEMES[id].name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-amber-700 dark:text-amber-400 uppercase mb-1.5">
              Piece Style
            </label>
            <select
              value={settings.pieceStyle}
              onChange={(e) => onUpdateSettings({ pieceStyle: e.target.value as PieceStyleId })}
              className="w-full p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 text-sm"
            >
              {(Object.keys(PIECE_STYLES) as PieceStyleId[]).map((id) => (
                <option key={id} value={id}>{PIECE_STYLES[id].name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-amber-700 dark:text-amber-400 uppercase mb-1.5">
              Animation Speed
            </label>
            <select
              value={settings.animSpeed}
              onChange={(e) => onUpdateSettings({ animSpeed: e.target.value as AnimSpeed })}
              className="w-full p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 text-sm"
            >
              <option value="0.18s">Smooth (Normal)</option>
              <option value="0.08s">Fast (Snappy)</option>
              <option value="0s">Instant (Reduced Motion)</option>
            </select>
          </div>

          <label className="flex items-center justify-between p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 cursor-pointer">
            <div>
              <div className="text-sm font-bold">Sound Effects</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Move & victory audio</div>
            </div>
            <input
              type="checkbox"
              checked={settings.sound}
              onChange={(e) => onUpdateSettings({ sound: e.target.checked })}
              className="w-5 h-5 accent-amber-500 cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 cursor-pointer">
            <div>
              <div className="text-sm font-bold">Compact Sidebar</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Remember collapsed sidebar state</div>
            </div>
            <input
              type="checkbox"
              checked={settings.sidebarCollapsed}
              onChange={(e) => onUpdateSettings({ sidebarCollapsed: e.target.checked })}
              className="w-5 h-5 accent-amber-500 cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 cursor-pointer">
            <div>
              <div className="text-sm font-bold">Auto-Flip Local Board</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Rotate board after each local move</div>
            </div>
            <input
              type="checkbox"
              checked={settings.autoFlipLocal}
              onChange={(e) => onUpdateSettings({ autoFlipLocal: e.target.checked })}
              className="w-5 h-5 accent-amber-500 cursor-pointer"
            />
          </label>
        </div>

        <div className="pt-3 border-t border-amber-500/20 flex flex-wrap justify-between gap-3">
          <button
            type="button"
            onClick={onOpenAdConfig}
            className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/40 text-amber-700 dark:text-amber-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>AdMob & Sponsor Manager (Admin)</span>
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="px-4 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-600 dark:text-rose-300 text-xs font-bold cursor-pointer"
            >
              Reset Saved Data
            </button>
          ) : (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetAllData();
                  setConfirmReset(false);
                }}
                className="px-4 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ========================================================================= */
/* 9. HELP & SUPPORT, ABOUT PRO CHESS, PRIVACY POLICY                        */
/* ========================================================================= */
export const HelpSupportView: React.FC = () => (
  <div className="max-w-3xl mx-auto">
    <div className="glass-panel rounded-2xl p-6 sm:p-8 space-y-5">
      <div className="flex items-center gap-3 border-b border-amber-500/20 pb-4">
        <HelpCircle className="w-6 h-6 text-amber-500" />
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold gold-gradient-text">
          Help & Support
        </h1>
      </div>

      <div className="space-y-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
        <div>
          <h2 className="font-bold text-slate-900 dark:text-amber-300">How to Play & Move Pieces</h2>
          <p className="mt-1">
            Tap or click any piece belonging to the active side to highlight all FIDE-legal destination squares. Tap a highlighted square or capture ring to complete the move. Pawn promotions automatically open a piece selector.
          </p>
        </div>
        <div>
          <h2 className="font-bold text-slate-900 dark:text-amber-300">Two-Player Customization</h2>
          <p className="mt-1">
            Use <strong>Local Multiplayer</strong> in the sidebar or click <strong>Names</strong> inside the Arena toolbar to customize Player 1 and Player 2 names, avatars, and White/Black side assignments before or during a match.
          </p>
        </div>
        <div>
          <h2 className="font-bold text-slate-900 dark:text-amber-300">Untimed Format</h2>
          <p className="mt-1">
            PRO CHESS GAME BY PROTIK is designed for relaxed, deep strategic play with zero chess clocks, countdowns, or time pressure.
          </p>
        </div>
      </div>
    </div>
  </div>
);

export const AboutView: React.FC = () => (
  <div className="max-w-3xl mx-auto">
    <div className="glass-panel rounded-2xl p-6 sm:p-8 text-center space-y-4">
      <div className="w-24 h-24 mx-auto rounded-3xl p-1 bg-gradient-to-br from-amber-300 via-amber-500 to-amber-700 shadow-lg overflow-hidden">
        <img src={APP_ICON_URL} alt="PRO CHESS GAME BY PROTIK" className="w-full h-full object-cover rounded-[20px]" referrerPolicy="no-referrer" />
      </div>
      <div className="flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <Info className="w-4 h-4 text-amber-500" />
        <span>Official Platform Overview</span>
      </div>
      <h1 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-black gold-gradient-text">
        PRO CHESS GAME
      </h1>
      <p className="text-sm font-bold text-amber-700 dark:text-amber-300 tracking-widest">BY PROTIK</p>
      <p className="text-xs tracking-[0.3em] text-slate-500 dark:text-slate-400 font-bold uppercase">
        PLAY • THINK • MASTER
      </p>
      <p className="text-sm text-slate-700 dark:text-slate-300 max-w-xl mx-auto leading-relaxed pt-2">
        Engineered with full FIDE move validation, Alpha-Beta Minimax & Piece-Square Table AI, interactive tactical puzzles, Opening Explorer, Game Analysis with centipawn evaluation, customizable themes, and Android WebView AdMob readiness.
      </p>
    </div>
  </div>
);

export const PrivacyPolicyView: React.FC = () => (
  <div className="max-w-3xl mx-auto">
    <div className="glass-panel rounded-2xl p-6 sm:p-8 space-y-4">
      <div className="flex items-center gap-3 border-b border-amber-500/20 pb-4">
        <Shield className="w-6 h-6 text-amber-500" />
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold gold-gradient-text">
          Privacy Policy
        </h1>
      </div>
      <div className="space-y-3 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
        <p>
          <strong>Local Data Storage:</strong> PRO CHESS GAME BY PROTIK stores your player names, avatars, ELO rating, match history, puzzle score, and theme preferences locally in your browser using <code className="font-mono text-xs">localStorage</code>. No personal data is transmitted to external servers.
        </p>
        <p>
          <strong>Advertising Integration:</strong> When hosted inside an Android WebView wrapper, AdMob unit hooks respect the active environment configuration managed solely by the administrator.
        </p>
        <p>
          <strong>Data Control:</strong> You may clear all locally stored match history, ratings, and preferences at any time from <strong>Application Settings → Reset Saved Data</strong>.
        </p>
      </div>
    </div>
  </div>
);

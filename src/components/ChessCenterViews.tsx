import React, { useState } from 'react';
import { Chess, type Move, type Square } from 'chess.js';
import { Lightbulb, RotateCcw, ArrowRight, Zap, Copy, Search } from 'lucide-react';
import { ACADEMY_LESSONS, OPENING_EXPLORER_DATA, PUZZLES_DB } from '../data/chessContent';
import { ChessAIEngine, type CandidateMove } from '../engine/chessAI';
import type { AppSettings, PlayerProfile } from '../types/chess';
import { SoundFX } from '../utils/storage';
import { ChessBoard } from './ChessBoard';

/* ========================================================================= */
/* 1. CHESS PUZZLES VIEW                                                    */
/* ========================================================================= */
interface PuzzlesViewProps {
  profile: PlayerProfile;
  settings: AppSettings;
  onSolvePuzzle: (points: number, puzzleId: number) => void;
  onNotify: (msg: string) => void;
}

export const PuzzlesView: React.FC<PuzzlesViewProps> = ({
  profile,
  settings,
  onSolvePuzzle,
  onNotify,
}) => {
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const puzzle = PUZZLES_DB[puzzleIdx];
  const [fen, setFen] = useState(puzzle.fen);
  const [selectedSq, setSelectedSq] = useState<string | null>(null);
  const [hintMove, setHintMove] = useState<{ from: string; to: string } | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadPuzzle = (idx: number) => {
    const nextP = PUZZLES_DB[idx];
    setPuzzleIdx(idx);
    setFen(nextP.fen);
    setSelectedSq(null);
    setHintMove(null);
    setFeedback(null);
  };

  const handleSquareClick = (sq: Square) => {
    const chess = new Chess(fen);
    if (selectedSq) {
      try {
        const mv = chess.move({ from: selectedSq, to: sq, promotion: 'q' });
        if (mv) {
          const uci = mv.from + mv.to;
          setFen(chess.fen());
          setSelectedSq(null);
          if (puzzle.solution.includes(uci) || chess.isCheckmate()) {
            SoundFX.play('victory', settings.sound);
            setFeedback({ type: 'ok', text: `Brilliant! Puzzle Solved (+${puzzle.points} pts)` });
            onSolvePuzzle(puzzle.points, puzzle.id);
          } else {
            SoundFX.play('capture', settings.sound);
            setFeedback({ type: 'err', text: 'Not the strongest move. Try again!' });
            setTimeout(() => {
              setFen(puzzle.fen);
            }, 600);
          }
          return;
        }
      } catch {
        // Fall through
      }
    }
    const pc = chess.get(sq);
    setSelectedSq(pc && pc.color === chess.turn() ? sq : null);
  };

  const chessInstance = new Chess(fen);
  const legalMoves = selectedSq
    ? chessInstance.moves({ square: selectedSq as Square, verbose: true })
    : [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 flex flex-col items-center">
        <ChessBoard
          fen={fen}
          boardTheme={settings.boardTheme}
          pieceStyle={settings.pieceStyle}
          selectedSquare={selectedSq}
          legalTargets={legalMoves}
          hintMove={hintMove}
          showCoordinates={settings.showCoordinates}
          onSquareClick={handleSquareClick}
        />
      </div>

      <div className="lg:col-span-5 glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-amber-500/20 pb-3">
          <div>
            <div className="text-xs font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
              {puzzle.theme} · {puzzle.difficulty}
            </div>
            <h1 className="font-[family-name:var(--font-display)] text-xl font-bold text-slate-900 dark:text-amber-300 mt-0.5">
              Puzzle #{puzzle.id}: {puzzle.title}
            </h1>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Puzzle Score</div>
            <div className="font-mono tabular-nums text-xl font-bold text-amber-600 dark:text-amber-400">
              {profile.puzzleScore}
            </div>
          </div>
        </div>

        <div className="text-xs bg-slate-100 dark:bg-slate-900/90 p-3 rounded-xl border border-amber-500/20 flex justify-between">
          <span>Turn: <strong>{chessInstance.turn() === 'w' ? 'White to Move' : 'Black to Move'}</strong></span>
          <span>Reward: <strong>+{puzzle.points} pts</strong></span>
        </div>

        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{puzzle.desc}</p>

        {feedback && (
          <div
            className={`p-3 rounded-xl text-sm font-bold text-center border ${
              feedback.type === 'ok'
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-300'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div>
          <div className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-2">
            Select Tactical Challenge:
          </div>
          <div className="grid grid-cols-3 gap-2">
            {PUZZLES_DB.map((p, idx) => {
              const isSolved = profile.solvedPuzzleIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => loadPuzzle(idx)}
                  className={`py-2 px-2 rounded-lg text-xs font-mono font-bold cursor-pointer border transition ${
                    idx === puzzleIdx
                      ? 'border-amber-400 bg-amber-500/20 text-amber-700 dark:text-amber-300'
                      : isSolved
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-amber-500/20 bg-slate-100 dark:bg-slate-900 hover:border-amber-400'
                  }`}
                >
                  #{p.id} {isSolved ? '✓' : p.theme.split(' ')[0]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-2">
          <button
            type="button"
            onClick={() => {
              const sol = puzzle.solution[0];
              setHintMove({ from: sol.slice(0, 2), to: sol.slice(2, 4) });
              onNotify(puzzle.hint);
            }}
            className="py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 hover:border-amber-400 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
          >
            <Lightbulb className="w-3.5 h-3.5" />
            <span>Hint</span>
          </button>
          <button
            type="button"
            onClick={() => loadPuzzle(puzzleIdx)}
            className="py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 hover:border-amber-400 border border-amber-500/30 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
          <button
            type="button"
            onClick={() => loadPuzzle((puzzleIdx + 1) % PUZZLES_DB.length)}
            className="gold-btn py-2.5 rounded-xl text-xs font-extrabold uppercase flex items-center justify-center gap-1 cursor-pointer"
          >
            <span>Next</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

/* ========================================================================= */
/* 2. TRAINING ACADEMY VIEW                                                  */
/* ========================================================================= */
interface AcademyViewProps {
  settings: AppSettings;
  onPracticeFen: (fen: string) => void;
}

export const AcademyView: React.FC<AcademyViewProps> = ({ settings, onPracticeFen }) => {
  const [category, setCategory] = useState<'openings' | 'tactics' | 'checkmates' | 'endgames'>('openings');
  const filtered = ACADEMY_LESSONS.filter((l) => l.category === category);
  const [activeLesson, setActiveLesson] = useState(filtered[0]);
  const [fen, setFen] = useState(filtered[0].fen);
  const [selectedSq, setSelectedSq] = useState<string | null>(null);

  const selectCategory = (cat: typeof category) => {
    setCategory(cat);
    const first = ACADEMY_LESSONS.find((l) => l.category === cat);
    if (first) {
      setActiveLesson(first);
      setFen(first.fen);
      setSelectedSq(null);
    }
  };

  const handleSquareClick = (sq: Square) => {
    const chess = new Chess(fen);
    if (selectedSq) {
      try {
        const mv = chess.move({ from: selectedSq, to: sq, promotion: 'q' });
        if (mv) {
          SoundFX.play('move', settings.sound);
          setFen(chess.fen());
          setSelectedSq(null);
          return;
        }
      } catch {
        // Ignore illegal
      }
    }
    const pc = chess.get(sq);
    setSelectedSq(pc && pc.color === chess.turn() ? sq : null);
  };

  const legalMoves = selectedSq
    ? new Chess(fen).moves({ square: selectedSq as Square, verbose: true })
    : [];

  return (
    <div className="space-y-6">
      <div className="glass-panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold gold-gradient-text">
            Training Academy
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Interactive Opening Explorer, Tactical Motifs, Checkmate Patterns & Endgame Drills
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl">
          {(['openings', 'tactics', 'checkmates', 'endgames'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => selectCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer transition ${
                category === cat
                  ? 'gold-btn'
                  : 'text-slate-600 dark:text-slate-300 hover:text-amber-500'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-3">
          {filtered.map((lesson) => (
            <button
              key={lesson.id}
              type="button"
              onClick={() => {
                setActiveLesson(lesson);
                setFen(lesson.fen);
                setSelectedSq(null);
              }}
              className={`w-full glass-panel p-4 rounded-xl text-left transition cursor-pointer block ${
                activeLesson.id === lesson.id ? 'border-2 border-amber-400' : 'hover:border-amber-400'
              }`}
            >
              <div className="text-[11px] font-mono text-amber-700 dark:text-amber-400 uppercase">{lesson.category}</div>
              <div className="font-bold text-base text-slate-900 dark:text-slate-100 mt-0.5">{lesson.title}</div>
              <div className="text-xs font-mono text-emerald-600 dark:text-emerald-400 mt-1">{lesson.moves}</div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-7 glass-panel rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-lg text-slate-900 dark:text-amber-300">{activeLesson.title}</h2>
              <p className="text-xs font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">{activeLesson.moves}</p>
            </div>
            <button
              type="button"
              onClick={() => onPracticeFen(fen)}
              className="gold-btn px-4 py-2 rounded-xl text-xs uppercase cursor-pointer"
            >
              Practice vs AI
            </button>
          </div>

          <ChessBoard
            fen={fen}
            boardTheme={settings.boardTheme}
            pieceStyle={settings.pieceStyle}
            selectedSquare={selectedSq}
            legalTargets={legalMoves}
            showCoordinates={settings.showCoordinates}
            onSquareClick={handleSquareClick}
          />

          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-100 dark:bg-slate-900/80 p-3.5 rounded-xl border border-amber-500/20">
            {activeLesson.desc}
          </p>
        </div>
      </div>
    </div>
  );
};

/* ========================================================================= */
/* 3. OPENING EXPLORER VIEW                                                  */
/* ========================================================================= */
interface OpeningExplorerViewProps {
  settings: AppSettings;
  onPracticeFen: (fen: string) => void;
}

export const OpeningExplorerView: React.FC<OpeningExplorerViewProps> = ({
  settings,
  onPracticeFen,
}) => {
  const [sideFilter, setSideFilter] = useState<'All' | 'White' | 'Black'>('All');
  const [query, setQuery] = useState('');
  const [activeOpening, setActiveOpening] = useState(OPENING_EXPLORER_DATA[0]);
  const [fen, setFen] = useState(OPENING_EXPLORER_DATA[0].fen);
  const [selectedSq, setSelectedSq] = useState<string | null>(null);

  const visibleOpenings = OPENING_EXPLORER_DATA.filter((op) => {
    const matchSide = sideFilter === 'All' || op.side === sideFilter;
    const matchQuery =
      !query.trim() ||
      op.name.toLowerCase().includes(query.toLowerCase()) ||
      op.eco.toLowerCase().includes(query.toLowerCase());
    return matchSide && matchQuery;
  });

  const handleSquareClick = (sq: Square) => {
    const chess = new Chess(fen);
    if (selectedSq) {
      try {
        const mv = chess.move({ from: selectedSq, to: sq, promotion: 'q' });
        if (mv) {
          SoundFX.play('move', settings.sound);
          setFen(chess.fen());
          setSelectedSq(null);
          return;
        }
      } catch {
        // Ignore
      }
    }
    const pc = chess.get(sq);
    setSelectedSq(pc && pc.color === chess.turn() ? sq : null);
  };

  const legalMoves = selectedSq
    ? new Chess(fen).moves({ square: selectedSq as Square, verbose: true })
    : [];

  return (
    <div className="space-y-6">
      <div className="glass-panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold gold-gradient-text">
            Opening Explorer
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Browse ECO-classified openings, explore variations interactively, and launch into AI sparring
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ECO or opening..."
              className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-amber-500/25 text-xs"
            />
          </div>
          <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg">
            {(['All', 'White', 'Black'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSideFilter(s)}
                className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                  sideFilter === s ? 'gold-btn' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
          {visibleOpenings.map((op) => (
            <button
              key={op.id}
              type="button"
              onClick={() => {
                setActiveOpening(op);
                setFen(op.fen);
                setSelectedSq(null);
              }}
              className={`w-full glass-panel p-4 rounded-xl text-left transition cursor-pointer ${
                activeOpening.id === op.id ? 'border-2 border-amber-400' : 'hover:border-amber-400'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-amber-700 dark:text-amber-400 font-bold">ECO {op.eco} · {op.side}</span>
                <span className="text-slate-500 dark:text-slate-400">{op.style}</span>
              </div>
              <div className="font-bold text-base text-slate-900 dark:text-white mt-0.5">{op.name}</div>
              <div className="text-xs font-mono text-emerald-600 dark:text-emerald-400 mt-1">{op.moves}</div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-7 glass-panel rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-mono text-amber-700 dark:text-amber-400">
                ECO {activeOpening.eco} · {activeOpening.style}
              </div>
              <h2 className="font-bold text-xl text-slate-900 dark:text-white">{activeOpening.name}</h2>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setFen(activeOpening.fen)}
                className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 text-xs font-semibold cursor-pointer"
              >
                Reset Line
              </button>
              <button
                type="button"
                onClick={() => onPracticeFen(fen)}
                className="gold-btn px-4 py-2 rounded-xl text-xs uppercase cursor-pointer"
              >
                Practice vs AI
              </button>
            </div>
          </div>

          <ChessBoard
            fen={fen}
            boardTheme={settings.boardTheme}
            pieceStyle={settings.pieceStyle}
            selectedSquare={selectedSq}
            legalTargets={legalMoves}
            showCoordinates={settings.showCoordinates}
            onSquareClick={handleSquareClick}
          />

          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-100 dark:bg-slate-900/80 p-3.5 rounded-xl border border-amber-500/20">
            {activeOpening.summary}
          </p>
        </div>
      </div>
    </div>
  );
};

/* ========================================================================= */
/* 4. GAME ANALYSIS VIEW                                                     */
/* ========================================================================= */
interface AnalysisViewProps {
  settings: AppSettings;
  initialPgn: string;
  onCopyText: (text: string, msg: string) => void;
  onNotify: (msg: string) => void;
}

export const AnalysisView: React.FC<AnalysisViewProps> = ({
  settings,
  initialPgn,
  onCopyText,
  onNotify,
}) => {
  const [pgnInput, setPgnInput] = useState(initialPgn);
  const [historyMoves, setHistoryMoves] = useState<Move[]>(() => {
    if (!initialPgn) return [];
    const tmp = new Chess();
    try {
      tmp.loadPgn(initialPgn);
      return tmp.history({ verbose: true });
    } catch {
      return [];
    }
  });
  const [stepIdx, setStepIdx] = useState(0);
  const [fen, setFen] = useState(() => new Chess().fen());
  const [selectedSq, setSelectedSq] = useState<string | null>(null);
  const [bestMoveText, setBestMoveText] = useState('Click Analyze');
  const [scanRows, setScanRows] = useState<Array<{ label: string; tag: string; color: string; evalStr: string }>>([]);

  const chess = new Chess(fen);
  const cp = ChessAIEngine.evaluateBoard(chess);
  const pawns = (cp / 100).toFixed(1);
  const clamped = Math.max(-800, Math.min(800, cp));
  const whitePct = 50 + (clamped / 1600) * 84;

  const goToStep = (target: number) => {
    const tmp = new Chess();
    const bounded = Math.max(0, Math.min(historyMoves.length, target));
    for (let i = 0; i < bounded; i++) {
      tmp.move(historyMoves[i]);
    }
    setStepIdx(bounded);
    setFen(tmp.fen());
    setSelectedSq(null);
  };

  const handleImport = () => {
    const raw = pgnInput.trim();
    if (!raw) return;
    const tmp = new Chess();
    try {
      tmp.loadPgn(raw);
      const verbose = tmp.history({ verbose: true });
      if (verbose.length > 0) {
        setHistoryMoves(verbose);
        setStepIdx(0);
        setFen(new Chess().fen());
        onNotify(`Loaded ${verbose.length} moves from PGN`);
        return;
      }
    } catch {
      // Try FEN next
    }
    try {
      tmp.load(raw);
      setHistoryMoves([]);
      setStepIdx(0);
      setFen(tmp.fen());
      onNotify('Loaded FEN position');
    } catch {
      onNotify('Invalid PGN or FEN format');
    }
  };

  const runAnalysis = async () => {
    const best = await ChessAIEngine.computeBestMove(fen, 'advanced');
    setBestMoveText(best ? `${best.from.toUpperCase()} → ${best.to.toUpperCase()} (${best.san})` : 'Game Over');

    if (historyMoves.length === 0) {
      setScanRows([]);
      onNotify('Position evaluated');
      return;
    }

    const sim = new Chess();
    let prevEval = 0;
    const rows: Array<{ label: string; tag: string; color: string; evalStr: string }> = [];

    historyMoves.forEach((mv, idx) => {
      const mover = sim.turn();
      sim.move(mv);
      const newEval = ChessAIEngine.evaluateBoard(sim);
      const swing = mover === 'w' ? newEval - prevEval : prevEval - newEval;
      prevEval = newEval;

      let tag = 'Good';
      let color = 'text-emerald-600 dark:text-emerald-400';
      if (swing < -250) {
        tag = '?? Blunder';
        color = 'text-rose-600 dark:text-rose-400 font-bold';
      } else if (swing < -110) {
        tag = '? Mistake';
        color = 'text-amber-600 dark:text-amber-400 font-bold';
      } else if (swing > 120) {
        tag = '! Brilliant';
        color = 'text-sky-600 dark:text-sky-400 font-bold';
      }

      rows.push({
        label: `${Math.floor(idx / 2) + 1}${mover === 'w' ? '.' : '...'} ${mv.san}`,
        tag,
        color,
        evalStr: (newEval / 100).toFixed(1),
      });
    });

    setScanRows(rows);
    onNotify('Move quality scan complete');
  };

  const handleSquareClick = (sq: Square) => {
    const tmp = new Chess(fen);
    if (selectedSq) {
      try {
        const mv = tmp.move({ from: selectedSq, to: sq, promotion: 'q' });
        if (mv) {
          setFen(tmp.fen());
          setSelectedSq(null);
          return;
        }
      } catch {
        // Fall through
      }
    }
    const pc = tmp.get(sq);
    setSelectedSq(pc && pc.color === tmp.turn() ? sq : null);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 flex items-center justify-center gap-3">
        {/* Evaluation Bar */}
        <div className="w-8 h-[320px] sm:h-[460px] rounded-xl overflow-hidden border border-amber-500/40 bg-slate-950 flex flex-col justify-between relative shadow-lg shrink-0">
          <div className="bg-slate-900 w-full transition-all duration-300" style={{ height: `${100 - whitePct}%` }} />
          <div className="bg-slate-100 w-full transition-all duration-300" style={{ height: `${whitePct}%` }} />
          <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center font-mono text-[10px] font-extrabold bg-amber-400 text-slate-950 py-0.5 tabular-nums">
            {cp > 0 ? `+${pawns}` : pawns}
          </span>
        </div>

        <div className="flex-1">
          <ChessBoard
            fen={fen}
            boardTheme={settings.boardTheme}
            pieceStyle={settings.pieceStyle}
            selectedSquare={selectedSq}
            showCoordinates={settings.showCoordinates}
            onSquareClick={handleSquareClick}
          />
        </div>
      </div>

      <div className="lg:col-span-5 glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-amber-500/20 pb-3">
          <div>
            <h1 className="font-[family-name:var(--font-display)] text-xl font-bold gold-gradient-text">
              Game Analysis
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Centipawn Eval Bar, Best Move & Blunder Detector
            </p>
          </div>
          <button type="button" onClick={runAnalysis} className="gold-btn px-3.5 py-2 rounded-xl text-xs uppercase flex items-center gap-1 cursor-pointer">
            <Zap className="w-3.5 h-3.5" />
            <span>Analyze</span>
          </button>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-slate-900/90 border border-emerald-500/30 flex items-center justify-between">
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Engine Best Move</div>
            <div className="font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">{bestMoveText}</div>
          </div>
          <div className="text-right font-mono text-xs tabular-nums text-amber-700 dark:text-amber-300">
            Move {stepIdx}/{historyMoves.length}
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2">
          <button type="button" onClick={() => goToStep(0)} className="py-2 rounded-lg bg-slate-100 dark:bg-slate-900 border border-amber-500/20 text-xs font-bold cursor-pointer">|&lt; Start</button>
          <button type="button" onClick={() => goToStep(stepIdx - 1)} className="py-2 rounded-lg bg-slate-100 dark:bg-slate-900 border border-amber-500/20 text-xs font-bold cursor-pointer">&lt; Prev</button>
          <button type="button" onClick={() => goToStep(stepIdx + 1)} className="py-2 rounded-lg bg-slate-100 dark:bg-slate-900 border border-amber-500/20 text-xs font-bold cursor-pointer">Next &gt;</button>
          <button type="button" onClick={() => goToStep(historyMoves.length)} className="py-2 rounded-lg bg-slate-100 dark:bg-slate-900 border border-amber-500/20 text-xs font-bold cursor-pointer">End &gt;|</button>
        </div>

        <div className="h-44 overflow-y-auto bg-slate-50 dark:bg-slate-950/85 rounded-xl p-3 border border-amber-500/15 space-y-1.5 text-xs font-mono tabular-nums">
          {scanRows.length === 0 ? (
            <div className="text-slate-500">Paste a PGN or FEN below and click Analyze to scan every move.</div>
          ) : (
            scanRows.map((row, i) => (
              <div key={i} className="flex justify-between py-1 border-b border-amber-500/10">
                <span className="font-semibold">{row.label}</span>
                <span className={row.color}>{row.tag} ({row.evalStr})</span>
              </div>
            ))
          )}
        </div>

        <div className="space-y-2">
          <textarea
            rows={2}
            value={pgnInput}
            onChange={(e) => setPgnInput(e.target.value)}
            placeholder="Paste PGN or FEN string here..."
            className="w-full rounded-xl bg-slate-100 dark:bg-slate-950 border border-amber-500/30 p-2.5 text-xs font-mono"
          />
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={handleImport} className="py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 text-xs font-bold cursor-pointer">
              Import FEN / PGN
            </button>
            <button
              type="button"
              onClick={() => onCopyText(chess.pgn() || fen, 'PGN/FEN copied!')}
              className="py-2 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-800 dark:text-amber-300 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ========================================================================= */
/* 5. BEST MOVE & HINTS STUDIO                                               */
/* ========================================================================= */
interface BestMoveHintsViewProps {
  settings: AppSettings;
  activeGameFen: string;
  onNotify: (msg: string) => void;
}

export const BestMoveHintsView: React.FC<BestMoveHintsViewProps> = ({
  settings,
  activeGameFen,
  onNotify,
}) => {
  const [fen, setFen] = useState(activeGameFen);
  const [fenInput, setFenInput] = useState(activeGameFen);
  const [selectedSq, setSelectedSq] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<CandidateMove[]>(() =>
    ChessAIEngine.getTopCandidates(activeGameFen, 3)
  );

  const computeHints = (targetFen: string) => {
    const top = ChessAIEngine.getTopCandidates(targetFen, 3);
    setCandidates(top);
    if (top[0]) {
      onNotify(`Top recommendation: ${top[0].san} (${top[0].from.toUpperCase()} → ${top[0].to.toUpperCase()})`);
    }
  };

  const handleSquareClick = (sq: Square) => {
    const tmp = new Chess(fen);
    if (selectedSq) {
      try {
        const mv = tmp.move({ from: selectedSq, to: sq, promotion: 'q' });
        if (mv) {
          const nextFen = tmp.fen();
          setFen(nextFen);
          setFenInput(nextFen);
          setSelectedSq(null);
          setCandidates(ChessAIEngine.getTopCandidates(nextFen, 3));
          return;
        }
      } catch {
        // Ignore
      }
    }
    const pc = tmp.get(sq);
    setSelectedSq(pc && pc.color === tmp.turn() ? sq : null);
  };

  const topHint = candidates[0] ? { from: candidates[0].from, to: candidates[0].to } : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 flex flex-col items-center">
        <ChessBoard
          fen={fen}
          boardTheme={settings.boardTheme}
          pieceStyle={settings.pieceStyle}
          selectedSquare={selectedSq}
          hintMove={topHint}
          showCoordinates={settings.showCoordinates}
          onSquareClick={handleSquareClick}
        />
      </div>

      <div className="lg:col-span-5 glass-panel rounded-2xl p-5 space-y-4">
        <div className="border-b border-amber-500/20 pb-3">
          <h1 className="font-[family-name:var(--font-display)] text-xl font-bold gold-gradient-text">
            Best Move & Hints Studio
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Inspect the top 3 engine candidate moves from your live match or any custom FEN position.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => computeHints(fen)}
            className="gold-btn px-4 py-2 rounded-xl text-xs uppercase flex items-center gap-1.5 cursor-pointer"
          >
            <Lightbulb className="w-3.5 h-3.5" />
            <span>Find Best Moves</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setFen(activeGameFen);
              setFenInput(activeGameFen);
              computeHints(activeGameFen);
            }}
            className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-amber-500/30 text-xs font-semibold cursor-pointer"
          >
            Load Active Match
          </button>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-bold text-slate-500 dark:text-slate-400">Top Engine Candidates</div>
          {candidates.length === 0 ? (
            <div className="text-xs text-slate-500 p-3 rounded-xl bg-slate-100 dark:bg-slate-900">
              No legal moves available in this position.
            </div>
          ) : (
            candidates.map((c, idx) => (
              <button
                key={`${c.from}-${c.to}`}
                type="button"
                onClick={() => {
                  const tmp = new Chess(fen);
                  try {
                    tmp.move({ from: c.from, to: c.to, promotion: c.promotion || 'q' });
                    const nf = tmp.fen();
                    setFen(nf);
                    setFenInput(nf);
                    setCandidates(ChessAIEngine.getTopCandidates(nf, 3));
                  } catch {
                    // Ignore
                  }
                }}
                className={`w-full flex items-center justify-between p-3 rounded-xl border text-left cursor-pointer transition ${
                  idx === 0
                    ? 'bg-emerald-500/15 border-emerald-500/40'
                    : 'bg-slate-100/80 dark:bg-slate-900/80 border-amber-500/20 hover:border-amber-400'
                }`}
              >
                <div>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400 mr-2">#{idx + 1}</span>
                  <span className="font-mono font-bold text-sm text-slate-900 dark:text-white">{c.san}</span>
                  <span className="text-xs font-mono text-slate-500 ml-2">
                    ({c.from.toUpperCase()} → {c.to.toUpperCase()})
                  </span>
                </div>
                <span className="font-mono tabular-nums text-xs font-bold text-amber-700 dark:text-amber-300">
                  {c.scoreCp > 0 ? `+${(c.scoreCp / 100).toFixed(2)}` : (c.scoreCp / 100).toFixed(2)}
                </span>
              </button>
            ))
          )}
        </div>

        <div className="space-y-2 pt-2 border-t border-amber-500/15">
          <label className="block text-xs font-bold text-slate-500 dark:text-slate-400">Load Custom FEN</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={fenInput}
              onChange={(e) => setFenInput(e.target.value)}
              className="flex-1 p-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-amber-500/30 text-xs font-mono"
            />
            <button
              type="button"
              onClick={() => {
                try {
                  const test = new Chess(fenInput.trim());
                  setFen(test.fen());
                  computeHints(test.fen());
                } catch {
                  onNotify('Invalid FEN string');
                }
              }}
              className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 border border-amber-500/30 text-xs font-bold cursor-pointer"
            >
              Load
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

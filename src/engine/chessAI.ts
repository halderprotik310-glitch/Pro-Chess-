import { Chess, type Move, type PieceSymbol } from 'chess.js';
import type { AiDifficulty } from '../types/chess';

const PST: Record<PieceSymbol, number[][]> = {
  p: [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [50, 50, 50, 50, 50, 50, 50, 50],
    [10, 10, 20, 30, 30, 20, 10, 10],
    [5, 5, 10, 25, 25, 10, 5, 5],
    [0, 0, 0, 20, 20, 0, 0, 0],
    [5, -5, -10, 0, 0, -10, -5, 5],
    [5, 10, 10, -20, -20, 10, 10, 5],
    [0, 0, 0, 0, 0, 0, 0, 0],
  ],
  n: [
    [-50, -40, -30, -30, -30, -30, -40, -50],
    [-40, -20, 0, 0, 0, 0, -20, -40],
    [-30, 0, 10, 15, 15, 10, 0, -30],
    [-30, 5, 15, 20, 20, 15, 5, -30],
    [-30, 0, 15, 20, 20, 15, 0, -30],
    [-30, 5, 10, 15, 15, 10, 5, -30],
    [-40, -20, 0, 5, 5, 0, -20, -40],
    [-50, -40, -30, -30, -30, -30, -40, -50],
  ],
  b: [
    [-20, -10, -10, -10, -10, -10, -10, -20],
    [-10, 0, 0, 0, 0, 0, 0, -10],
    [-10, 0, 5, 10, 10, 5, 0, -10],
    [-10, 5, 5, 10, 10, 5, 5, -10],
    [-10, 0, 10, 10, 10, 10, 0, -10],
    [-10, 10, 10, 10, 10, 10, 10, -10],
    [-10, 5, 0, 0, 0, 0, 5, -10],
    [-20, -10, -10, -10, -10, -10, -10, -20],
  ],
  r: [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [5, 10, 10, 10, 10, 10, 10, 5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [0, 0, 0, 5, 5, 0, 0, 0],
  ],
  q: [
    [-20, -10, -10, -5, -5, -10, -10, -20],
    [-10, 0, 0, 0, 0, 0, 0, -10],
    [-10, 0, 5, 5, 5, 5, 0, -10],
    [-5, 0, 5, 5, 5, 5, 0, -5],
    [0, 0, 5, 5, 5, 5, 0, -5],
    [-10, 5, 5, 5, 5, 5, 0, -10],
    [-10, 0, 5, 0, 0, 0, 0, -10],
    [-20, -10, -10, -5, -5, -10, -10, -20],
  ],
  k: [
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-20, -30, -30, -40, -40, -30, -30, -20],
    [-10, -20, -20, -20, -20, -20, -20, -10],
    [20, 20, 0, 0, 0, 0, 20, 20],
    [20, 30, 10, 0, 0, 10, 30, 20],
  ],
};

const WEIGHTS: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

export interface CandidateMove {
  from: string;
  to: string;
  san: string;
  promotion?: string;
  scoreCp: number;
}

export const ChessAIEngine = {
  engineLabel: 'Grandmaster Alpha-Beta + PST Engine',

  evaluateBoard(chessInstance: Chess): number {
    if (chessInstance.isCheckmate()) {
      return chessInstance.turn() === 'w' ? -99999 : 99999;
    }
    if (
      chessInstance.isDraw() ||
      chessInstance.isStalemate() ||
      chessInstance.isThreefoldRepetition() ||
      chessInstance.isInsufficientMaterial()
    ) {
      return 0;
    }

    const board = chessInstance.board();
    let total = 0;

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        if (!piece) continue;
        const val = WEIGHTS[piece.type];
        const pstRow = piece.color === 'w' ? r : 7 - r;
        const posBonus = PST[piece.type][pstRow][c];
        total += piece.color === 'w' ? val + posBonus : -(val + posBonus);
      }
    }
    return total;
  },

  minimax(
    chessInstance: Chess,
    depth: number,
    alpha: number,
    beta: number,
    isMaximizing: boolean
  ): number {
    if (depth === 0 || chessInstance.isGameOver()) {
      return this.evaluateBoard(chessInstance);
    }

    const moves = chessInstance.moves({ verbose: true });
    moves.sort((a, b) => (b.captured ? 10 : 0) - (a.captured ? 10 : 0));

    if (isMaximizing) {
      let maxEval = -Infinity;
      for (let i = 0; i < moves.length; i++) {
        chessInstance.move(moves[i]);
        const ev = this.minimax(chessInstance, depth - 1, alpha, beta, false);
        chessInstance.undo();
        maxEval = Math.max(maxEval, ev);
        alpha = Math.max(alpha, ev);
        if (beta <= alpha) break;
      }
      return maxEval;
    } else {
      let minEval = Infinity;
      for (let i = 0; i < moves.length; i++) {
        chessInstance.move(moves[i]);
        const ev = this.minimax(chessInstance, depth - 1, alpha, beta, true);
        chessInstance.undo();
        minEval = Math.min(minEval, ev);
        beta = Math.min(beta, ev);
        if (beta <= alpha) break;
      }
      return minEval;
    }
  },

  async computeBestMove(
    fen: string,
    level: AiDifficulty = 'intermediate'
  ): Promise<Pick<Move, 'from' | 'to' | 'promotion' | 'san'> | null> {
    const tempChess = new Chess(fen);
    const legalMoves = tempChess.moves({ verbose: true });
    if (!legalMoves.length) return null;

    if (level === 'beginner' && Math.random() < 0.6) {
      const m = legalMoves[Math.floor(Math.random() * legalMoves.length)];
      return { from: m.from, to: m.to, promotion: m.promotion, san: m.san };
    }

    const depthByLevel: Record<AiDifficulty, number> = {
      beginner: 1,
      intermediate: 2,
      advanced: 3,
      expert: 3,
    };
    const searchDepth = depthByLevel[level] ?? 2;
    const isWhiteTurn = tempChess.turn() === 'w';
    let bestMove = legalMoves[0];
    let bestVal = isWhiteTurn ? -Infinity : Infinity;

    legalMoves.sort(() => Math.random() - 0.5);
    legalMoves.sort((a, b) => (b.captured ? 1 : 0) - (a.captured ? 1 : 0));

    for (let i = 0; i < legalMoves.length; i++) {
      const m = legalMoves[i];
      tempChess.move(m);
      const boardVal = this.minimax(tempChess, searchDepth - 1, -Infinity, Infinity, !isWhiteTurn);
      tempChess.undo();

      if (isWhiteTurn && boardVal > bestVal) {
        bestVal = boardVal;
        bestMove = m;
      } else if (!isWhiteTurn && boardVal < bestVal) {
        bestVal = boardVal;
        bestMove = m;
      }
    }

    return {
      from: bestMove.from,
      to: bestMove.to,
      promotion: bestMove.promotion,
      san: bestMove.san,
    };
  },

  getTopCandidates(fen: string, count = 3): CandidateMove[] {
    const tempChess = new Chess(fen);
    const legalMoves = tempChess.moves({ verbose: true });
    if (!legalMoves.length) return [];

    const isWhiteTurn = tempChess.turn() === 'w';
    const scored: CandidateMove[] = legalMoves.map((m) => {
      tempChess.move(m);
      const scoreCp = this.minimax(tempChess, 1, -Infinity, Infinity, !isWhiteTurn);
      tempChess.undo();
      return {
        from: m.from,
        to: m.to,
        san: m.san,
        promotion: m.promotion,
        scoreCp,
      };
    });

    scored.sort((a, b) => (isWhiteTurn ? b.scoreCp - a.scoreCp : a.scoreCp - b.scoreCp));
    return scored.slice(0, count);
  },
};

import React from 'react';
import { Chess, type Move, type Square } from 'chess.js';
import { BOARD_THEMES } from '../data/chessContent';
import type { BoardThemeId, PieceStyleId, PlayerColor } from '../types/chess';
import { ChessPieceSvg } from './ChessPieces';

interface ChessBoardProps {
  fen: string;
  orientation?: PlayerColor;
  boardTheme: BoardThemeId;
  pieceStyle: PieceStyleId;
  selectedSquare: string | null;
  legalTargets?: Move[];
  lastMove?: { from: string; to: string } | null;
  hintMove?: { from: string; to: string } | null;
  showCoordinates?: boolean;
  onSquareClick: (square: Square) => void;
  maxWidthClass?: string;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

export const ChessBoard: React.FC<ChessBoardProps> = ({
  fen,
  orientation = 'w',
  boardTheme,
  pieceStyle,
  selectedSquare,
  legalTargets = [],
  lastMove = null,
  hintMove = null,
  showCoordinates = true,
  onSquareClick,
  maxWidthClass = 'max-w-[min(92vw,540px)]',
}) => {
  const chess = new Chess(fen);
  const displayRanks = orientation === 'w' ? RANKS : [...RANKS].reverse();
  const displayFiles = orientation === 'w' ? FILES : [...FILES].reverse();

  const inCheck = chess.isCheck();
  const turnColor = chess.turn();
  const theme = BOARD_THEMES[boardTheme] || BOARD_THEMES.royal;

  const themeClass =
    boardTheme === 'wooden'
      ? 'board-theme-wooden'
      : boardTheme === 'marble'
        ? 'board-theme-marble'
        : '';

  return (
    <div
      className={`board-frame ${maxWidthClass} ${themeClass}`}
      style={{ background: theme.frame }}
    >
      <div className="chessboard-grid" role="grid" aria-label="Chessboard">
        {displayRanks.map((rank, rIdx) =>
          displayFiles.map((file, fIdx) => {
            const sqName = `${file}${rank}` as Square;
            const fileIdx = FILES.indexOf(file);
            const rankIdx = RANKS.indexOf(rank);
            const isLight = (fileIdx + rankIdx) % 2 === 0;

            const piece = chess.get(sqName);
            const isSelected = selectedSquare === sqName;
            const isLastMove = Boolean(lastMove && (lastMove.from === sqName || lastMove.to === sqName));
            const isHintFrom = Boolean(hintMove && hintMove.from === sqName);
            const isHintTo = Boolean(hintMove && hintMove.to === sqName);
            const isKingInCheck = Boolean(inCheck && piece && piece.type === 'k' && piece.color === turnColor);
            const legalMatch = legalTargets.find((m) => m.to === sqName);

            const squareClasses = [
              'sq',
              isLight ? 'light' : 'dark',
              isSelected ? 'selected' : '',
              isLastMove ? 'last-move' : '',
              isHintFrom ? 'hint-from' : '',
              isHintTo ? 'hint-to' : '',
              isKingInCheck ? 'in-check' : '',
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <div
                key={sqName}
                role="gridcell"
                aria-label={`Square ${sqName}${piece ? ` ${piece.color === 'w' ? 'White' : 'Black'} ${piece.type}` : ''}`}
                className={squareClasses}
                style={{
                  backgroundColor: isKingInCheck ? undefined : isLight ? theme.light : theme.dark,
                }}
                onClick={() => onSquareClick(sqName)}
              >
                {showCoordinates && fIdx === 0 && (
                  <span
                    className="pointer-events-none absolute top-0.5 left-1 z-10 font-mono text-[9px] font-bold opacity-80"
                    style={{ color: isLight ? theme.dark : theme.light }}
                  >
                    {rank}
                  </span>
                )}
                {showCoordinates && rIdx === 7 && (
                  <span
                    className="pointer-events-none absolute right-1 bottom-0.5 z-10 font-mono text-[9px] font-bold opacity-80"
                    style={{ color: isLight ? theme.dark : theme.light }}
                  >
                    {file}
                  </span>
                )}

                {legalMatch && (
                  <div className={piece ? 'legal-capture' : 'legal-dot'} />
                )}

                {piece && (
                  <ChessPieceSvg
                    color={piece.color}
                    type={piece.type}
                    styleId={pieceStyle}
                    className={`piece-svg ${isLastMove && lastMove?.to === sqName ? 'piece-move-pop' : ''}`}
                  />
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

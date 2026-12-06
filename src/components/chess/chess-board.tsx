// Tablero interactivo (solo navegador): arrastrar o tocar para mover, casillas posibles, última jugada, jaque y coronación.
import { useEffect, useMemo, useState } from "react";
import { Chess, type Square } from "chess.js";
import { Chessboard } from "react-chessboard";

export type BoardMove = { from: string; to: string; promotion?: "q" | "r" | "b" | "n" };
const PROMOTIONS = [["q", "Dama", "♛"], ["r", "Torre", "♜"], ["b", "Alfil", "♝"], ["n", "Caballo", "♞"]] as const;

export default function ChessBoard({ fen, orientation, side, lastMove, onMove }: {
  fen: string; orientation: "white" | "black";
  /** Color que puede mover ahora desde este tablero; null si solo se mira. */
  side: "w" | "b" | null;
  lastMove: { from: string; to: string } | null;
  onMove: (move: BoardMove) => void;
}) {
  // Posición mostrada de inmediato tras mover, hasta que el servidor confirme la jugada.
  const [pending, setPending] = useState<{ base: string; fen: string } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [promo, setPromo] = useState<{ from: string; to: string } | null>(null);
  useEffect(() => { setPending(null); setSelected(null); setPromo(null); }, [fen]);
  // Si el servidor no confirma en unos segundos (jugada rechazada), se vuelve a la posición real.
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => setPending(null), 6000);
    return () => clearTimeout(timer);
  }, [pending]);

  const shown = pending && pending.base === fen ? pending.fen : fen;
  const game = useMemo(() => new Chess(shown), [shown]);
  const canMove = side !== null && !pending && game.turn() === side;
  const targets = useMemo(() => (selected && canMove ? game.moves({ square: selected as Square, verbose: true }) : []), [selected, canMove, game]);

  const attempt = (from: string, to: string, promotion?: "q" | "r" | "b" | "n") => {
    if (!canMove) return false;
    const options = game.moves({ square: from as Square, verbose: true }).filter((m) => m.to === to);
    if (!options.length) return false;
    if (options.some((m) => m.promotion) && !promotion) { setPromo({ from, to }); setSelected(null); return false; }
    const next = new Chess(shown);
    try { next.move({ from, to, ...(promotion ? { promotion } : {}) }); } catch { return false; }
    setPending({ base: fen, fen: next.fen() }); setSelected(null); setPromo(null);
    onMove({ from, to, ...(promotion ? { promotion } : {}) });
    return true;
  };

  const styles: Record<string, React.CSSProperties> = {};
  if (lastMove && !pending) for (const sq of [lastMove.from, lastMove.to]) styles[sq] = { background: "color-mix(in oklab, var(--gold) 55%, transparent)" };
  if (selected) styles[selected] = { background: "color-mix(in oklab, var(--primary) 45%, transparent)" };
  for (const m of targets) {
    styles[m.to] = { ...styles[m.to], backgroundImage: m.captured ? "radial-gradient(circle, transparent 58%, rgba(15,30,70,.38) 60%)" : "radial-gradient(circle, rgba(15,30,70,.38) 22%, transparent 24%)" };
  }
  if (game.isCheck()) {
    const king = game.board().flat().find((p) => p && p.type === "k" && p.color === game.turn());
    if (king) styles[king.square] = { ...styles[king.square], backgroundImage: "radial-gradient(circle, rgba(220,40,40,.85) 0%, rgba(220,40,40,.25) 60%, transparent 75%)" };
  }

  return (
    <div className="relative mx-auto w-full max-w-[min(100%,calc(100dvh-15rem))] min-w-0 rounded-2xl bg-navy p-2 shadow-lift sm:p-3" data-testid="chess-board" data-turn={game.turn()} data-fen={shown}>
      <div className="overflow-hidden rounded-lg">
        <Chessboard options={{
          id: "campeonato", position: shown, boardOrientation: orientation, animationDurationInMs: 220,
          allowDragging: canMove, allowDrawingArrows: false,
          canDragPiece: ({ piece }) => canMove && piece.pieceType.startsWith(side ?? "x"),
          lightSquareStyle: { backgroundColor: "#e9eefb" }, darkSquareStyle: { backgroundColor: "#5a7bc4" },
          darkSquareNotationStyle: { color: "#e9eefb", fontWeight: 700 }, lightSquareNotationStyle: { color: "#5a7bc4", fontWeight: 700 },
          dropSquareStyle: { boxShadow: "inset 0 0 0 4px rgba(255,255,255,.85)" },
          squareStyles: styles,
          onPieceDrop: ({ sourceSquare, targetSquare }) => (targetSquare ? attempt(sourceSquare, targetSquare) : false),
          onSquareClick: ({ square, piece }) => {
            if (!canMove) return;
            if (selected && selected !== square && attempt(selected, square)) return;
            setSelected(piece && piece.pieceType.startsWith(side ?? "x") && selected !== square ? square : null);
          },
        }} />
      </div>
      {promo && (
        <div className="absolute inset-0 z-10 grid place-items-center rounded-2xl bg-navy/70 p-4" role="dialog" aria-label="Elegir pieza de coronación">
          <div className="rounded-2xl bg-card p-4 text-center shadow-lift">
            <p className="text-sm font-bold">¿Qué pieza quieres coronar?</p>
            <div className="mt-3 grid grid-cols-4 gap-2">
              {PROMOTIONS.map(([k, name, glyph]) => (
                <button key={k} type="button" onClick={() => attempt(promo.from, promo.to, k)} className="grid min-h-16 min-w-14 place-items-center rounded-xl border bg-background p-2 text-xs font-semibold hover:bg-accent">
                  <span className="text-3xl leading-none" aria-hidden="true">{glyph}</span>{name}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setPromo(null)} className="mt-3 min-h-11 px-3 text-sm font-semibold text-muted-foreground hover:text-foreground">Cancelar</button>
          </div>
        </div>
      )}
    </div>
  );
}

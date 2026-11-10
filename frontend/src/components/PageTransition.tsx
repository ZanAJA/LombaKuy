import "../page-transition.css";
import { useMemo } from "react";

export type TransitionPhase = "idle" | "cover" | "reveal";

function shuffle<T>(items: T[]) {
  for (let index = items.length - 1; index > 0; index--) {
    const swap = Math.floor(Math.random() * (index + 1));
    [items[index], items[swap]] = [items[swap], items[index]];
  }
  return items;
}

function makeColumns() {
  const bottomIndices = Array.from({ length: 36 }, (_, index) => index + 60);
  shuffle(bottomIndices);
  const openingOrder = new Map(bottomIndices.slice(0, 10).map((index, order) => [index, order]));
  const riseOrder = shuffle(Array.from({ length: 12 }, (_, index) => index));
  return Array.from({ length: 12 }, (_, column) => ({
    riseOrder: riseOrder[column],
    tiles: Array.from({ length: 8 }, (_, row) => ({ row, order: openingOrder.get(row * 12 + column) })),
  }));
}

export function PageTransition({ phase }: { phase: TransitionPhase }) {
  const columns = useMemo(makeColumns, []);
  if (phase === "idle") return null;
  return <div className={`page-transition page-transition-${phase}`} aria-hidden="true" data-transition-phase={phase}>
    <div className="page-transition-sheet">
      {columns.map((column, index) => <div key={index} className="page-transition-column" data-column={index} data-rise-order={column.riseOrder} style={{ animationDelay: `${624 + column.riseOrder * 40}ms` }}>
        {column.tiles.map((tile) => <span key={tile.row} data-row={tile.row} className={`page-transition-tile${tile.order === undefined ? "" : " page-transition-tile-opening"}`} style={tile.order === undefined ? undefined : { animationDelay: `${tile.order * 64}ms` }} />)}
      </div>)}
    </div>
  </div>;
}

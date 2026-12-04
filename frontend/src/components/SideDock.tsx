import { Crosshair } from "lucide-react";

interface SideDockProps {
  onToggleGrid?: () => void;
  gridActive?: boolean;
}

export function SideDock({ onToggleGrid, gridActive = false }: SideDockProps) {
  return (
    <aside
      className="hidden xl:flex fixed right-0 top-0 bottom-0 z-40 w-11 flex-col items-center justify-between py-6 border-l border-[var(--color-primary)]/20 bg-[var(--color-bg)]"
      aria-label="Kompekan display controls"
    >
      {/* Top Crosshair / Target Reticle */}
      <button
        type="button"
        onClick={onToggleGrid}
        className={`w-7 h-7 rounded flex items-center justify-center transition-colors ${
          gridActive
            ? "text-[var(--color-accent-blue)] bg-[var(--color-surface-soft)] border border-[var(--color-stroke)]"
            : "text-[var(--color-indigo)] hover:text-[var(--color-primary)] hover:bg-[var(--color-surface-soft)]"
        }`}
        title={gridActive ? "Disable blueprint grid" : "Enable blueprint grid lines"}
      >
        <Crosshair size={15} />
      </button>

      {/* Center Technical Dot Indicator */}
      <div className="flex flex-col items-center gap-2 py-4">
        <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-primary)]/20" />
        <span className="w-1 h-1 rounded-full bg-[var(--color-primary)]/30" />
        <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-primary)]/20" />
      </div>

      <span className="text-[9px] tracking-widest text-[var(--color-indigo)] [writing-mode:vertical-rl]" aria-hidden="true">KOMPEKAN / 2026</span>
    </aside>
  );
}

import { useId, useState, type ReactNode } from "react";

export function FilterSection({ title, defaultOpen = false, onReset, children }: {
  title: string; defaultOpen?: boolean; onReset?: () => void; children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return <div className="filter-section" data-open={open}>
    <button type="button" className="filter-section-toggle" aria-expanded={open}
      aria-controls={id} onClick={() => setOpen(value => !value)}>
      {title}<svg className="filter-section-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14"/><path className="filter-section-icon-v" d="M12 5v14"/></svg>
    </button>
    <div id={id} className="filter-section-content" inert={!open} aria-hidden={!open}>
      <div className="filter-section-inner">
        {onReset && <button type="button" className="catalog-text-button filter-section-reset" onClick={onReset}>Reset</button>}
        {children}
      </div>
    </div>
  </div>;
}

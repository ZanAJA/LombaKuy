import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

export function FilterSection({ title, defaultOpen = false, children }: {
  title: string; defaultOpen?: boolean; children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return <div className="filter-section" data-open={open}>
    <button type="button" className="filter-section-toggle" aria-expanded={open}
      aria-controls={id} onClick={() => setOpen(value => !value)}>
      {title}<ChevronDown size={16} aria-hidden="true" />
    </button>
    <div id={id} className="filter-section-content" inert={!open} aria-hidden={!open}>
      <div className="filter-section-inner">{children}</div>
    </div>
  </div>;
}

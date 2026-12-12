import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown } from "lucide-react";
import "./combo-box.css";

// pinned options stay at the top of the list and are never filtered out by the search text.
type Option<T extends string> = { value: T; label: string; logo?: string; keywords?: string; pinned?: boolean; icon?: ReactNode };
interface ComboBoxProps<T extends string> {
  label: string;
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
}

export function ComboBox<T extends string>({ label, value, options, onChange }: ComboBoxProps<T>) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const selected = options.find(option => option.value === value);
  const filtered = options.filter(option => option.pinned || `${option.label} ${option.keywords ?? ""}`.toLocaleLowerCase("id-ID").includes(query.toLocaleLowerCase("id-ID")));
  useEffect(() => {
    if (open && active >= 0) document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, open, id]);
  function close() { setOpen(false); setQuery(""); setActive(-1); }
  function choose(option: Option<T>) { onChange(option.value); close(); input.current?.focus(); }
  function show() { setQuery(""); setActive(-1); setOpen(true); }
  return <div className="lk-combo" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) close(); }}>
    <div className="lk-combo-control">
      {selected?.logo && <img className="lk-combo-logo" src={selected.logo} alt="" />}
      <input ref={input} role="combobox" aria-label={label} aria-expanded={open} aria-controls={`${id}-options`} aria-autocomplete="list" aria-activedescendant={open && active >= 0 && filtered[active] ? `${id}-${active}` : undefined}
        value={open ? query : selected?.label ?? ""} placeholder={selected?.label ?? label}
        onClick={() => { if (!open) show(); }}
        onChange={event => { setQuery(event.target.value); setOpen(true); setActive(-1); }}
        onKeyDown={event => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            if (!open) { show(); setActive(event.key === "ArrowDown" ? 0 : options.length - 1); }
            else setActive(current => filtered.length ? (current + (event.key === "ArrowDown" ? 1 : -1) + filtered.length) % filtered.length : -1);
          } else if (event.key === "Enter") {
            event.preventDefault();
            if (open && filtered[active]) choose(filtered[active]); else if (!open) show();
          } else if (event.key === "Escape") { event.preventDefault(); close(); }
        }} />
      <button type="button" tabIndex={-1} aria-label={`Pilihan ${label}`} aria-expanded={open} aria-controls={`${id}-options`} onMouseDown={event => event.preventDefault()} onClick={() => { input.current?.focus(); if (open) close(); else show(); }}><ChevronDown size={18} aria-hidden="true" className={open ? "is-open" : undefined}/></button>
    </div>
    {open && <div className="lk-combo-menu" id={`${id}-options`} role="listbox" aria-label={label} data-lenis-prevent>
      {filtered.map((option, index) => <div id={`${id}-${index}`} role="option" aria-selected={value === option.value} key={option.value} className={`lk-combo-option ${active === index ? "is-active" : ""}`} onMouseDown={event => event.preventDefault()} onMouseMove={() => setActive(index)} onClick={() => choose(option)}>
        <span className="lk-combo-option-label">{option.icon ?? (option.logo && <img className="lk-combo-logo" src={option.logo} alt="" loading="lazy" />)}<span>{option.label}</span></span>{value === option.value && <Check size={15} aria-hidden="true" />}
      </div>)}
      {!filtered.length && <div className="lk-combo-empty" role="status">Tidak ada pilihan.</div>}
    </div>}
  </div>;
}
export default ComboBox;

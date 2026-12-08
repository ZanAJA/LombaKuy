import { useEffect, useState } from "react";
import { workspaceRequest } from "../lib/workspace";
import type { DuplicateCandidate } from "../types";
import "./duplicate-warning.css";

export interface DuplicateQuery {
  title: string;
  organizer?: string;
  deadline?: string;
  sourceUrl?: string;
  registrationUrl?: string;
  excludeId?: string;
}

/** Checks, as the user types, whether the competition is already listed or waiting for review. */
export function DuplicateWarning({ query, onChange, compact }: { query: DuplicateQuery; onChange?: (items: DuplicateCandidate[]) => void; compact?: boolean }) {
  const [items, setItems] = useState<DuplicateCandidate[]>([]);
  const key = JSON.stringify(query);
  useEffect(() => {
    const value: DuplicateQuery = JSON.parse(key);
    if ((value.title || "").trim().length < 4 && !value.sourceUrl && !value.registrationUrl) { setItems([]); onChange?.([]); return; }
    let active = true;
    const timer = window.setTimeout(() => {
      workspaceRequest<DuplicateCandidate[]>("/competitions/duplicates", "POST", value)
        .then(result => { if (active) { setItems(result); onChange?.(result); } })
        .catch(() => { if (active) { setItems([]); onChange?.([]); } });
    }, 500);
    return () => { active = false; window.clearTimeout(timer); };
    // onChange is a callback from the parent; re-running on its identity would loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!items.length) return null;
  const likely = items.some(item => item.level === "likely");
  return <section className={`duplicate-warning${likely ? " likely" : ""}${compact ? " compact" : ""}`} role="status" aria-live="polite">
    <h3>{likely ? "Lomba ini sepertinya sudah ada" : "Mungkin sudah ada lomba yang sama"}</h3>
    <p className="workspace-note">{likely ? "Cek dulu supaya tidak tampil dua kali. Kalau ini edisi atau kategori yang berbeda, lanjutkan saja." : "Kami menemukan lomba yang mirip. Pastikan ini bukan lomba yang sama."}</p>
    <ul>{items.map((item, index) => <li key={item.id || `pending-${index}`}>
      <div>
        {item.openTarget && item.id ? <a href={`#/detail?competition=${encodeURIComponent(item.id)}`} target="_blank" rel="noopener noreferrer"><strong>{item.title}</strong></a> : <strong>{item.title}</strong>}
        <span className="duplicate-badge">{item.status === "pending" ? "Menunggu review" : "Sudah tayang"}</span>
        <p className="workspace-note">{[item.organizer, item.deadline].filter(Boolean).join(" · ")}</p>
        <p className="duplicate-reasons">{item.reasons.join(" · ")}</p>
      </div>
    </li>)}</ul>
  </section>;
}

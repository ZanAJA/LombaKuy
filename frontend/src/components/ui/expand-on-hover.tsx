import { useState, useEffect, useRef, type CSSProperties } from "react";
import type { Competition } from "../../types";
import "./expand-on-hover.css";

const samples = [
  ["Ide untuk esok.", "INOVASI", "IDE", "#e7e7e2", "#242424"],
  ["Bentuk perspektif baru.", "DESAIN", "RUPA", "#242424", "#f4f4ef"],
  ["Cerita yang berarti.", "MENULIS", "KATA", "#d1d3d3", "#202020"],
  ["Bangun kemungkinan.", "TEKNOLOGI", "CIPTA", "#f0eee9", "#242424"],
  ["Mulai dari rasa ingin tahu.", "SAINS", "TEMU", "#363b3c", "#f4f4ef"],
  ["Gagasan jadi gerakan.", "BISNIS", "AKSI", "#d7d5cf", "#202020"],
  ["Satu bingkai, banyak cerita.", "FOTOGRAFI", "LENSA", "#ececec", "#242424"],
  ["Suara untuk perubahan.", "DEBAT", "SUARA", "#303030", "#f4f4ef"],
  ["Ruang bagi imajinasi.", "SENI", "KARYA", "#dfdfda", "#242424"],
  ["Langkah kecil, dampak besar.", "SOSIAL", "DAMPAK", "#eeeeea", "#202020"],
];
type Poster = { id: string; title: string; organizer?: string; status?: string; src?: string; sample?: number };
const PAGE_SIZE = 10;
function SamplePoster({ index, active }: { index: number; active: boolean }) {
  const sample = samples[index];
  return <svg viewBox="0 0 360 480" preserveAspectRatio={active ? "xMidYMid meet" : "xMidYMid slice"} className="competition-sample-art" aria-hidden="true" style={{ background: sample[3], color: sample[4] }}>
    <rect width="360" height="480" fill={sample[3]}/>
    <text x="28" y="124" fill="currentColor" fontSize="68" fontFamily="Patrick Hand, sans-serif">{sample[2]}</text>
    <g fill="none" stroke="currentColor" strokeWidth="2" transform={`translate(180 265) rotate(${index * 17})`}>
      {Array.from({ length: 7 }, (_, i) => index % 3 === 0
        ? <ellipse key={i} rx={36 + i * 12} ry="96" transform={`rotate(${i * 25})`}/>
        : index % 3 === 1
          ? <rect key={i} x={-84 + i * 9} y={-84 + i * 9} width={168 - i * 18} height={168 - i * 18} transform={`rotate(${i * 9})`}/>
          : <circle key={i} cx={-36 + i * 12} cy="0" r={70 + (i % 2) * 14}/>)}
    </g>
    <text x="28" y="414" fill="currentColor" fontSize="18" fontFamily="Nunito, sans-serif" letterSpacing="3">{sample[1]}</text>
    <text x="28" y="448" fill="currentColor" fontSize="12" fontFamily="Nunito, sans-serif">Eksplorasi visual · Bukan lomba aktif</text>
  </svg>;
}
export function CompetitionPosterGallery({ competitions, onSelect }: { competitions: Competition[]; onSelect: (id: string) => void }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [failed, setFailed] = useState<Set<string>>(() => new Set());
  const [imageRatios, setImageRatios] = useState<Record<string, number>>({});
  const seen = new Set<string>();
  const real: Poster[] = competitions.filter(item => {
    const src = item.posterImage?.trim();
    if (!src || seen.has(src) || failed.has(src)) return false;
    seen.add(src); return true;
  }).map(item => ({ id: item.id, title: item.title, organizer: item.organizer, status: item.status, src: item.posterImage!.trim() }));
  const pages = Math.max(1, Math.ceil(real.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages - 1);
  const batch = real.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);
  const fillers: Poster[] = samples.slice(0, PAGE_SIZE - batch.length).map((sample, i) => ({ id: `sample-${i}`, title: sample[0], sample: i }));
  const left = Math.floor(fillers.length / 2);
  const items = [...fillers.slice(0, left), ...batch, ...fillers.slice(left)];
  const active = items.find(item => item.id === activeId) ?? items[Math.floor((PAGE_SIZE - 1) / 2)];
  useEffect(() => {
    const track = trackRef.current;
    if (!track || !window.matchMedia("(max-width: 640px)").matches) return;
    const timer = window.setTimeout(() => {
      const panel = track.querySelector<HTMLElement>('[data-active="true"]');
      if (panel) track.scrollTo({ left: panel.offsetLeft - track.offsetLeft - (track.clientWidth - panel.clientWidth) / 2, behavior: "instant" });
    }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 360);
    return () => window.clearTimeout(timer);
  }, [active.id]);
  return <div className="competition-expand" role="region" aria-label="Pilihan poster kompetisi">
    <div className="competition-expand-track" ref={trackRef}>
      {items.map((item, index) => <button key={item.id} type="button" className="competition-expand-poster" data-active={active.id === item.id}
        style={{ "--panel-weight": active.id === item.id ? 3.4 : 1, "--poster-ratio": item.src ? imageRatios[item.src] ?? 0.75 : 0.75 } as CSSProperties}
        aria-label={`Pratinjau ${item.sample !== undefined ? "contoh poster: " : ""}${item.title}`} aria-pressed={active.id === item.id}
        onPointerEnter={event => { if (event.pointerType === "mouse") setActiveId(item.id); }}
        onFocus={() => setActiveId(item.id)} onClick={() => setActiveId(item.id)}
        onKeyDown={event => {
          const next = event.key === "ArrowRight" ? (index + 1) % items.length : event.key === "ArrowLeft" ? (index + items.length - 1) % items.length : event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : -1;
          if (next < 0) return;
          event.preventDefault(); (event.currentTarget.parentElement?.children[next] as HTMLButtonElement)?.focus();
        }}>
        <span className="competition-expand-art">{item.sample !== undefined ? <SamplePoster index={item.sample} active={active.id === item.id}/> : <img src={item.src} alt={`Poster ${item.title}`} loading="lazy" draggable={false} onLoad={event => { const img = event.currentTarget; if (img.naturalHeight > 0) setImageRatios(previous => ({ ...previous, [item.src!]: img.naturalWidth / img.naturalHeight })); }} onError={() => setFailed(previous => new Set(previous).add(item.src!))}/>}</span>
      </button>)}
    </div>
    <div className="competition-expand-caption" aria-hidden={active.sample !== undefined ? true : undefined}>
      {active.sample === undefined && <>
      <div><span className="competition-expand-kind">{active.status?.startsWith("Arsip") ? "ARSIP KOMPETISI" : "PILIHAN KOMPETISI"}</span><h3>{active.title}</h3><p>{active.organizer || "Penyelenggara belum diketahui"}</p></div>
      <button type="button" className="competition-expand-detail" onClick={() => onSelect(active.id)}>Lihat detail</button>
      </>}
    </div>
    {pages > 1 && <nav className="competition-expand-pages" aria-label="Halaman poster">{Array.from({ length: pages }, (_, index) => <button key={index} type="button" aria-current={currentPage === index ? "page" : undefined} onClick={() => { setPage(index); setActiveId(null); }}>Halaman {index + 1}</button>)}</nav>}
  </div>;
}


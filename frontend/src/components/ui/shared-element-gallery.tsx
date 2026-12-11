import { useEffect, useRef, useState, useId, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { Bookmark, CalendarDays, FileText, Globe, Lightbulb, MapPin, Shuffle, X } from "lucide-react";
import type { Competition } from "../../types";
import { PosterAiChat } from "./poster-ai-chat";
import "./shared-element-gallery.css";

// Online/offline label read from the catalog's own format text; nothing is guessed beyond those words.
type Mode = "online" | "offline" | "hybrid" | "unknown";
const modeLabels: Record<Mode, string> = { online: "Online", offline: "Offline", hybrid: "Hybrid", unknown: "Format belum pasti" };
function competitionMode(format = ""): Mode {
  const text = format.toLowerCase();
  if (/hybrid|hibrida/.test(text)) return "hybrid";
  const online = /daring|online/.test(text);
  const offline = /luring|offline|tatap muka|\bdi [a-z]/.test(text);
  if (online && offline) return "hybrid";
  if (offline) return "offline";
  if (online) return "online";
  return "unknown";
}
const ModeIcon = ({ mode }: { mode: Mode }) => mode === "online" ? <Globe size={14} aria-hidden="true"/> : mode === "offline" ? <MapPin size={14} aria-hidden="true"/> : mode === "hybrid" ? <Shuffle size={14} aria-hidden="true"/> : null;

// Cards show only the campus behind a competition; the full organizer stays in the opened view.
const CAMPUS_NAME = /\b(?:Universitas|Institut|Politeknik|Poltekkes|Sekolah Tinggi)(?:\s+[A-Z][\w.-]*)+/;
const CAMPUS_ABBR = /\b(?:IISIP|ITB|ITS|IPB|UGM|UI|UNY|UNS|UNAIR|UPI|Unpad|Unpar|UAD|USU|UNDIP|UB)\b(?:\s+(?:Jakarta|Bandung|Bogor|Yogyakarta|Surabaya|Malang))?/g;
function campusOf(organizer = ""): string {
  const full = organizer.match(CAMPUS_NAME)?.[0];
  if (full) return full;
  const short = [...new Set(organizer.match(CAMPUS_ABBR) || [])];
  return short.length ? short.join(", ") : organizer || "Penyelenggara belum diketahui";
}


interface DialogProps {
  /** The competition to show; null keeps the dialog closed. */
  competition: Competition | null;
  onClose: () => void;
  saved: string[];
  onSave: (id: string) => void;
  onFindTeam?: (id: string) => void;
  /** Shared-element id of the tile the poster flies from; without it the dialog simply fades in. */
  layoutIdFor?: (id: string) => string;
  /** Called after the closing animation, e.g. to return focus to the clicked tile. */
  onClosed?: () => void;
}

// The competition dialog (poster + Ringkasan / Tanya AI tabs), shared by Jelajahi and the home page.
export function CompetitionDialog({ competition: selected, onClose: close, saved, onSave, onFindTeam, layoutIdFor, onClosed }: DialogProps) {
  const [tab, setTab] = useState<"summary" | "ai">("summary");
  const [failed, setFailed] = useState<Set<string>>(() => new Set());
  const dialog = useRef<HTMLDialogElement>(null);
  const reduced = useReducedMotion();
  const transition = reduced ? { duration: 0 } : { duration: .52, ease: [.22, 1, .36, 1] as const };
  const reveal = reduced ? { duration: 0 } : { duration: .3, delay: .2, ease: [.22, 1, .36, 1] as const };
  const layoutId = (id: string) => layoutIdFor ? layoutIdFor(id) : undefined;
  // Each opening starts on the poster summary.
  const [openedId, setOpenedId] = useState<string | null>(null);
  if (selected && selected.id !== openedId) { setOpenedId(selected.id); setTab("summary"); }
  useEffect(() => {
    if (!selected) return;
    dialog.current?.showModal();
    // Lock scrolling without the page jumping sideways when the scrollbar disappears,
    // so the poster flies back to exactly where its tile still is.
    const body = document.body.style;
    const previous = { overflow: body.overflow, paddingRight: body.paddingRight };
    const gutter = window.innerWidth - document.documentElement.clientWidth;
    body.overflow = "hidden";
    if (gutter > 0) body.paddingRight = `${gutter}px`;
    return () => { body.overflow = previous.overflow; body.paddingRight = previous.paddingRight; };
  }, [selected]);
  const hasPoster = (item: Competition) => !!item.posterImage && !failed.has(item.posterImage);
  return createPortal(<AnimatePresence onExitComplete={() => { setOpenedId(null); onClosed?.(); }}>
      {/* The dim + blur lives on its own layer so it fades in and out with the poster instead of snapping. */}
      {selected && <motion.div key="poster-scrim" className="poster-gallery-scrim" aria-hidden="true"
        initial={{ backgroundColor: "rgba(0,0,0,0)", backdropFilter: "blur(0px)" }}
        animate={{ backgroundColor: "rgba(0,0,0,0.78)", backdropFilter: "blur(10px)", transition: reduced ? { duration: 0 } : { duration: .42, ease: [.22, 1, .36, 1] } }}
        exit={{ backgroundColor: "rgba(0,0,0,0)", backdropFilter: "blur(0px)", transition: reduced ? { duration: 0 } : { duration: .46, ease: [.4, 0, .2, 1] } }}/>}
      {selected && <motion.dialog ref={dialog} key="poster-dialog" className="poster-gallery-dialog" aria-labelledby="poster-gallery-title"
        onCancel={event => { event.preventDefault(); close(); }} onClick={event => { if (event.target === event.currentTarget) close(); }}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: reduced ? 0 : .18 } }} transition={{ duration: reduced ? 0 : .26, ease: [.22, 1, .36, 1] }}>
        <div className="poster-gallery-expanded">
          {hasPoster(selected) ? <motion.img layoutId={reduced ? undefined : layoutId(selected.id)} src={selected.posterImage} alt={`Poster ${selected.title}`} draggable={false} onError={() => setFailed(current => new Set(current).add(selected.posterImage!))}
            transition={transition} drag={reduced ? false : "y"} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={.45}
            onDragEnd={(_, info) => { if (Math.abs(info.offset.y) > 100 || Math.abs(info.velocity.y) > 500) close(); }}/>
            : <motion.div layoutId={reduced ? undefined : layoutId(selected.id)} transition={transition} className="competition-gallery-placeholder large" aria-hidden="true"><span>Poster belum tersedia</span><strong>{selected.title}</strong></motion.div>}
          <motion.div className="poster-gallery-info" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={reveal}>
            <div className="poster-gallery-bar">
              <div className="poster-gallery-tabs" role="tablist" aria-label="Isi detail lomba"
                onKeyDown={event => {
                  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                  event.preventDefault();
                  const next = tab === "summary" ? "ai" : "summary";
                  setTab(next);
                  document.getElementById(`poster-tab-${next}`)?.focus();
                }}>
                <button type="button" role="tab" id="poster-tab-summary" aria-selected={tab === "summary"} aria-controls="poster-panel-summary" tabIndex={tab === "summary" ? 0 : -1} onClick={() => setTab("summary")}><FileText size={18} aria-hidden="true"/>Ringkasan</button>
                <button type="button" role="tab" id="poster-tab-ai" data-tab="ai" aria-selected={tab === "ai"} aria-controls="poster-panel-ai" tabIndex={tab === "ai" ? 0 : -1} onClick={() => setTab("ai")}><Lightbulb size={18} aria-hidden="true"/>Tanya AI</button>
              </div>
              <button type="button" autoFocus className="poster-gallery-close" onClick={close} aria-label="Tutup poster"><X size={20}/></button>
            </div>
            {tab === "summary" ? <div className="poster-gallery-panel poster-gallery-summary" role="tabpanel" id="poster-panel-summary" aria-labelledby="poster-tab-summary">
              <div className="poster-gallery-scroll">
                <h2 id="poster-gallery-title">{selected.title}</h2>
                <p className="poster-gallery-byline"><span title={selected.organizer || undefined}>{campusOf(selected.organizer)}</span><span className="competition-gallery-mode" data-mode={competitionMode(selected.format)}><ModeIcon mode={competitionMode(selected.format)}/>{modeLabels[competitionMode(selected.format)]}</span></p>
                <dl className="poster-gallery-facts"><div><dt>Deadline</dt><dd>{selected.deadline || "Belum diketahui"}</dd></div>
              <div><dt>Anggota</dt><dd>{selected.teamMin > 0 ? `${selected.teamMin}–${selected.teamMax} orang` : "Belum diketahui"}</dd></div>
              <div><dt>Biaya</dt><dd>{selected.fee || "Belum diketahui"}</dd></div>
            </dl>
                {selected.description && <p className="poster-gallery-description">{selected.description}</p>}
              </div>
              <div className="poster-gallery-foot">
                <div className="poster-gallery-actions">
                  {onFindTeam && <button type="button" className="poster-gallery-primary" onClick={() => { close(); onFindTeam(selected.id); }}>Cari tim</button>}
                  <button type="button" className="poster-gallery-save" aria-pressed={saved.includes(selected.id)} onClick={() => onSave(selected.id)}><Bookmark size={18} fill={saved.includes(selected.id) ? "currentColor" : "none"}/>{saved.includes(selected.id) ? "Tersimpan" : "Simpan"}</button>
                </div>
              </div>
            </div>
            : <div className="poster-gallery-panel" role="tabpanel" id="poster-panel-ai" aria-labelledby="poster-tab-ai">
              <h2 id="poster-gallery-title" className="sr-only">{selected.title}</h2>
              <PosterAiChat key={selected.id} competitionId={selected.id}/>
            </div>}
          </motion.div>
        </div>
      </motion.dialog>}
    </AnimatePresence>, document.body);
}

interface GalleryProps {
  competitions: Competition[];
  saved: string[];
  onSave: (id: string) => void;
  /** Kept for callers; the dialog no longer links to the full detail page. */
  onOpen?: (id: string) => void;
  onFindTeam?: (id: string) => void;
}

export function SharedElementGallery({ competitions, saved, onSave, onFindTeam }: GalleryProps) {
  // A fresh scope per mount: when filters re-mount the grid, posters must not fly in from their old positions.
  const scope = useId();
  const [selected, setSelected] = useState<Competition | null>(null);
  const [failed, setFailed] = useState<Set<string>>(() => new Set());
  const trigger = useRef<HTMLButtonElement | null>(null);
  const reduced = useReducedMotion();
  // Same feel as the "poster terbang" demo: a 0.52s ease-out flight, then the details fade in.
  const transition = reduced ? { duration: 0 } : { duration: .52, ease: [.22, 1, .36, 1] as const };
  const hasPoster = (item: Competition) => !!item.posterImage && !failed.has(item.posterImage);
  return <LayoutGroup id={`competition-gallery-${scope}`}>
    <div className="competition-gallery">
      {competitions.map((item, index) => <motion.button key={item.id} type="button" className="competition-gallery-tile" style={{ "--tile-i": index } as CSSProperties}
        aria-label={`Lihat ringkasan ${item.title}`} aria-haspopup="dialog"
        onClick={event => { trigger.current = event.currentTarget; setSelected(item); }}
        whileHover={reduced ? undefined : { scale: .98 }} whileTap={reduced ? undefined : { scale: .96 }} transition={{ duration: .2 }}>
        {hasPoster(item) ? <motion.img layoutId={reduced ? undefined : `poster-${scope}-${item.id}`} src={item.posterImage} alt=""
          loading="lazy" draggable={false} transition={transition}
          onError={() => setFailed(current => new Set(current).add(item.posterImage!))}/>
          : <motion.span layoutId={reduced ? undefined : `poster-${scope}-${item.id}`} transition={transition} className="competition-gallery-placeholder" aria-hidden="true"><span>{item.organizer || "Penyelenggara belum diketahui"}</span><strong>{item.title}</strong></motion.span>}
        <span className="competition-gallery-caption">
          <span className="competition-gallery-title">{item.title}</span>
          <span className="competition-gallery-organizer" title={item.organizer || undefined}>{campusOf(item.organizer)}</span>
          <span className="competition-gallery-meta">
            <span className="competition-gallery-mode" data-mode={competitionMode(item.format)}><ModeIcon mode={competitionMode(item.format)}/>{modeLabels[competitionMode(item.format)]}</span>
            <span className="competition-gallery-deadline"><CalendarDays size={14} aria-hidden="true"/><span><span className="sr-only">Deadline </span>{item.deadline || "Belum diketahui"}</span></span>
          </span>
        </span>
      </motion.button>)}
    </div>
    <CompetitionDialog competition={selected} onClose={() => setSelected(null)} saved={saved} onSave={onSave} onFindTeam={onFindTeam}
      layoutIdFor={id => `poster-${scope}-${id}`} onClosed={() => trigger.current?.focus({ preventScroll: true })}/>
  </LayoutGroup>;
}

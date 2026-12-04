import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { Bookmark, CalendarDays, Globe, MapPin, Shuffle, X } from "lucide-react";
import type { Competition } from "../../types";
import "./shared-element-gallery.css";

const statusLabels: Record<string, string> = {
  open: "Sedang berlangsung", upcoming: "Akan datang", closed: "Selesai", unknown: "Belum pasti",
};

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

interface GalleryProps {
  competitions: Competition[];
  saved: string[];
  onSave: (id: string) => void;
  onOpen: (id: string) => void;
  onFindTeam?: (id: string) => void;
}

export function SharedElementGallery({ competitions, saved, onSave, onOpen, onFindTeam }: GalleryProps) {
  const [selected, setSelected] = useState<Competition | null>(null);
  const [failed, setFailed] = useState<Set<string>>(() => new Set());
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const reduced = useReducedMotion();
  // Same feel as the "poster terbang" demo: a 0.52s ease-out flight, then the details fade in.
  const transition = reduced ? { duration: 0 } : { duration: .52, ease: [.22, 1, .36, 1] as const };
  const reveal = reduced ? { duration: 0 } : { duration: .3, delay: .2, ease: [.22, 1, .36, 1] as const };
  const close = () => setSelected(null);
  useEffect(() => {
    if (!selected) return;
    dialog.current?.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [selected]);
  const hasPoster = (item: Competition) => !!item.posterImage && !failed.has(item.posterImage);
  return <LayoutGroup id="competition-gallery">
    <div className="competition-gallery">
      {competitions.map(item => <motion.button key={item.id} type="button" className="competition-gallery-tile"
        aria-label={`Lihat ringkasan ${item.title}`} aria-haspopup="dialog"
        onClick={event => { trigger.current = event.currentTarget; setSelected(item); }}
        whileHover={reduced ? undefined : { scale: .98 }} whileTap={reduced ? undefined : { scale: .96 }} transition={{ duration: .2 }}>
        {hasPoster(item) ? <motion.img layoutId={reduced ? undefined : `poster-${item.id}`} src={item.posterImage} alt=""
          loading="lazy" draggable={false} transition={transition}
          onError={() => setFailed(current => new Set(current).add(item.posterImage!))}/>
          : <motion.span layoutId={reduced ? undefined : `poster-${item.id}`} transition={transition} className="competition-gallery-placeholder" aria-hidden="true"><span>{item.organizer || "Penyelenggara belum diketahui"}</span><strong>{item.title}</strong></motion.span>}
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
    {createPortal(<AnimatePresence onExitComplete={() => trigger.current?.focus()}>
      {selected && <motion.dialog ref={dialog} key="poster-dialog" className="poster-gallery-dialog" aria-labelledby="poster-gallery-title"
        onCancel={event => { event.preventDefault(); close(); }} onClick={event => { if (event.target === event.currentTarget) close(); }}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : .2 }}>
        <button type="button" autoFocus className="poster-gallery-close" onClick={close} aria-label="Tutup poster"><X size={22}/></button>
        <div className="poster-gallery-expanded">
          {hasPoster(selected) ? <motion.img layoutId={reduced ? undefined : `poster-${selected.id}`} src={selected.posterImage} alt={`Poster ${selected.title}`} draggable={false}
            transition={transition} drag={reduced ? false : "y"} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={.45}
            onDragEnd={(_, info) => { if (Math.abs(info.offset.y) > 100 || Math.abs(info.velocity.y) > 500) close(); }}/>
            : <motion.div layoutId={reduced ? undefined : `poster-${selected.id}`} transition={transition} className="competition-gallery-placeholder large" aria-hidden="true"><span>Poster belum tersedia</span><strong>{selected.title}</strong></motion.div>}
          <motion.div className="poster-gallery-info" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={reveal}>
            <p className="poster-gallery-organizer">{selected.organizer || "Penyelenggara belum diketahui"} · {statusLabels[selected.registrationState || "unknown"]}</p>
            <h2 id="poster-gallery-title">{selected.title}</h2>
            <dl className="poster-gallery-facts"><div><dt>Deadline</dt><dd>{selected.deadline || "Belum diketahui"}</dd></div>
              <div><dt>Anggota</dt><dd>{selected.teamMin > 0 ? `${selected.teamMin}–${selected.teamMax} orang` : "Belum diketahui"}</dd></div>
              <div><dt>Biaya</dt><dd>{selected.fee || "Belum diketahui"}</dd></div>
            </dl>
            {selected.description && <p className="poster-gallery-description">{selected.description}</p>}
            <p className="poster-gallery-rule">{selected.universityPolicy === "same_university" ? "Wajib satu kampus" : selected.universityPolicy === "cross_university" ? "Boleh lintas kampus" : "Aturan kampus belum jelas"}</p>
            <div className="poster-gallery-actions">
              {onFindTeam && <button type="button" className="poster-gallery-primary" onClick={() => { close(); onFindTeam(selected.id); }}>Cari tim</button>}
              <button type="button" className="poster-gallery-save" aria-pressed={saved.includes(selected.id)} onClick={() => onSave(selected.id)}><Bookmark size={18} fill={saved.includes(selected.id) ? "currentColor" : "none"}/>{saved.includes(selected.id) ? "Tersimpan" : "Simpan"}</button>
            </div>
            <p className="poster-gallery-links"><button type="button" onClick={() => { close(); onOpen(selected.id); }}>Lihat detail lengkap</button>{selected.officialLink && <a href={selected.officialLink} target="_blank" rel="noreferrer">Sumber resmi</a>}</p>
          </motion.div>
        </div>
      </motion.dialog>}
    </AnimatePresence>, document.body)}
  </LayoutGroup>;
}

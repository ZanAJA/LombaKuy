import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { Bookmark, X } from "lucide-react";
import type { Competition } from "../../types";
import "./shared-element-gallery.css";

interface GalleryProps {
  competitions: Competition[];
  saved: string[];
  onSave: (id: string) => void;
  onOpen: (id: string) => void;
}

export function SharedElementGallery({ competitions, saved, onSave, onOpen }: GalleryProps) {
  const [selected, setSelected] = useState<Competition | null>(null);
  const [failed, setFailed] = useState<Set<string>>(() => new Set());
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const reduced = useReducedMotion();
  const transition = reduced ? { duration: 0 } : { type: "spring" as const, stiffness: 350, damping: 35, mass: 1 };
  const close = () => setSelected(null);
  useEffect(() => {
    if (!selected) return;
    dialog.current?.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [selected]);
  const posters = competitions.filter(item => item.posterImage && !failed.has(item.posterImage));
  return <LayoutGroup id="competition-gallery">
    <div className="competition-gallery">
      {posters.map(item => <motion.button key={item.id} type="button" className="competition-gallery-tile"
        aria-label={`Buka poster ${item.title}`} aria-haspopup="dialog"
        onClick={event => { trigger.current = event.currentTarget; setSelected(item); }}
        whileHover={reduced ? undefined : { scale: .98 }} whileTap={reduced ? undefined : { scale: .96 }} transition={transition}>
        <motion.img layoutId={reduced ? undefined : `poster-${item.id}`} src={item.posterImage} alt={`Poster ${item.title}`}
          loading="lazy" draggable={false} transition={transition}
          onError={() => setFailed(current => new Set(current).add(item.posterImage!))}/>
      </motion.button>)}
    </div>
    {!posters.length && <p className="workspace-note">Belum ada poster yang dapat ditampilkan untuk pilihan ini.</p>}
    {createPortal(<AnimatePresence onExitComplete={() => trigger.current?.focus()}>
      {selected && <motion.dialog ref={dialog} key="poster-dialog" className="poster-gallery-dialog" aria-labelledby="poster-gallery-title"
        onCancel={event => { event.preventDefault(); close(); }} onClick={event => { if (event.target === event.currentTarget) close(); }}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : .2 }}>
        <button type="button" autoFocus className="poster-gallery-close" onClick={close} aria-label="Tutup poster"><X size={22}/></button>
        <div className="poster-gallery-expanded">
          <motion.img layoutId={reduced ? undefined : `poster-${selected.id}`} src={selected.posterImage} alt={`Poster ${selected.title}`} draggable={false}
            transition={transition} drag={reduced ? false : "y"} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={.45}
            onDragEnd={(_, info) => { if (Math.abs(info.offset.y) > 100 || Math.abs(info.velocity.y) > 500) close(); }}/>
          <div className="poster-gallery-info">
            <h2 id="poster-gallery-title">{selected.title}</h2>
            <p>{selected.organizer}</p>
            <dl><div><dt>Batas daftar</dt><dd>{selected.deadline || "Belum diketahui"}</dd></div>
              <div><dt>Status</dt><dd>{selected.status || "Belum diketahui"}</dd></div>
              <div><dt>Anggota tim</dt><dd>{selected.teamMin > 0 ? `${selected.teamMin}–${selected.teamMax} orang` : "Belum diketahui"}</dd></div>
              <div><dt>Aturan kampus</dt><dd>{selected.universityPolicy === "same_university" ? "Wajib satu kampus" : selected.universityPolicy === "cross_university" ? "Lintas kampus diizinkan" : "Aturan kampus belum jelas"}</dd></div>
            </dl>
            <div className="poster-gallery-actions">
              <button type="button" className="workspace-button" onClick={() => { close(); onOpen(selected.id); }}>Lihat detail lomba</button>
              <button type="button" className="poster-gallery-save" aria-pressed={saved.includes(selected.id)} onClick={() => onSave(selected.id)}><Bookmark size={18} fill={saved.includes(selected.id) ? "currentColor" : "none"}/>{saved.includes(selected.id) ? "Tersimpan" : "Simpan"}</button>
            </div>
            {selected.officialLink && <a href={selected.officialLink} target="_blank" rel="noreferrer">Sumber resmi</a>}
          </div>
        </div>
      </motion.dialog>}
    </AnimatePresence>, document.body)}
  </LayoutGroup>;
}

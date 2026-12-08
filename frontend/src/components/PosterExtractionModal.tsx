import { EvidenceList } from "./EvidenceList";
import { useEffect, useRef, useState } from "react";
import { extractPoster, importInstagram, importedImageFile, type InstagramImport } from "../lib/api";
import { workspaceRequest } from "../lib/workspace";
import { DuplicateWarning } from "./DuplicateWarning";
import type { ExtractedPoster, SourceEvidence } from "../types";
import "../workspace.css";

interface DraftInput {
  category?: string; registrationStart?: string; sourceUrl?: string; caption?: string; evidence?: SourceEvidence[];
  title: string; organizer: string; deadline: string; universityPolicy: string;
  teamMin: number | null; teamMax: number | null;
  notes: string; registrationUrl: string; version: number;
}
interface SavedDraft extends DraftInput { id: string }
interface Props { isOpen: boolean; onClose: () => void; onViewCreated: (id: string) => void }
const blank: DraftInput = { title: "", organizer: "", deadline: "", teamMin: null, teamMax: null, universityPolicy: "unknown", notes: "", registrationUrl: "", version: 0 };
const imageTypes = new Set(["image/png", "image/jpeg", "image/webp", "application/pdf"]);

export function PosterExtractionModal({ isOpen, onClose, onViewCreated }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [sourceMode, setSourceMode] = useState<"upload" | "instagram">("upload");
  const [postURL, setPostURL] = useState("");
  const [caption, setCaption] = useState("");
  const [imported, setImported] = useState<InstagramImport | null>(null);
  const [slides, setSlides] = useState<File[]>([]);
  const [importing, setImporting] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [fields, setFields] = useState<DraftInput>(blank);
  const [extracted, setExtracted] = useState<ExtractedPoster | null>(null);
  const [saved, setSaved] = useState<SavedDraft | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [manualReview, setManualReview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isOpen && !dialog.current?.open) dialog.current?.showModal();
    if (!isOpen && dialog.current?.open) dialog.current.close();
  }, [isOpen]);
  useEffect(() => {
    if (!file) { setPreview(""); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  function close() {
    if (extracting || saving || importing) return;
    setImported(null); setSlides([]); setCaption(""); setPostURL("");
    setFile(null); setFields(blank); setExtracted(null); setSaved(null); setError("");
    setManualReview(false);
    onClose();
  }
  function switchSource(mode: "upload" | "instagram") {
    setSourceMode(mode); setFile(null); setImported(null); setSlides([]); setCaption(""); setPostURL(""); setExtracted(null); setFields(blank); setSaved(null); setManualReview(false); setError("");
  }
  function choose(next: File | undefined) {
    if (!next) return;
    if (!imageTypes.has(next.type) || next.size > (next.type === "application/pdf" ? 20 : 6) * 1024 * 1024) {
      setError("Pilih gambar PNG/JPEG/WebP hingga 6 MB atau PDF hingga 20 MB."); return;
    }
    setFile(next); setImported(null); setSlides([]); setCaption(""); setExtracted(null); setFields(blank); setSaved(null); setManualReview(false); setError("");
    void runExtraction(next, "", []);
  }
  async function retrievePost() {
    setImporting(true); setError(""); setExtracted(null); setManualReview(false); setFields(blank); setSaved(null); setFile(null); setSlides([]); setImported(null); setCaption("");
    try {
      const result = await importInstagram(postURL);
      const images = result.images.map(importedImageFile);
      setImported(result); setSlides(images); setFile(images[0] ?? null);
      setCaption(result.caption); setExtracted(null); setFields(blank); setSaved(null);
      await runExtraction(images[0] ?? null, result.caption, images.slice(1));
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Import failed. Upload the poster instead."); }
    finally { setImporting(false); }
  }
  async function runExtraction(source: File | null = slides[0] ?? file, text = caption, additional = slides.slice(1)) {
    if (!source && !text.trim()) { setError("Postingan tidak memiliki gambar atau caption yang dapat dibaca. Unggah gambar posternya."); return; }
    setExtracting(true); setError("");
    try {
      const result = await extractPoster(source, text, additional);
      setExtracted(result);
      setFields(() => ({ ...blank,
        evidence: result.evidence || [],
        title: result.title?.trim() || "",
        organizer: result.organizer?.trim() || "",
        registrationUrl: result.registration_url?.trim() || "",
        deadline: /^\d{4}-\d{2}-\d{2}$/.test(result.deadline ?? "") ? result.deadline! : "",
        universityPolicy: result.university_policy,
        teamMin: result.team_min,
        teamMax: result.team_max,
        notes: [...result.requirements, ...result.warnings.map(item => `Check: ${item}`)].join("\n") || "",
      }));
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Could not read poster"); }
    finally { setExtracting(false); }
  }
  async function save(event: React.FormEvent) {
    event.preventDefault(); if (importing || extracting || saving || (!extracted && !manualReview)) return; setSaving(true); setError("");
    try {
      const record = await workspaceRequest<SavedDraft>(saved ? `/drafts/${saved.id}` : "/drafts", saved ? "PATCH" : "POST", { ...fields, caption, sourceUrl: imported?.url || fields.sourceUrl || "", version: saved?.version || 0 });
      setSaved(record);
      if (file) {
        const body = new FormData(); (slides.length ? slides : [file]).forEach(image => body.append("poster", image)); body.append("version", String(record.version)); body.append("cover", String(Math.max(0, slides.indexOf(file))));
        const response = await fetch(`/api/drafts/${encodeURIComponent(record.id)}/sources`, { method: "POST", credentials: "same-origin", body });
        if (!response.ok) {
          if (response.status === 401) window.dispatchEvent(new Event("workspace-session-expired"));
          const detail = await response.json().catch(() => ({})) as { error?: string };
          throw new Error(detail.error || "Draft saved, but the sources could not be attached. Retry saving.");
        }
      }
      setImported(null); setSlides([]); setCaption(""); setPostURL("");
    setFile(null); setFields(blank); setExtracted(null); setSaved(null);
      setManualReview(false);
      onViewCreated(record.id);
      onClose();
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Could not save draft"); }
    finally { setSaving(false); }
  }
  return <dialog ref={dialog} className="workspace-dialog poster-review" aria-labelledby="poster-review-title" onCancel={event => { event.preventDefault(); close(); }}>
    <div className="poster-review-head"><div><h2 id="poster-review-title">Unggah dan periksa poster</h2><p className="workspace-note">Pilih gambar atau tautan Instagram. Sistem membaca informasinya, lalu kamu dapat memperbaiki hasil sebelum menyimpan.</p></div><button type="button" disabled={importing || extracting || saving} className="poster-close" aria-label="Tutup unggahan" onClick={close}>×</button></div>
    <form onSubmit={save}>
      <div className="poster-review-grid">
        <section className="poster-source" aria-label="Poster source">
          <div className="poster-source-switch" aria-label="Choose source">
            <button type="button" aria-pressed={sourceMode === "upload"} disabled={importing || extracting || saving} onClick={() => switchSource("upload")}>Gambar poster</button>
            <button type="button" aria-pressed={sourceMode === "instagram"} disabled={importing || extracting || saving} onClick={() => switchSource("instagram")}>Tautan Instagram</button>
          </div>
          {sourceMode === "instagram" && <div className="poster-instagram">
            <label className="workspace-field">Tautan postingan Instagram<input type="url" placeholder="https://www.instagram.com/p/…/" value={postURL} disabled={importing || extracting || saving} onChange={event => setPostURL(event.target.value)} /></label>
            <p className="workspace-note">Gunakan postingan publik. Jika Instagram tidak dapat diakses, unggah gambar posternya.</p>
            <button type="button" className="workspace-button secondary" disabled={!postURL.trim() || importing || extracting || saving} onClick={() => void retrievePost()}>{importing ? "Mengambil postingan…" : "Ambil dan baca poster"}</button>
            {importing && <p role="status" className="workspace-note">Mengambil gambar dan caption, lalu membaca informasi lomba. Proses dapat memerlukan hingga 90 detik.</p>}
          </div>}
          {sourceMode === "upload" && <>

          <label className="workspace-field">Pilih gambar poster<input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" disabled={importing || extracting || saving} onChange={event => { choose(event.target.files?.[0]); event.target.value = ""; }}/></label>
          </>}
          {imported && <div className="poster-import-summary"><a href={imported.url} target="_blank" rel="noopener noreferrer">View original post{imported.username ? ` · @${imported.username}` : ""}</a><p>{slides.length} images imported · unverified source</p>{imported.warnings.map((warning,index) => <p key={index}>{warning}</p>)}<div className="poster-slide-picker">{imported.images.map((image,index) => <button type="button" key={index} aria-label={`Use slide ${index + 1} as cover`} aria-pressed={file === slides[index]} disabled={extracting || saving || importing} onClick={() => setFile(slides[index])}><img src={image} alt={`Slide ${index + 1}`} /></button>)}</div><p className="workspace-note">AI reads all images. Every slide and the caption will be saved privately with the draft.</p></div>}
          {preview && file?.type !== "application/pdf" && <img src={preview} alt="Selected competition poster" className="poster-preview" />}
          {file?.type === "application/pdf" && <p className="workspace-note">PDF: {file.name}</p>}<p className="workspace-note">Gambar hingga 6 MB · PDF hingga 20 MB. Dokumen disimpan secara privat.</p>
          <label className="workspace-field">Caption / source text (optional)<textarea className="poster-caption" rows={4} maxLength={8000} disabled={extracting || saving || importing} value={caption} onChange={event => setCaption(event.target.value)} placeholder="Paste the post caption if import is unavailable" /></label>
          {!extracted && !extracting && !importing && (file || caption.trim()) && <button className="workspace-button secondary" type="button" disabled={saving} onClick={() => void runExtraction()}>Coba baca lagi</button>}
          {extracted && <EvidenceList evidence={fields.evidence} onSelect={item=>{if(item.source==="image" && item.slide) setFile(slides[item.slide-1] || file); else dialog.current?.querySelector<HTMLTextAreaElement>(".poster-caption")?.focus();}} />}
          {extracted && <div className="poster-extracted"><h3>From the poster · check against image</h3><p>Deadline: {extracted.deadline || "Unknown"}</p><p>Team size: {extracted.team_min ?? "?"}–{extracted.team_max ?? "?"}</p><p>University rule: {extracted.university_policy === "unknown" ? "Unknown" : extracted.university_policy.replace("_", " ")}</p>{extracted.warnings.map((warning, index) => <p key={index}>{warning}</p>)}</div>}
        </section>
        {(extracted || manualReview) ? <fieldset disabled={extracting || saving || importing} className="poster-fields" style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }} aria-label="Periksa dan revisi informasi">
          <h3>Periksa dan revisi</h3><p className="workspace-note">Bandingkan dengan poster asli. Ubah bagian yang kurang tepat dan biarkan kosong jika tidak diketahui. Draf tetap dapat kamu revisi setelah disimpan.</p>
          <label className="workspace-field">Kategori<select value={fields.category || "Other"} onChange={event=>setFields({...fields,category:event.target.value})}>{["Technology","Business","Design","Science","Social","Essay","Other"].map(value=><option key={value}>{value}</option>)}</select></label>
          <label className="workspace-field">Pendaftaran mulai (kosongkan jika tidak diketahui)<input type="date" value={fields.registrationStart || ""} onChange={event=>setFields({...fields,registrationStart:event.target.value})}/></label>
          <label className="workspace-field">URL sumber resmi<input type="url" value={imported?.url || fields.sourceUrl || ""} readOnly={!!imported} onChange={event=>setFields({...fields,sourceUrl:event.target.value})}/></label>

          <label className="workspace-field">Judul lomba<input required minLength={2} maxLength={200} value={fields.title} onChange={event => setFields({...fields, evidence: [], title: event.target.value})}/></label>
          <label className="workspace-field">Penyelenggara<input maxLength={200} value={fields.organizer} onChange={event => setFields({...fields, organizer: event.target.value})}/></label>
          <label className="workspace-field">Batas pendaftaran · kosongkan jika belum pasti<input type="date" value={fields.deadline} onChange={event => setFields({...fields, deadline: event.target.value})}/></label>
          <div className="workspace-columns">
            <label className="workspace-field">Jumlah anggota minimum<input type="number" min={1} max={20} value={fields.teamMin ?? ""} onChange={event => setFields({...fields, teamMin: event.target.value ? Number(event.target.value) : null})}/></label>
            <label className="workspace-field">Jumlah anggota maksimum<input type="number" min={1} max={20} value={fields.teamMax ?? ""} onChange={event => setFields({...fields, teamMax: event.target.value ? Number(event.target.value) : null})}/></label>
          </div>
          <label className="workspace-field">Aturan kampus · periksa sumber<select value={fields.universityPolicy} onChange={event => setFields({...fields, universityPolicy: event.target.value})}><option value="unknown">Belum diketahui</option><option value="same_university">Wajib satu kampus</option><option value="cross_university">Lintas kampus diizinkan</option></select></label>
          <label className="workspace-field">Tautan pendaftaran<input type="url" maxLength={2000} value={fields.registrationUrl} onChange={event => setFields({...fields, registrationUrl: event.target.value})}/></label>
          <label className="workspace-field">Catatan dan persyaratan<textarea rows={6} maxLength={10000} value={fields.notes} onChange={event => setFields({...fields, notes: event.target.value})}/></label>
        </fieldset> : <section className="poster-fields" aria-live="polite" aria-busy={extracting || importing}><h3>{extracting ? "Membaca informasi poster…" : importing ? "Mengambil postingan…" : "Informasi terisi otomatis"}</h3><p className="workspace-note">{extracting || importing ? "Tunggu sebentar. Hasil akan muncul di sini untuk kamu periksa." : "Pilih gambar atau masukkan tautan Instagram untuk memulai. Judul, penyelenggara, tenggat, dan aturan tim akan dibaca dari sumber."}</p>{error && (file || caption.trim()) && <button type="button" className="workspace-button secondary" onClick={() => setManualReview(true)}>Isi manual jika pembacaan gagal</button>}</section>}
      </div>
      {(extracted || manualReview) && <DuplicateWarning query={{ title: fields.title, organizer: fields.organizer, deadline: fields.deadline, sourceUrl: imported?.url || fields.sourceUrl || "", registrationUrl: fields.registrationUrl, excludeId: saved?.id }}/>}
      {error && <p className="workspace-error" role="alert">{error}</p>}
      <div className="workspace-actions poster-review-actions"><button type="button" className="workspace-button secondary" disabled={extracting || saving || importing} onClick={close}>Batal</button><button className="workspace-button" disabled={extracting || saving || importing || (!extracted && !manualReview)}>{saving ? "Menyimpan…" : "Konfirmasi dan simpan draf"}</button></div>
    </form>
  </dialog>;
}

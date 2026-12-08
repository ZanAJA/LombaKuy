import { EvidenceList } from "../components/EvidenceList";
import type { SourceEvidence } from "../types";
import { DraftQuestions } from "../components/DraftQuestions";
import { useEffect, useState } from "react";
import { workspaceRequest } from "../lib/workspace";
import { DuplicateWarning } from "../components/DuplicateWarning";
import type { DuplicateCandidate } from "../types";
import "../workspace.css";

interface DraftRevision {
 category?: string; registrationStart?: string; sourceUrl?: string; caption?: string; evidence?: SourceEvidence[];
  title: string;
  organizer: string;
  deadline: string;
  teamMin: number | null;
  teamMax: number | null;
  universityPolicy: string;
  notes: string;
  registrationUrl: string;
  version: number;
  savedAt?: string;
}
export interface Draft extends DraftRevision { sources?: {key:string;media:string}[]; reviewStatus?: string; reviewNote?: string; id?: string; history?: DraftRevision[]; posterKey?: string; posterMedia?: string }
const emptyDraft: Draft = { title: "", organizer: "", deadline: "", teamMin: null, teamMax: null, universityPolicy: "unknown", notes: "", registrationUrl: "", version: 0 };

export function Drafts({ initialDraftId }: { initialDraftId?: string }) {
  const [consent,setConsent] = useState(false);
  const [duplicates,setDuplicates] = useState<DuplicateCandidate[]>([]);
  const [notDuplicate,setNotDuplicate] = useState(false);
  const [sourceIndex,setSourceIndex] = useState(0);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    void workspaceRequest<Draft[]>("/drafts").then(result => { if (active) { setDrafts(result); const selected = result.find(item => item.id === initialDraftId); if (selected) setDraft(selected); } })
      .catch(failure => { if (active) setError(failure.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  async function save(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const saved = await workspaceRequest<Draft>(draft.id ? `/drafts/${draft.id}` : "/drafts", draft.id ? "PATCH" : "POST", draft);
      setDraft(saved); setDrafts(previous => [saved, ...previous.filter(item => item.id !== saved.id)]);
      setMessage("Revisi tersimpan sebagai draf privat. Belum dipublikasikan atau diverifikasi.");
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Could not save draft"); }
    finally { setBusy(false); }
  }
  async function submit() {
    if (!draft.id || !consent || (likelyDuplicate && !notDuplicate)) return;
    setBusy(true); setError("");
    try {
      if (JSON.stringify(draft)!==JSON.stringify(drafts.find(item=>item.id===draft.id))) throw new Error("Save your changes before submitting.");
      const saved=await workspaceRequest<Draft>(`/drafts/${draft.id}/submit`,"POST",{version:draft.version,consent});
      setDraft(saved);setDrafts(items=>items.map(item=>item.id===saved.id?saved:item));setConsent(false);setNotDuplicate(false);setMessage("Submitted for moderator review. Nothing is public until approved.");
    }catch(e){setError(e instanceof Error?e.message:"Could not submit");}finally{setBusy(false);}
  }
  const likelyDuplicate = duplicates.some(item => item.level === "likely");
  function choose(next: Draft) {
    if (JSON.stringify(draft) !== JSON.stringify(drafts.find(item => item.id === draft.id) || emptyDraft) && !window.confirm("Discard unsaved draft changes?")) return;
    setConsent(false); setNotDuplicate(false); setSourceIndex(0); setDraft(next); setError(""); setMessage("");
  }
  return <main className="workspace-page">
    <header><h1>Draf lomba saya</h1><p className="workspace-note">Periksa hasil pembacaan poster dan revisi informasi yang kurang tepat. Cocokkan dengan sumber asli; bagian yang belum diketahui boleh dikosongkan.</p></header>
    {error && <p role="alert" className="workspace-error">{error}</p>}
    {message && <p role="status" className="workspace-success">{message}</p>}
    <section className="workspace-panel">
      <h2>Draf tersimpan</h2>
      {loading ? <p role="status">Loading drafts…</p> : drafts.length === 0 && <p>No saved drafts yet.</p>}
      <div className="workspace-actions">
        <button className="workspace-button" disabled={busy} onClick={() => choose(emptyDraft)}>New draft</button>
        {drafts.map(item => <button key={item.id} className="workspace-button secondary" disabled={busy} onClick={() => choose(item)}>{item.title} · v{item.version}</button>)}
      </div>
    </section>
    <form className="workspace-panel" onSubmit={save}>
      <h2>{draft.id ? "Revisi informasi lomba" : "Buat draf"}</h2>
      {draft.id && <section className="draft-sources"><h3>Dokumen sumber</h3>{draft.sources?.length ? <><div className="workspace-actions">{draft.sources.map((source,index)=><button type="button" key={source.key} className="workspace-button secondary" aria-pressed={sourceIndex===index} onClick={()=>setSourceIndex(index)}>Sumber {index+1}</button>)}</div>{draft.sources[sourceIndex]?.media === "application/pdf" ? <a href={`/api/drafts/${draft.id}/sources/${draft.sources[sourceIndex].key}`}>Unduh PDF</a> : draft.sources[sourceIndex] && <img className="draft-poster" src={`/api/drafts/${draft.id}/sources/${draft.sources[sourceIndex].key}`} alt={`Sumber ${sourceIndex+1}`} />}</> : draft.posterKey && (draft.posterMedia==="application/pdf" ? <a href={`/api/drafts/${draft.id}/poster`}>Unduh PDF</a> : <img className="draft-poster" src={`/api/drafts/${draft.id}/poster`} alt="Poster asli" />)}<EvidenceList evidence={draft.evidence} sourceURL={draft.sourceUrl} onSelect={item=>{if(item.source==="image")setSourceIndex((item.slide || 1)-1);else document.getElementById("draft-caption")?.focus();}} /></section>}

      <fieldset disabled={busy || loading} style={{ border: 0, padding: 0, minWidth: 0 }}>
        <div className="workspace-columns">
          <label className="workspace-field">Kategori<select value={draft.category || "Other"} onChange={e=>setDraft({...draft,category:e.target.value})}>{["Technology","Business","Design","Science","Social","Essay","Other"].map(value=><option key={value}>{value}</option>)}</select></label>
          <label className="workspace-field">Pendaftaran mulai<input type="date" value={draft.registrationStart || ""} onChange={e=>setDraft({...draft,registrationStart:e.target.value})}/></label>
          <label className="workspace-field">URL sumber resmi<input type="url" value={draft.sourceUrl || ""} onChange={e=>setDraft({...draft,sourceUrl:e.target.value})}/></label>

          <label className="workspace-field">Competition title<input required minLength={2} maxLength={200} value={draft.title} onChange={event => setDraft({...draft, title: event.target.value})}/></label>
          <label className="workspace-field">Organizer (optional)<input maxLength={200} value={draft.organizer} onChange={event => setDraft({...draft, organizer: event.target.value})}/></label>
          <label className="workspace-field">Deadline (unknown if blank)<input type="date" value={draft.deadline} onChange={event => setDraft({...draft, deadline: event.target.value})}/></label>
          <label className="workspace-field">Minimum team size<input type="number" min={1} max={20} value={draft.teamMin ?? ""} onChange={event => setDraft({...draft, teamMin: event.target.value ? Number(event.target.value) : null})}/></label>
          <label className="workspace-field">Maximum team size<input type="number" min={1} max={20} value={draft.teamMax ?? ""} onChange={event => setDraft({...draft, teamMax: event.target.value ? Number(event.target.value) : null})}/></label>
          <label className="workspace-field">University rule (unverified)<select value={draft.universityPolicy} onChange={event => setDraft({...draft, universityPolicy: event.target.value})}><option value="unknown">Unknown</option><option value="same_university">Same university</option><option value="cross_university">Cross university</option></select></label>
        </div>
        <label className="workspace-field">Registration URL (optional; not fetched)<input type="url" maxLength={2000} value={draft.registrationUrl} onChange={event => setDraft({...draft, registrationUrl: event.target.value})}/></label>
        <label className="workspace-field">Notes / transcribed rules (not verified evidence)<textarea rows={6} maxLength={10000} value={draft.notes} onChange={event => setDraft({...draft, notes: event.target.value})}/></label>
        <label className="workspace-field">Caption sumber<textarea id="draft-caption" rows={5} maxLength={8000} value={draft.caption || ""} onChange={e=>setDraft({...draft,caption:e.target.value,evidence:[]})}/></label>
        <button className="workspace-button">{busy ? "Saving…" : "Save private draft"}</button>
      </fieldset>
      {!!draft.history?.length && <details><summary>Previous revisions ({draft.history.length})</summary>{draft.history.map(revision => <article key={revision.version}><h3>Version {revision.version} · {revision.savedAt}</h3><p>{revision.title} · {revision.organizer || "Unknown organizer"} · {revision.deadline || "Unknown deadline"}</p><p>Team: {revision.teamMin ?? "?"}–{revision.teamMax ?? "?"} · {revision.universityPolicy} · {revision.registrationUrl || "No URL"}</p><p style={{whiteSpace:"pre-wrap", overflowWrap:"anywhere"}}>{revision.notes}</p></article>)}</details>}
    </form>
    {draft.id && <section className="workspace-panel"><h2>Publikasi</h2><p>Status: {draft.reviewStatus || "draft"}</p>{draft.reviewNote && <p role="status">Catatan moderator: {draft.reviewNote}</p>}<p>Pengajuan mencakup semua teks draf, caption, kutipan, dan berkas sumber. Persetujuan publikasi tidak memverifikasi aturan kelayakan tim.</p><DuplicateWarning query={{ title: draft.title, organizer: draft.organizer, deadline: draft.deadline, sourceUrl: draft.sourceUrl, registrationUrl: draft.registrationUrl, excludeId: draft.id }} onChange={setDuplicates}/>{likelyDuplicate && draft.reviewStatus!=="pending" && <label className="duplicate-confirm"><input type="checkbox" checked={notDuplicate} disabled={busy} onChange={e=>setNotDuplicate(e.target.checked)}/> Saya sudah mengecek: ini lomba atau edisi yang berbeda.</label>}<label className="publication-consent"><input type="checkbox" checked={consent} disabled={busy} onChange={e=>setConsent(e.target.checked)}/> Saya memiliki izin membagikan materi ini dan menyetujui publikasi setelah ditinjau.</label><button type="button" className="workspace-button" disabled={busy || !consent || draft.reviewStatus==="pending" || (likelyDuplicate && !notDuplicate)} onClick={()=>void submit()}>Ajukan peninjauan</button>{draft.reviewStatus==="published" && <a href={`#/detail?competition=${draft.id}`}>Lihat publikasi</a>}</section>}
    {draft.id && <DraftQuestions key={`${draft.id}-${draft.version}`} id={draft.id} hasPoster={!!draft.posterKey} />}
  </main>;
}

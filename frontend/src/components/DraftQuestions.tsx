import { useState } from "react";
import { workspaceRequest } from "../lib/workspace";
interface Answer { answer: string; source: string; version: number; sourceUrl: string }
export function DraftQuestions({ id, hasPoster }: { id: string; hasPoster: boolean }) {
 const [question,setQuestion]=useState(""); const [answer,setAnswer]=useState<Answer|null>(null); const [busy,setBusy]=useState(false); const [error,setError]=useState("");
 async function ask(event: React.FormEvent) {
  event.preventDefault();setBusy(true);setError("");setAnswer(null);
  try { setAnswer(await workspaceRequest<Answer>(`/drafts/${encodeURIComponent(id)}/ask`,"POST",{question})); }
  catch(e) { setError(e instanceof Error?e.message:"Pertanyaan belum dapat diproses."); }
  finally { setBusy(false); }
 }
 return <section className="workspace-panel"><h2>Tanya tentang draf ini</h2><p className="workspace-note">Jawaban memakai versi yang sudah disimpan. Periksa informasi dengan dokumen asli.</p>
 <form onSubmit={ask}><label className="workspace-field">Pertanyaan<input value={question} onChange={e=>setQuestion(e.target.value)} required maxLength={1000} placeholder="Berapa jumlah anggota tim?" /></label><button className="workspace-button" disabled={busy||!question.trim()}>{busy?"Memeriksa…":"Tanyakan"}</button></form>
 {error&&<p role="alert" className="workspace-error">{error}</p>}
 {answer&&<div aria-live="polite"><p style={{whiteSpace:"pre-wrap"}}>{answer.answer}</p><p className="workspace-note">{answer.source}</p>{hasPoster&&<a href={answer.sourceUrl} target="_blank" rel="noreferrer">Buka dokumen sumber</a>}</div>}
 </section>;
}

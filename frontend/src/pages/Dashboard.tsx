import { UniversityPicker } from "../components/UniversityPicker";
import { useState } from "react";
import { useCatalog } from "../lib/catalog";
import { workspaceRequest } from "../lib/workspace";
import type { UserProfile, View } from "../types";
import { TeamWorkspace } from "../components/TeamWorkspace";
import "../workspace.css";

interface DashboardProps {
  user: UserProfile;
  go: (view: View) => void;
  selectCompetition: (id: string) => void;
  savedCompetitions: string[];
  onToggleSave: (id: string) => void;
  onProfileChange: (profile: UserProfile) => void;
}
export function Dashboard({user, go, selectCompetition, savedCompetitions, onToggleSave, onProfileChange}: DashboardProps) {
  const {competitions}=useCatalog();
  const [draft, setDraft] = useState(user);
  const [skills, setSkills] = useState((user.skills || []).join(", "));
  const [interests, setInterests] = useState((user.interests || []).join(", "));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function save(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const profile = await workspaceRequest<UserProfile>("/profile/me", "PATCH", {...draft, skills: skills.split(",").map(value=>value.trim()).filter(Boolean), interests: interests.split(",").map(value=>value.trim()).filter(Boolean)});
      onProfileChange(profile); setDraft(profile); setMessage("Profil tersimpan.");
    } catch(failure) { setError(failure instanceof Error ? failure.message : "Profil belum tersimpan."); }
    finally { setBusy(false); }
  }
  return <main className="workspace-page">
    <header><h1>Dashboard</h1><p className="workspace-note">Atur profil, lomba tersimpan, undangan, dan grup Anda.</p></header>
    <div className="workspace-actions"><button className="workspace-button" onClick={() => go("drafts")}>Kelola draf lomba pribadi</button><button type="button" className="workspace-button secondary" onClick={() => go("calendar")}>Kalender saya</button></div>
    <form className="workspace-panel" onSubmit={save}>
      <h2>Edit profil</h2>
      <p className="workspace-note">{user.email} · Kampus diisi sendiri dan belum diverifikasi.</p>
      <div className="workspace-columns">
        <label className="workspace-field">Nama tampilan<input required minLength={2} maxLength={80} value={draft.name} onChange={event=>setDraft({...draft,name:event.target.value})}/></label>
        <UniversityPicker value={draft.university} onChange={university=>setDraft({...draft,university})} />
        <label className="workspace-field">Jurusan<input maxLength={120} value={draft.major || ""} onChange={event=>setDraft({...draft,major:event.target.value})}/></label>
        <label className="workspace-field">Peran yang diincar<input maxLength={80} value={draft.role || ""} onChange={event=>setDraft({...draft,role:event.target.value})}/></label>
        <label className="workspace-field">Keahlian (pisahkan dengan koma)<input value={skills} onChange={event=>setSkills(event.target.value)}/></label>
        <label className="workspace-field">Minat (pisahkan dengan koma)<input value={interests} onChange={event=>setInterests(event.target.value)}/></label>
      </div>
      <label className="workspace-field">Bio singkat<textarea rows={3} maxLength={1000} value={draft.bio || ""} onChange={event=>setDraft({...draft,bio:event.target.value})}/></label>
      <label className="workspace-check"><input type="checkbox" checked={!!draft.discoverable} onChange={event=>setDraft({...draft,discoverable:event.target.checked})}/>Profil saya bisa ditemukan orang lain</label>
      <label className="workspace-check"><input type="checkbox" checked={!!draft.available} onChange={event=>setDraft({...draft,available:event.target.checked})}/>Saya siap bergabung dengan tim</label>
      <p className="workspace-note">Email Anda tidak pernah ditampilkan di pencarian anggota atau daftar tim. Kalau opsi "bisa ditemukan" dimatikan, Anda tidak muncul sebagai kandidat, tapi undangan yang sudah masuk tetap bisa Anda jawab.</p>
      {error && <p role="alert" className="workspace-error">{error}</p>}
      {message && <p role="status" className="workspace-success">{message}</p>}
      <div className="workspace-actions"><button className="workspace-button" disabled={busy}>{busy ? "Menyimpan…" : "Simpan profil"}</button><button type="button" className="workspace-button secondary" disabled={busy} onClick={()=>{setDraft(user);setSkills((user.skills || []).join(", "));setInterests((user.interests || []).join(", "));setMessage("");setError("");}}>Batalkan perubahan</button></div>
    </form>
    <TeamWorkspace user={user}/>
    <section className="workspace-panel"><h2>Lomba tersimpan ({savedCompetitions.length})</h2>
      {savedCompetitions.length===0 && <p>Belum ada lomba tersimpan. Tekan Simpan di halaman lomba supaya muncul di sini.</p>}
      {competitions.filter(competition=>savedCompetitions.includes(competition.id)).map(competition=><div className="workspace-row" key={competition.id}><h3>{competition.title}</h3><div className="workspace-actions"><button className="workspace-button" onClick={()=>selectCompetition(competition.id)}>Lihat detail</button><button className="workspace-button secondary" onClick={()=>onToggleSave(competition.id)}>Hapus</button></div></div>)}
      <button className="workspace-button" onClick={()=>go("explore")}>Jelajahi lomba</button>
    </section>
  </main>;
}

import { UniversityPicker } from "../components/UniversityPicker";
import { useEffect, useState } from "react";
import { useCatalog } from "../lib/catalog";
import { workspaceRequest } from "../lib/workspace";
import type { UserProfile, View } from "../types";
import { TeamWorkspace } from "../components/TeamWorkspace";
import type { AccountSection } from "../components/AccountLayout";
import "../workspace.css";

export type DashboardTab = Extract<AccountSection, "profile" | "team" | "saved" | "settings">;
const tabs: Record<string, DashboardTab> = { tim: "team", tersimpan: "saved", pengaturan: "settings" };
export function readDashboardTab(): DashboardTab {
  const query = window.location.hash.split("?")[1] || "";
  return tabs[new URLSearchParams(query).get("tab") || ""] || "profile";
}
// Follows "#/dashboard?tab=…" links from the profile menu without remounting the page.
export function useDashboardTab() {
  const [tab, setTab] = useState(readDashboardTab);
  useEffect(() => { const changed = () => setTab(readDashboardTab()); window.addEventListener("hashchange", changed); return () => window.removeEventListener("hashchange", changed); }, []);
  return tab;
}

interface DashboardProps {
  tab: DashboardTab;
  user: UserProfile;
  go: (view: View) => void;
  selectCompetition: (id: string) => void;
  savedCompetitions: string[];
  onToggleSave: (id: string) => void;
  onProfileChange: (profile: UserProfile) => void;
}
export function Dashboard({tab, user, go, selectCompetition, savedCompetitions, onToggleSave, onProfileChange}: DashboardProps) {
  const {competitions}=useCatalog();
  const [draft, setDraft] = useState(user);
  const [skills, setSkills] = useState((user.skills || []).join(", "));
  const [interests, setInterests] = useState((user.interests || []).join(", "));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { setMessage(""); setError(""); }, [tab]);
  async function save(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const profile = await workspaceRequest<UserProfile>("/profile/me", "PATCH", {...draft, skills: skills.split(",").map(value=>value.trim()).filter(Boolean), interests: interests.split(",").map(value=>value.trim()).filter(Boolean)});
      onProfileChange(profile); setDraft(profile); setMessage(tab === "settings" ? "Pengaturan tersimpan." : "Profil tersimpan.");
    } catch(failure) { setError(failure instanceof Error ? failure.message : "Perubahan belum tersimpan."); }
    finally { setBusy(false); }
  }
  const reset = () => { setDraft(user); setSkills((user.skills || []).join(", ")); setInterests((user.interests || []).join(", ")); setMessage(""); setError(""); };
  const feedback = <>
    {error && <p role="alert" className="workspace-error">{error}</p>}
    {message && <p role="status" className="workspace-success">{message}</p>}
  </>;

  if (tab === "team") return <main className="workspace-page">
    <header><h1>Tim saya</h1><p className="workspace-note">Undangan yang masuk dan grup tim Anda.</p></header>
    <TeamWorkspace user={user}/>
  </main>;

  if (tab === "saved") return <main className="workspace-page">
    <header><h1>Lomba disimpan</h1><p className="workspace-note">Lomba yang Anda tandai dengan Simpan.</p></header>
    <section className="workspace-panel"><h2>Tersimpan ({savedCompetitions.length})</h2>
      {savedCompetitions.length===0 && <p>Belum ada lomba tersimpan. Tekan Simpan di halaman lomba supaya muncul di sini.</p>}
      {competitions.filter(competition=>savedCompetitions.includes(competition.id)).map(competition=><div className="workspace-row" key={competition.id}><h3>{competition.title}</h3><div className="workspace-actions"><button className="workspace-button" onClick={()=>selectCompetition(competition.id)}>Lihat detail</button><button className="workspace-button secondary" onClick={()=>onToggleSave(competition.id)}>Hapus</button></div></div>)}
      <div className="workspace-actions"><button className="workspace-button" onClick={()=>go("explore")}>Jelajahi lomba</button></div>
    </section>
  </main>;

  if (tab === "settings") return <main className="workspace-page">
    <header><h1>Pengaturan</h1><p className="workspace-note">Atur siapa yang bisa menemukan profil Anda.</p></header>
    <form className="workspace-panel" onSubmit={save}>
      <h2>Privasi dan ketersediaan</h2>
      <label className="workspace-check"><input type="checkbox" checked={!!draft.discoverable} onChange={event=>setDraft({...draft,discoverable:event.target.checked})}/>Profil saya bisa ditemukan orang lain</label>
      <label className="workspace-check"><input type="checkbox" checked={!!draft.available} onChange={event=>setDraft({...draft,available:event.target.checked})}/>Saya siap bergabung dengan tim</label>
      <p className="workspace-note">Email Anda tidak pernah ditampilkan di pencarian anggota atau daftar tim. Kalau opsi "bisa ditemukan" dimatikan, Anda tidak muncul sebagai kandidat, tapi undangan yang sudah masuk tetap bisa Anda jawab.</p>
      {feedback}
      <div className="workspace-actions"><button className="workspace-button" disabled={busy}>{busy ? "Menyimpan…" : "Simpan pengaturan"}</button><button type="button" className="workspace-button secondary" disabled={busy} onClick={reset}>Batalkan perubahan</button></div>
    </form>
  </main>;

  return <main className="workspace-page">
    <header><h1>Profil</h1><p className="workspace-note">{user.email} · Kampus diisi sendiri dan belum diverifikasi.</p></header>
    <form className="workspace-panel" onSubmit={save}>
      <h2>Edit profil</h2>
      <div className="workspace-columns">
        <label className="workspace-field">Nama tampilan<input required minLength={2} maxLength={80} value={draft.name} onChange={event=>setDraft({...draft,name:event.target.value})}/></label>
        <UniversityPicker value={draft.university} onChange={university=>setDraft({...draft,university})} />
        <label className="workspace-field">Jurusan<input maxLength={120} value={draft.major || ""} onChange={event=>setDraft({...draft,major:event.target.value})}/></label>
        <label className="workspace-field">Peran yang diincar<input maxLength={80} value={draft.role || ""} onChange={event=>setDraft({...draft,role:event.target.value})}/></label>
        <label className="workspace-field">Keahlian (pisahkan dengan koma)<input value={skills} onChange={event=>setSkills(event.target.value)}/></label>
        <label className="workspace-field">Minat (pisahkan dengan koma)<input value={interests} onChange={event=>setInterests(event.target.value)}/></label>
      </div>
      <label className="workspace-field">Bio singkat<textarea rows={3} maxLength={1000} value={draft.bio || ""} onChange={event=>setDraft({...draft,bio:event.target.value})}/></label>
      {feedback}
      <div className="workspace-actions"><button className="workspace-button" disabled={busy}>{busy ? "Menyimpan…" : "Simpan profil"}</button><button type="button" className="workspace-button secondary" disabled={busy} onClick={reset}>Batalkan perubahan</button></div>
    </form>
  </main>;
}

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
      onProfileChange(profile); setDraft(profile); setMessage("Profile saved.");
    } catch(failure) { setError(failure instanceof Error ? failure.message : "Could not save profile"); }
    finally { setBusy(false); }
  }
  return <main className="workspace-page">
    <header><h1>Your dashboard</h1><p className="workspace-note">Manage your profile, saved competitions, invitations, and team groups.</p></header>
    <div className="workspace-actions"><button className="workspace-button" onClick={() => go("drafts")}>Manage private competition drafts</button><button type="button" className="workspace-button secondary" onClick={() => go("calendar")}>Kalender saya</button></div>
    <form className="workspace-panel" onSubmit={save}>
      <h2>Edit profile</h2>
      <p className="workspace-note">{user.email} · University is self-reported, not verified.</p>
      <div className="workspace-columns">
        <label className="workspace-field">Display name<input required minLength={2} maxLength={80} value={draft.name} onChange={event=>setDraft({...draft,name:event.target.value})}/></label>
        <UniversityPicker value={draft.university} onChange={university=>setDraft({...draft,university})} />
        <label className="workspace-field">Major<input maxLength={120} value={draft.major || ""} onChange={event=>setDraft({...draft,major:event.target.value})}/></label>
        <label className="workspace-field">Preferred role<input maxLength={80} value={draft.role || ""} onChange={event=>setDraft({...draft,role:event.target.value})}/></label>
        <label className="workspace-field">Skills (comma separated)<input value={skills} onChange={event=>setSkills(event.target.value)}/></label>
        <label className="workspace-field">Interests (comma separated)<input value={interests} onChange={event=>setInterests(event.target.value)}/></label>
      </div>
      <label className="workspace-field">Bio<textarea rows={3} maxLength={1000} value={draft.bio || ""} onChange={event=>setDraft({...draft,bio:event.target.value})}/></label>
      <label className="workspace-check"><input type="checkbox" checked={!!draft.discoverable} onChange={event=>setDraft({...draft,discoverable:event.target.checked})}/>Allow others to discover my profile</label>
      <label className="workspace-check"><input type="checkbox" checked={!!draft.available} onChange={event=>setDraft({...draft,available:event.target.checked})}/>Available to join a team</label>
      <p className="workspace-note">Your email is never shown in matching or team rosters. Turning discovery off removes you from candidate searches; existing invitations remain available for your decision.</p>
      {error && <p role="alert" className="workspace-error">{error}</p>}
      {message && <p role="status" className="workspace-success">{message}</p>}
      <div className="workspace-actions"><button className="workspace-button" disabled={busy}>{busy ? "Saving…" : "Save profile"}</button><button type="button" className="workspace-button secondary" disabled={busy} onClick={()=>{setDraft(user);setSkills((user.skills || []).join(", "));setInterests((user.interests || []).join(", "));setMessage("");setError("");}}>Discard changes</button></div>
    </form>
    <TeamWorkspace user={user}/>
    <section className="workspace-panel"><h2>Saved competitions ({savedCompetitions.length})</h2>
      <p className="workspace-note">The current competition catalog is fictional demo data.</p>
      {savedCompetitions.length===0 && <p>No saved competitions yet.</p>}
      {competitions.filter(competition=>savedCompetitions.includes(competition.id)).map(competition=><div className="workspace-row" key={competition.id}><h3>{competition.title}</h3><div className="workspace-actions"><button className="workspace-button" onClick={()=>selectCompetition(competition.id)}>View details</button><button className="workspace-button secondary" onClick={()=>onToggleSave(competition.id)}>Remove</button></div></div>)}
      <button className="workspace-button" onClick={()=>go("explore")}>Explore competitions</button>
    </section>
  </main>;
}

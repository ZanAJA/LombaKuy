import { useCatalog } from "../lib/catalog";
import { useCallback, useEffect, useState } from "react";
import { explainPolicy } from "../data/demo";
import { workspaceRequest } from "../lib/workspace";
import type { TeamMember, UserProfile, WorkspaceSnapshot } from "../types";

export function TeamWorkspace({ user, initialCompetitionId }: { user: UserProfile; initialCompetitionId?: string }) {
  const {competitions,loading:catalogLoading,error:catalogError}=useCatalog();
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot>({ teams: [], invitations: [] });
  const [competitionId, setCompetitionId] = useState(initialCompetitionId || "");
  const [name, setName] = useState("");
  const [preference, setPreference] = useState("all");
  const [search, setSearch] = useState("");
  const [candidates, setCandidates] = useState<TeamMember[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [matchError, setMatchError] = useState("");
  const [message, setMessage] = useState("");
  const [revision, setRevision] = useState(0);
  const competition = competitions.find(item => item.id === competitionId);
  useEffect(()=>{if(!competitionId && competitions.length)setCompetitionId(competitions[0].id);},[competitions,competitionId]);
  const ownedTeam = snapshot.teams.find(team => team.competitionId === competitionId && team.ownerId === user.id);
  const joinedTeam = snapshot.teams.find(team => team.competitionId === competitionId);
  const refresh = useCallback(async () => {
    const data = await workspaceRequest<WorkspaceSnapshot>("/workspace");
    setSnapshot(data);
  }, []);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = await workspaceRequest<WorkspaceSnapshot>("/workspace");
        if (active) { setSnapshot(data); setError(""); }
      } catch (failure) { if (active) setError(failure instanceof Error ? failure.message : "Could not load teams"); }
      finally { if (active) setLoading(false); }
    }
    void load();
    const timer = window.setInterval(() => { if (!document.hidden) void load(); }, 15000);
    return () => { active = false; window.clearInterval(timer); };
  }, [user.id]);
  useEffect(() => {
    let active = true;
    setCandidates([]); setMatchError("");
    if (!competitionId) return;
    workspaceRequest<TeamMember[]>(`/competitions/${encodeURIComponent(competitionId)}/matches?university=${preference}`)
      .then(data => { if (active) setCandidates(data); })
      .catch(failure => { if (active) setMatchError(failure instanceof Error ? failure.message : "Could not load candidates"); });
    return () => { active = false; };
  }, [competitionId, preference, revision, user.university, user.id]);
  async function mutate(path: string, body: unknown, success: string) {
    setBusy(true); setError(""); setMessage("");
    try {
      await workspaceRequest(path, "POST", body);
      await refresh(); setRevision(value => value + 1); setMessage(success);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Could not save changes"); }
    finally { setBusy(false); }
  }
  const incoming = snapshot.invitations.filter(invitation => invitation.recipientId === user.id);
  const outgoing = snapshot.invitations.filter(invitation => invitation.recipientId !== user.id);
  const visible = candidates.filter(candidate => `${candidate.name} ${candidate.university} ${candidate.role} ${candidate.skills.join(" ")}`.toLowerCase().includes(search.toLowerCase()));
  if (!competition) return <p role="status">{catalogLoading ? "Memuat lomba..." : catalogError || "Pilih lomba dari Jelajahi terlebih dahulu."}</p>;
  return <>
    <section className="workspace-panel">
      <div className="workspace-actions"><h2>My groups ({snapshot.teams.length})</h2><button className="workspace-button secondary" disabled={busy} onClick={() => { setBusy(true); refresh().then(() => setRevision(value => value + 1)).catch(failure => setError(failure.message)).finally(() => setBusy(false)); }}>Refresh</button></div>
      <p className="workspace-note">Accepted invitations automatically add you to the existing group below. Matching requires confirmed competition rules. Publication alone does not verify eligibility.</p>
      {loading && <p role="status">Loading teams…</p>}
      {error && <p role="alert" className="workspace-error">{error}</p>}
      {message && <p role="status" className="workspace-success">{message}</p>}
      {!loading && snapshot.teams.length === 0 && <p>No groups yet. Create one or accept an invitation.</p>}
      <div className="workspace-columns">{snapshot.teams.map(team => <article className="workspace-panel" key={team.id}>
        <h3>{team.name}</h3><p className="workspace-note">{team.competitionTitle} · {team.members.length}/{team.capacity} members</p>
        <p className="workspace-note">{team.members.length < team.minimum ? `Needs ${team.minimum - team.members.length} more member(s) to meet the minimum.` : "Minimum team size reached."}</p>
        <ul>{team.members.map(member => <li className="workspace-row" key={member.id}><div><strong>{member.name}</strong>{member.id === team.ownerId ? " · Owner" : " · Member"}<p className="workspace-note">{member.role || "Role not specified"} · {member.university}</p></div>
          {team.ownerId === user.id && member.id !== user.id && <div className="workspace-actions">
            <button className="workspace-button secondary" disabled={busy} onClick={() => { if (window.confirm(`Make ${member.name} the owner? You will lose owner permissions.`)) void mutate(`/teams/${team.id}/manage`, { action: "transfer", memberId: member.id }, "Ownership transferred."); }}>Make owner</button>
            <button className="workspace-button secondary" disabled={busy} onClick={() => { if (window.confirm(`Remove ${member.name} from ${team.name}?`)) void mutate(`/teams/${team.id}/manage`, { action: "remove", memberId: member.id }, "Member removed."); }}>Remove member</button>
          </div>}
        </li>)}</ul>
        {team.ownerId === user.id && <form className="grid gap-3" onSubmit={event => {
          event.preventDefault();
          const values = new FormData(event.currentTarget);
          void mutate(`/teams/${team.id}/manage`, { action: "rename", name: String(values.get("name")) }, "Group renamed.");
        }}><label className="workspace-field">Rename group<input name="name" key={team.name} defaultValue={team.name} required minLength={2} maxLength={80}/></label><button className="workspace-button secondary" disabled={busy}>Save group name</button></form>}
        {team.ownerId === user.id && <button className="workspace-button secondary" onClick={() => { setCompetitionId(team.competitionId); setPreference("all"); document.getElementById("team-matching")?.scrollIntoView({ behavior: "auto" }); }}>Find members</button>}
        <button className="workspace-button secondary" disabled={busy || (team.ownerId === user.id && team.members.length > 1)} onClick={() => { if (window.confirm(team.members.length === 1 ? "Leave and delete this empty group?" : `Leave ${team.name}?`)) void mutate(`/teams/${team.id}/manage`, { action: "leave" }, "You left the group."); }}>Leave group</button>
        {team.ownerId === user.id && team.members.length > 1 && <p className="workspace-note">Transfer ownership before leaving the group.</p>}
      </article>)}</div>
    </section>
    <section className="workspace-panel"><h2>Invitations</h2>
      {incoming.length === 0 && <p>No incoming invitations.</p>}
      {incoming.map(invitation => <article className="workspace-row" key={invitation.id}><div><h3>{invitation.teamName}</h3><p className="workspace-note">{invitation.fromUser} · {invitation.competitionTitle}</p><p className="workspace-note">{invitation.status} · {new Date(invitation.createdAt).toLocaleDateString()}</p></div>
        {invitation.status === "pending" && <div className="workspace-actions"><button disabled={busy} className="workspace-button" onClick={() => void mutate(`/invitations/${invitation.id}/respond`, { status: "accepted" }, "Invitation accepted. Your group roster is updated.")}>Accept</button><button disabled={busy} className="workspace-button secondary" onClick={() => void mutate(`/invitations/${invitation.id}/respond`, { status: "declined" }, "Invitation declined.")}>Decline</button></div>}
      </article>)}
      {outgoing.length > 0 && <><h3>Sent invitations</h3>{outgoing.map(invitation => <div className="workspace-row" key={invitation.id}><p>{invitation.recipientName} · {invitation.teamName} · {invitation.status}</p>{invitation.status === "pending" && <button disabled={busy} className="workspace-button secondary" onClick={() => void mutate(`/invitations/${invitation.id}/respond`, { status: "cancelled" }, "Invitation cancelled.")}>Cancel invitation</button>}</div>)}</>}
    </section>
    <section className="workspace-panel" id="team-matching"><h2>Create a group & find members</h2>
      <label className="workspace-field">Competition<select value={competitionId} onChange={event => { setCompetitionId(event.target.value); setPreference("all"); }}>{competitions.map(item => <option value={item.id} key={item.id}>{item.title}</option>)}</select></label>
      <p className="workspace-note">{explainPolicy(competition.universityPolicy)} · {competition.teamMin > 0 && competition.teamMax > 0 ? `${competition.teamMin}–${competition.teamMax} members` : "Jumlah anggota belum diketahui"}</p>
      {!user.university && <p className="workspace-error">Add your university in Edit profile before creating a team.</p>}
      {competition.universityPolicy === "unknown" && <p className="workspace-error">University rules are unconfirmed. Team creation and invitations are blocked.</p>}
      {!joinedTeam ? <form className="workspace-actions" onSubmit={event => { event.preventDefault(); void mutate("/teams", { name, competitionId }, "Group created. Invite members below."); }}><label className="workspace-field grow">Group name<input required minLength={2} maxLength={80} value={name} onChange={event => setName(event.target.value)} /></label><button className="workspace-button" disabled={busy || !user.university || competition.universityPolicy === "unknown"}>Create group</button></form> : <p>{ownedTeam ? "Inviting to" : "You belong to"} <strong>{joinedTeam.name}</strong> ({joinedTeam.members.length}/{joinedTeam.capacity}){!ownedTeam && " · Only the owner can invite members."}</p>}
      <div className="workspace-columns"><label className="workspace-field">Search by name, role, or skill<input value={search} onChange={event => setSearch(event.target.value)} /></label><label className="workspace-field">University filter<select value={preference} onChange={event => setPreference(event.target.value)}><option value="all">All eligible universities</option><option value="same">Same university</option><option value="cross" disabled={competition.universityPolicy !== "cross_university"}>Other universities {competition.universityPolicy !== "cross_university" ? "(not allowed)" : ""}</option></select></label></div>
      {matchError && <p role="alert" className="workspace-error">{matchError}</p>}
      {visible.length === 0 && <p className="workspace-note">No available, opted-in candidates match. Other users must register and enable discovery and availability in their profile.</p>}
      {visible.map(candidate => {
        const pending = outgoing.some(invitation => invitation.teamId === ownedTeam?.id && invitation.recipientId === candidate.id && invitation.status === "pending");
        return <article className="workspace-row" key={candidate.id}><div><h3>{candidate.name}</h3><p className="workspace-note">{candidate.role} · {candidate.university}</p><p>{candidate.skills.join(" · ")}</p><p className="workspace-note">{candidate.rationale}</p></div><button className="workspace-button" disabled={busy || !ownedTeam || pending || ownedTeam.members.length >= ownedTeam.capacity} onClick={() => ownedTeam && void mutate(`/teams/${ownedTeam.id}/invitations`, { recipientId: candidate.id }, "Invitation sent. The recipient can accept from their dashboard.")}>{pending ? "Invitation pending" : "Invite"}</button></article>;
      })}
    </section>
  </>;
}

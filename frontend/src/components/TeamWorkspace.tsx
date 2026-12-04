import { useCatalog } from "../lib/catalog";
import { useCallback, useEffect, useState } from "react";
import { explainPolicy } from "../data/demo";
import { workspaceRequest } from "../lib/workspace";
import type { Competition, TeamMember, UserProfile, WorkspaceSnapshot } from "../types";

const invitationStatus: Record<string, string> = {
  pending: "Menunggu jawaban", accepted: "Diterima", declined: "Ditolak", cancelled: "Dibatalkan",
};
const canFormTeam = (competition: Competition) => competition.universityPolicy !== "unknown";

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
  const openCompetitions = competitions.filter(canFormTeam);
  const lockedCompetitions = competitions.filter(item => !canFormTeam(item));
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
      } catch (failure) { if (active) setError(failure instanceof Error ? failure.message : "Data tim belum bisa dimuat."); }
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
      .catch(failure => { if (active) setMatchError(failure instanceof Error ? failure.message : "Kandidat belum bisa dimuat."); });
    return () => { active = false; };
  }, [competitionId, preference, revision, user.university, user.id]);
  async function mutate(path: string, body: unknown, success: string) {
    setBusy(true); setError(""); setMessage("");
    try {
      await workspaceRequest(path, "POST", body);
      await refresh(); setRevision(value => value + 1); setMessage(success);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Perubahan belum tersimpan."); }
    finally { setBusy(false); }
  }
  const incoming = snapshot.invitations.filter(invitation => invitation.recipientId === user.id);
  const outgoing = snapshot.invitations.filter(invitation => invitation.recipientId !== user.id);
  const visible = candidates.filter(candidate => `${candidate.name} ${candidate.university} ${candidate.role} ${candidate.skills.join(" ")}`.toLowerCase().includes(search.toLowerCase()));
  const locked = !!competition && !canFormTeam(competition);
  const chooseCompetition = (id: string) => { setCompetitionId(id); setPreference("all"); };
  return <>
    <section className="workspace-panel">
      <div className="workspace-actions"><h2>Grup saya ({snapshot.teams.length})</h2><button className="workspace-button secondary" disabled={busy} onClick={() => { setBusy(true); refresh().then(() => setRevision(value => value + 1)).catch(failure => setError(failure.message)).finally(() => setBusy(false)); }}>Muat ulang</button></div>
      <p className="workspace-note">Undangan yang Anda terima otomatis memasukkan Anda ke grup pengundang.</p>
      {loading && <p role="status">Memuat grup…</p>}
      {error && <p role="alert" className="workspace-error">{error}</p>}
      {message && <p role="status" className="workspace-success">{message}</p>}
      {!loading && snapshot.teams.length === 0 && <p>Belum punya grup. Buat grup baru di bawah, atau terima undangan dari orang lain.</p>}
      <div className="workspace-columns">{snapshot.teams.map(team => <article className="workspace-panel" key={team.id}>
        <h3>{team.name}</h3><p className="workspace-note">{team.competitionTitle} · {team.members.length}/{team.capacity} anggota</p>
        <p className="workspace-note">{team.members.length < team.minimum ? `Butuh ${team.minimum - team.members.length} anggota lagi untuk memenuhi jumlah minimum.` : "Jumlah minimum anggota sudah terpenuhi."}</p>
        <ul>{team.members.map(member => <li className="workspace-row" key={member.id}><div><strong>{member.name}</strong>{member.id === team.ownerId ? " · Ketua" : " · Anggota"}<p className="workspace-note">{member.role || "Peran belum diisi"} · {member.university}</p></div>
          {team.ownerId === user.id && member.id !== user.id && <div className="workspace-actions">
            <button className="workspace-button secondary" disabled={busy} onClick={() => { if (window.confirm(`Jadikan ${member.name} ketua? Anda akan kehilangan hak ketua.`)) void mutate(`/teams/${team.id}/manage`, { action: "transfer", memberId: member.id }, "Ketua grup sudah dipindahkan."); }}>Jadikan ketua</button>
            <button className="workspace-button secondary" disabled={busy} onClick={() => { if (window.confirm(`Keluarkan ${member.name} dari ${team.name}?`)) void mutate(`/teams/${team.id}/manage`, { action: "remove", memberId: member.id }, "Anggota sudah dikeluarkan."); }}>Keluarkan</button>
          </div>}
        </li>)}</ul>
        {team.ownerId === user.id && <form className="grid gap-3" onSubmit={event => {
          event.preventDefault();
          const values = new FormData(event.currentTarget);
          void mutate(`/teams/${team.id}/manage`, { action: "rename", name: String(values.get("name")) }, "Nama grup sudah diganti.");
        }}><label className="workspace-field">Nama grup<input name="name" key={team.name} defaultValue={team.name} required minLength={2} maxLength={80}/></label><button className="workspace-button secondary" disabled={busy}>Simpan nama grup</button></form>}
        {team.ownerId === user.id && <button className="workspace-button secondary" onClick={() => { chooseCompetition(team.competitionId); document.getElementById("team-matching")?.scrollIntoView({ behavior: "auto" }); }}>Cari anggota</button>}
        <button className="workspace-button secondary" disabled={busy || (team.ownerId === user.id && team.members.length > 1)} onClick={() => { if (window.confirm(team.members.length === 1 ? "Keluar dan hapus grup kosong ini?" : `Keluar dari ${team.name}?`)) void mutate(`/teams/${team.id}/manage`, { action: "leave" }, "Anda sudah keluar dari grup."); }}>Keluar dari grup</button>
        {team.ownerId === user.id && team.members.length > 1 && <p className="workspace-note">Pindahkan posisi ketua ke anggota lain sebelum keluar.</p>}
      </article>)}</div>
    </section>
    <section className="workspace-panel"><h2>Undangan</h2>
      {incoming.length === 0 && <p>Belum ada undangan masuk.</p>}
      {incoming.map(invitation => <article className="workspace-row" key={invitation.id}><div><h3>{invitation.teamName}</h3><p className="workspace-note">Dari {invitation.fromUser} · {invitation.competitionTitle}</p><p className="workspace-note">{invitationStatus[invitation.status] || invitation.status} · {new Date(invitation.createdAt).toLocaleDateString("id-ID")}</p></div>
        {invitation.status === "pending" && <div className="workspace-actions"><button disabled={busy} className="workspace-button" onClick={() => void mutate(`/invitations/${invitation.id}/respond`, { status: "accepted" }, "Undangan diterima. Anda sudah masuk ke grup.")}>Terima</button><button disabled={busy} className="workspace-button secondary" onClick={() => void mutate(`/invitations/${invitation.id}/respond`, { status: "declined" }, "Undangan ditolak.")}>Tolak</button></div>}
      </article>)}
      {outgoing.length > 0 && <><h3>Undangan terkirim</h3>{outgoing.map(invitation => <div className="workspace-row" key={invitation.id}><p>{invitation.recipientName} · {invitation.teamName} · {invitationStatus[invitation.status] || invitation.status}</p>{invitation.status === "pending" && <button disabled={busy} className="workspace-button secondary" onClick={() => void mutate(`/invitations/${invitation.id}/respond`, { status: "cancelled" }, "Undangan dibatalkan.")}>Batalkan undangan</button>}</div>)}</>}
    </section>
    <section className="workspace-panel" id="team-matching"><h2>Buat grup & cari anggota</h2>
      {catalogLoading ? <p role="status">Memuat lomba…</p> : catalogError ? <p role="alert" className="workspace-error">{catalogError}</p> : <>
      <label className="workspace-field">Lomba<select value={competitionId} onChange={event => chooseCompetition(event.target.value)}>
        <option value="" disabled>Pilih lomba…</option>
        {openCompetitions.length > 0 && <optgroup label="Bisa membentuk tim">{openCompetitions.map(item => <option value={item.id} key={item.id}>{item.title}</option>)}</optgroup>}
        {lockedCompetitions.length > 0 && <optgroup label="Aturan kampus belum jelas (terkunci)">{lockedCompetitions.map(item => <option value={item.id} key={item.id}>{item.title}</option>)}</optgroup>}
      </select></label>
      {!competition && <p className="workspace-hint">Pilih lomba dulu. Grup dan undangan selalu dibuat untuk satu lomba, karena aturan jumlah anggota dan kampusnya berbeda-beda.{openCompetitions.length === 0 && " Saat ini belum ada lomba yang aturan kampusnya sudah dipastikan, jadi pembentukan tim belum bisa dibuka."}</p>}
      </>}
      {competition && <>
      <p className="workspace-note">{explainPolicy(competition.universityPolicy)} · {competition.teamMin > 0 && competition.teamMax > 0 ? `${competition.teamMin}–${competition.teamMax} anggota` : "Jumlah anggota belum diketahui"}</p>
      {competition.registrationState === "closed" && <p className="workspace-hint">Menurut data kami, pendaftaran lomba ini sudah ditutup. Cek sumber resmi sebelum membentuk tim.</p>}
      {!user.university && <p className="workspace-hint">Isi kampus Anda di Dashboard, bagian Edit profil, sebelum membuat grup. Kampus dipakai untuk mengecek aturan lomba.</p>}
      {locked && <p className="workspace-hint">Aturan kampus lomba ini belum dipastikan, jadi pembuatan grup dan undangan dikunci dulu. Ini supaya tim Anda tidak didiskualifikasi karena salah aturan. Pilih lomba lain, atau tunggu sampai admin memastikan aturannya.</p>}
      {!joinedTeam ? <form className="workspace-actions" onSubmit={event => { event.preventDefault(); void mutate("/teams", { name, competitionId }, "Grup dibuat. Undang anggota dari daftar di bawah."); }}><label className="workspace-field grow">Nama grup<input required minLength={2} maxLength={80} value={name} onChange={event => setName(event.target.value)} /></label><button className="workspace-button" disabled={busy || !user.university || locked}>Buat grup</button></form> : <p>{ownedTeam ? "Mengundang ke" : "Anda anggota"} <strong>{joinedTeam.name}</strong> ({joinedTeam.members.length}/{joinedTeam.capacity}){!ownedTeam && " · Hanya ketua yang bisa mengundang anggota."}</p>}
      <div className="workspace-columns"><label className="workspace-field">Cari nama, peran, atau keahlian<input value={search} onChange={event => setSearch(event.target.value)} /></label><label className="workspace-field">Kampus<select value={preference} onChange={event => setPreference(event.target.value)}><option value="all">Semua kampus yang diizinkan</option><option value="same">Kampus yang sama</option><option value="cross" disabled={competition.universityPolicy !== "cross_university"}>Kampus lain {competition.universityPolicy !== "cross_university" ? "(tidak diizinkan)" : ""}</option></select></label></div>
      {matchError && <p role="alert" className="workspace-error">{matchError}</p>}
      {visible.length === 0 && <p className="workspace-note">Belum ada kandidat yang cocok. Kandidat muncul setelah pengguna lain mendaftar dan menyalakan opsi "bisa ditemukan" dan "siap bergabung" di profilnya.</p>}
      {visible.map(candidate => {
        const pending = outgoing.some(invitation => invitation.teamId === ownedTeam?.id && invitation.recipientId === candidate.id && invitation.status === "pending");
        return <article className="workspace-row" key={candidate.id}><div><h3>{candidate.name}</h3><p className="workspace-note">{candidate.role} · {candidate.university}</p><p>{candidate.skills.join(" · ")}</p><p className="workspace-note">{candidate.rationale}</p></div><button className="workspace-button" disabled={busy || !ownedTeam || pending || ownedTeam.members.length >= ownedTeam.capacity} onClick={() => ownedTeam && void mutate(`/teams/${ownedTeam.id}/invitations`, { recipientId: candidate.id }, "Undangan terkirim. Penerima bisa menerimanya dari dashboard mereka.")}>{pending ? "Menunggu jawaban" : "Undang"}</button></article>;
      })}
      </>}
    </section>
  </>;
}

import { useCatalog } from "../lib/catalog";
import { useCallback, useEffect, useState } from "react";
import { explainPolicy } from "../data/demo";
import { workspaceRequest } from "../lib/workspace";
import type { Competition, RecruitingTeam, TeamGroup, TeamMember, UserProfile, WorkspaceSnapshot } from "../types";
import { ProfileDialog } from "./ProfileDialog";

const invitationStatus: Record<string, string> = {
  pending: "Menunggu jawaban", accepted: "Diterima", declined: "Ditolak", cancelled: "Dibatalkan",
};
const canFormTeam = (competition: Competition) => competition.universityPolicy !== "unknown";
const splitTags = (value: string) => value.split(",").map(item => item.trim()).filter(Boolean);
const blockedText: Record<string, string> = {
  "Team is full": "Tim sudah penuh.",
  "You are in this team": "Anda sudah di tim ini.",
  "You already belong to a team for this competition": "Anda sudah punya tim untuk lomba ini.",
  "This competition requires the same university": "Lomba ini mewajibkan satu kampus.",
  "University is required": "Isi kampus Anda di profil dulu.",
  "University rules are unconfirmed; invitations are blocked": "Aturan kampus lomba ini belum dipastikan.",
};
const notifyBell = () => window.dispatchEvent(new Event("kompekan-notifications-refresh"));

function Person({ id, name, onOpen }: { id: string; name: string; onOpen: (id: string) => void }) {
  return <button type="button" className="person-link" onClick={() => onOpen(id)}>{name}</button>;
}

function MatchScore({ score }: { score?: number }) {
  if (score === undefined) return null;
  return <span className="match-score" title="Skor kecocokan 0 sampai 100: skill yang dicari tim, skill baru yang dibawa, dan minat yang sesuai tema lomba">Cocok {score}</span>;
}

function TeamSettings({ team, busy, onSave }: { team: TeamGroup; busy: boolean; onSave: (body: unknown, success: string) => void }) {
  return <details className="team-settings" open={!team.chatLink && !team.recruiting}>
    <summary>Pengaturan tim: link grup chat & lowongan</summary>
    <form className="grid gap-3" onSubmit={event => {
      event.preventDefault();
      const values = new FormData(event.currentTarget);
      onSave({ action: "settings", chatLink: String(values.get("chatLink") || ""), pitch: String(values.get("pitch") || ""), recruiting: values.get("recruiting") === "on", neededSkills: splitTags(String(values.get("neededSkills") || "")) }, "Pengaturan tim tersimpan.");
    }}>
      <label className="workspace-field">Link grup chat (WhatsApp, Discord, Telegram, LINE, atau Google Meet)
        <input name="chatLink" type="url" inputMode="url" placeholder="https://chat.whatsapp.com/..." defaultValue={team.chatLink || ""} key={`chat-${team.chatLink}`} maxLength={300}/></label>
      <p className="workspace-note">Hanya anggota tim yang bisa melihat link ini.</p>
      <label className="workspace-check"><input name="recruiting" type="checkbox" defaultChecked={!!team.recruiting} key={`rec-${team.recruiting}`}/>Tampilkan tim ini di daftar lowongan supaya orang bisa minta bergabung</label>
      <label className="workspace-field">Skill yang dicari (pisahkan dengan koma)
        <input name="neededSkills" placeholder="UI Design, Go, Public speaking" defaultValue={(team.neededSkills || []).join(", ")} key={`skills-${(team.neededSkills || []).join()}`}/></label>
      <label className="workspace-field">Deskripsi singkat tim
        <textarea name="pitch" rows={2} maxLength={500} placeholder="Contoh: Kami sudah punya ide aplikasi, butuh 1 desainer UI." defaultValue={team.pitch || ""} key={`pitch-${team.pitch}`}/></label>
      <button className="workspace-button secondary" disabled={busy}>Simpan pengaturan tim</button>
    </form>
  </details>;
}

export function TeamWorkspace({ user, initialCompetitionId }: { user: UserProfile; initialCompetitionId?: string }) {
  const {competitions,loading:catalogLoading,error:catalogError}=useCatalog();
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot>({ teams: [], invitations: [], joinRequests: [] });
  const [competitionId, setCompetitionId] = useState(initialCompetitionId || "");
  const [name, setName] = useState("");
  const [preference, setPreference] = useState("all");
  const [search, setSearch] = useState("");
  const [candidates, setCandidates] = useState<TeamMember[]>([]);
  const [openTeams, setOpenTeams] = useState<RecruitingTeam[]>([]);
  const [requestMessage, setRequestMessage] = useState<Record<string, string>>({});
  const [portfolio, setPortfolio] = useState(user.portfolio || "");
  const [profileId, setProfileId] = useState<string | null>(null);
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
  useEffect(() => { setPortfolio(user.portfolio || ""); }, [user.portfolio]);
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
    setCandidates([]); setOpenTeams([]); setMatchError("");
    if (!competitionId) return;
    workspaceRequest<TeamMember[]>(`/competitions/${encodeURIComponent(competitionId)}/matches?university=${preference}`)
      .then(data => { if (active) setCandidates(data); })
      .catch(failure => { if (active) setMatchError(failure instanceof Error ? failure.message : "Kandidat belum bisa dimuat."); });
    workspaceRequest<RecruitingTeam[]>(`/competitions/${encodeURIComponent(competitionId)}/teams`)
      .then(data => { if (active) setOpenTeams(data); })
      .catch(() => { if (active) setOpenTeams([]); });
    return () => { active = false; };
  }, [competitionId, preference, revision, user.university, user.id]);
  async function mutate(path: string, body: unknown, success: string, method = "POST") {
    setBusy(true); setError(""); setMessage("");
    try {
      await workspaceRequest(path, method, body);
      await refresh(); setRevision(value => value + 1); setMessage(success); notifyBell();
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Perubahan belum tersimpan."); }
    finally { setBusy(false); }
  }
  const incoming = snapshot.invitations.filter(invitation => invitation.recipientId === user.id);
  const outgoing = snapshot.invitations.filter(invitation => invitation.recipientId !== user.id);
  const requests = snapshot.joinRequests || [];
  const requestsToMe = requests.filter(request => request.userId !== user.id && snapshot.teams.some(team => team.id === request.teamId && team.ownerId === user.id));
  const myRequests = requests.filter(request => request.userId === user.id);
  const visible = candidates.filter(candidate => `${candidate.name} ${candidate.university} ${candidate.role} ${candidate.skills.join(" ")}`.toLowerCase().includes(search.toLowerCase()));
  const locked = !!competition && !canFormTeam(competition);
  const chooseCompetition = (id: string) => { setCompetitionId(id); setPreference("all"); };
  const pendingFor = (teamId: string) => requestsToMe.filter(request => request.teamId === teamId && request.status === "pending").length;
  return <>
    <ProfileDialog userId={profileId} onClose={() => setProfileId(null)}/>
    <section className="workspace-panel">
      <div className="workspace-actions"><h2>Grup saya ({snapshot.teams.length})</h2><button className="workspace-button secondary" disabled={busy} onClick={() => { setBusy(true); refresh().then(() => setRevision(value => value + 1)).catch(failure => setError(failure.message)).finally(() => setBusy(false)); }}>Muat ulang</button></div>
      <p className="workspace-note">Undangan yang Anda terima otomatis memasukkan Anda ke grup pengundang.</p>
      {loading && <p role="status">Memuat grup…</p>}
      {error && <p role="alert" className="workspace-error">{error}</p>}
      {message && <p role="status" className="workspace-success">{message}</p>}
      {!loading && snapshot.teams.length === 0 && <p>Belum punya grup. Buat grup baru di bawah, minta bergabung ke tim yang membuka lowongan, atau terima undangan dari orang lain.</p>}
      <div className="workspace-columns">{snapshot.teams.map(team => <article className="workspace-panel" key={team.id}>
        <h3>{team.name}</h3><p className="workspace-note">{team.competitionTitle} · {team.members.length}/{team.capacity} anggota{team.recruiting ? " · Lowongan dibuka" : ""}</p>
        <p className="workspace-note">{team.members.length < team.minimum ? `Butuh ${team.minimum - team.members.length} anggota lagi untuk memenuhi jumlah minimum.` : "Jumlah minimum anggota sudah terpenuhi."}</p>
        {team.chatLink ? <a className="workspace-button team-chat-link" href={team.chatLink} target="_blank" rel="noopener noreferrer">Buka grup chat tim</a>
          : <p className="workspace-note">{team.ownerId === user.id ? "Tambahkan link grup WhatsApp atau Discord di pengaturan tim supaya anggota bisa langsung ngobrol." : "Ketua belum menambahkan link grup chat."}</p>}
        {pendingFor(team.id) > 0 && <p className="workspace-hint">{pendingFor(team.id)} orang minta bergabung. Lihat bagian Permintaan bergabung di bawah.</p>}
        <ul>{team.members.map(member => <li className="workspace-row" key={member.id}><div><Person id={member.id} name={member.name} onOpen={setProfileId}/>{member.id === team.ownerId ? " · Ketua" : " · Anggota"}<p className="workspace-note">{member.role || "Peran belum diisi"} · {member.university}</p></div>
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
        {team.ownerId === user.id && <TeamSettings team={team} busy={busy} onSave={(body, success) => void mutate(`/teams/${team.id}/manage`, body, success)}/>}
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
      {outgoing.length > 0 && <><h3>Undangan terkirim</h3>{outgoing.map(invitation => <div className="workspace-row" key={invitation.id}><p><Person id={invitation.recipientId} name={invitation.recipientName} onOpen={setProfileId}/> · {invitation.teamName} · {invitationStatus[invitation.status] || invitation.status}</p>{invitation.status === "pending" && <button disabled={busy} className="workspace-button secondary" onClick={() => void mutate(`/invitations/${invitation.id}/respond`, { status: "cancelled" }, "Undangan dibatalkan.")}>Batalkan undangan</button>}</div>)}</>}
    </section>
    <section className="workspace-panel"><h2>Permintaan bergabung</h2>
      {requestsToMe.length === 0 && myRequests.length === 0 && <p>Belum ada permintaan. Buka lowongan di pengaturan tim supaya orang lain bisa minta bergabung, atau cari tim yang membuka lowongan di bawah.</p>}
      {requestsToMe.map(request => <article className="workspace-row" key={request.id}><div className="workspace-card-body">
        <p><Person id={request.userId} name={request.userName} onOpen={setProfileId}/> · {request.userUniversity || "Kampus belum diisi"}</p>
        <p className="workspace-note">Ingin bergabung ke {request.teamName} · {invitationStatus[request.status] || request.status}</p>
        {request.userSkills.length > 0 && <ul className="tag-list">{request.userSkills.map(skill => <li key={skill}>{skill}</li>)}</ul>}
        {request.message && <p>“{request.message}”</p>}
      </div>
        {request.status === "pending" && <div className="workspace-actions"><button disabled={busy} className="workspace-button" onClick={() => void mutate(`/join-requests/${request.id}/respond`, { status: "accepted" }, `${request.userName} sudah masuk ke ${request.teamName}.`)}>Terima</button><button disabled={busy} className="workspace-button secondary" onClick={() => void mutate(`/join-requests/${request.id}/respond`, { status: "declined" }, "Permintaan ditolak.")}>Tolak</button></div>}
      </article>)}
      {myRequests.length > 0 && <><h3>Permintaan saya</h3>{myRequests.map(request => <div className="workspace-row" key={request.id}><p>{request.teamName} · {request.competitionTitle} · {invitationStatus[request.status] || request.status}</p>{request.status === "pending" && <button disabled={busy} className="workspace-button secondary" onClick={() => void mutate(`/join-requests/${request.id}/respond`, { status: "cancelled" }, "Permintaan dibatalkan.")}>Batalkan</button>}</div>)}</>}
    </section>
    <section className="workspace-panel"><h2>Profil publik saya</h2>
      <p className="workspace-note">Ketua tim melihat nama, kampus, jurusan, keahlian, minat, bio, riwayat tim, dan link portofolio Anda. Email tidak pernah ditampilkan.</p>
      <form className="workspace-actions" onSubmit={event => { event.preventDefault(); void mutate("/profile/me/portfolio", { portfolio }, portfolio ? "Link portofolio tersimpan." : "Link portofolio dihapus.", "PUT"); }}>
        <label className="workspace-field grow">Link portofolio (GitHub, Behance, LinkedIn, Google Drive, dan lainnya)<input type="url" inputMode="url" maxLength={300} placeholder="https://" value={portfolio} onChange={event => setPortfolio(event.target.value)}/></label>
        <button className="workspace-button" disabled={busy}>Simpan link</button>
        {user.id && <button type="button" className="workspace-button secondary" onClick={() => setProfileId(user.id || null)}>Lihat profil publik saya</button>}
      </form>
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
      {!joinedTeam && openTeams.length > 0 && <div className="grid gap-3"><h3>Tim yang sedang mencari anggota ({openTeams.length})</h3>
        <p className="workspace-note">Diurutkan dari yang paling cocok dengan skill dan minat Anda.</p>
        {openTeams.map(team => <article className="workspace-row" key={team.id}><div className="workspace-card-body">
          <p><strong>{team.name}</strong> <MatchScore score={team.fit.score}/></p>
          <p className="workspace-note">{team.members.length}/{team.capacity} anggota · {team.members.map(member => member.name).join(", ")}</p>
          {team.pitch && <p>{team.pitch}</p>}
          {(team.neededSkills || []).length > 0 && <ul className="tag-list" aria-label="Skill yang dicari">{(team.neededSkills || []).map(skill => <li key={skill} className={team.fit.matchedSkills.includes(skill) ? "matched" : ""}>{skill}</li>)}</ul>}
          <ul className="match-reasons">{team.fit.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>
        </div>
          {team.requestStatus === "pending" ? <p className="workspace-note">Permintaan terkirim, menunggu ketua.</p>
            : team.blockedReason ? <p className="workspace-note">{blockedText[team.blockedReason] || team.blockedReason}</p>
            : <form className="recruit-request" onSubmit={event => { event.preventDefault(); void mutate(`/teams/${team.id}/requests`, { message: requestMessage[team.id] || "" }, `Permintaan terkirim ke ${team.name}. Ketua akan mendapat notifikasi.`); }}>
              <label className="workspace-field">Pesan singkat (opsional)<input maxLength={500} value={requestMessage[team.id] || ""} onChange={event => setRequestMessage(current => ({ ...current, [team.id]: event.target.value }))} placeholder="Ceritakan skill Anda"/></label>
              <button className="workspace-button" disabled={busy || !user.university}>Minta bergabung</button>
            </form>}
        </article>)}
      </div>}
      {!joinedTeam ? <form className="workspace-actions" onSubmit={event => { event.preventDefault(); void mutate("/teams", { name, competitionId }, "Grup dibuat. Undang anggota dari daftar di bawah, atau buka lowongan di pengaturan tim."); }}><label className="workspace-field grow">Nama grup<input required minLength={2} maxLength={80} value={name} onChange={event => setName(event.target.value)} /></label><button className="workspace-button" disabled={busy || !user.university || locked}>Buat grup</button></form> : <p>{ownedTeam ? "Mengundang ke" : "Anda anggota"} <strong>{joinedTeam.name}</strong> ({joinedTeam.members.length}/{joinedTeam.capacity}){!ownedTeam && " · Hanya ketua yang bisa mengundang anggota."}</p>}
      {ownedTeam && !(ownedTeam.neededSkills || []).length && <p className="workspace-hint">Isi "Skill yang dicari" di pengaturan tim supaya skor kecocokan kandidat lebih akurat.</p>}
      <div className="workspace-columns"><label className="workspace-field">Cari nama, peran, atau keahlian<input value={search} onChange={event => setSearch(event.target.value)} /></label><label className="workspace-field">Kampus<select value={preference} onChange={event => setPreference(event.target.value)}><option value="all">Semua kampus yang diizinkan</option><option value="same">Kampus yang sama</option><option value="cross" disabled={competition.universityPolicy !== "cross_university"}>Kampus lain {competition.universityPolicy !== "cross_university" ? "(tidak diizinkan)" : ""}</option></select></label></div>
      {matchError && <p role="alert" className="workspace-error">{matchError}</p>}
      {visible.length === 0 && <p className="workspace-note">Belum ada kandidat yang cocok. Kandidat muncul setelah pengguna lain mendaftar dan menyalakan opsi "bisa ditemukan" dan "siap bergabung" di profilnya.</p>}
      {visible.length > 0 && <p className="workspace-note">Kandidat diurutkan dari skor kecocokan tertinggi. Skor dihitung dari skill yang dicari tim, skill baru yang mereka bawa, dan minat yang sesuai tema lomba.</p>}
      {visible.map(candidate => {
        const pending = outgoing.some(invitation => invitation.teamId === ownedTeam?.id && invitation.recipientId === candidate.id && invitation.status === "pending");
        return <article className="workspace-row" key={candidate.id}><div className="workspace-card-body">
          <p><Person id={candidate.id} name={candidate.name} onOpen={setProfileId}/> <MatchScore score={candidate.score}/></p>
          <p className="workspace-note">{[candidate.role, candidate.major, candidate.university].filter(Boolean).join(" · ")}</p>
          {candidate.skills.length > 0 && <ul className="tag-list">{candidate.skills.map(skill => <li key={skill} className={candidate.matchedSkills?.includes(skill) ? "matched" : ""}>{skill}</li>)}</ul>}
          {candidate.reasons ? <ul className="match-reasons">{candidate.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul> : <p className="workspace-note">{candidate.rationale}</p>}
        </div><button className="workspace-button" disabled={busy || !ownedTeam || pending || ownedTeam.members.length >= ownedTeam.capacity} onClick={() => ownedTeam && void mutate(`/teams/${ownedTeam.id}/invitations`, { recipientId: candidate.id }, "Undangan terkirim. Penerima akan mendapat notifikasi.")}>{pending ? "Menunggu jawaban" : "Undang"}</button></article>;
      })}
      </>}
    </section>
  </>;
}

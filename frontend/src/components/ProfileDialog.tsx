import { useEffect, useRef, useState } from "react";
import { workspaceRequest } from "../lib/workspace";
import type { PublicProfile } from "../types";

/** Read-only public profile of another user, opened from team lists. */
export function ProfileDialog({ userId, onClose }: { userId: string | null; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!userId) { dialog.current?.close(); return; }
    let active = true;
    setProfile(null); setError("");
    if (!dialog.current?.open) dialog.current?.showModal();
    workspaceRequest<PublicProfile>(`/profiles/${encodeURIComponent(userId)}`)
      .then(data => { if (active) setProfile(data); })
      .catch(failure => { if (active) setError(failure instanceof Error && failure.message !== "Profile not found" ? failure.message : "Profil ini tidak bisa dilihat. Pemiliknya mungkin menyembunyikan profilnya."); });
    return () => { active = false; };
  }, [userId]);
  return <dialog ref={dialog} className="workspace-dialog profile-dialog" aria-labelledby="profile-dialog-title" onClose={onClose} onClick={event => { if (event.target === dialog.current) dialog.current?.close(); }}>
    <div className="profile-dialog-head">
      <div className="profile-avatar" aria-hidden="true">{profile?.avatar || "?"}</div>
      <div><h2 id="profile-dialog-title">{profile?.name || (error ? "Profil" : "Memuat profil…")}</h2>
        {profile && <p className="workspace-note">{[profile.role, profile.major, profile.university].filter(Boolean).join(" · ") || "Belum mengisi peran dan kampus"}</p>}</div>
      <button type="button" className="poster-close" aria-label="Tutup profil" onClick={() => dialog.current?.close()}>×</button>
    </div>
    {error && <p role="alert" className="workspace-error">{error}</p>}
    {profile && <div className="profile-dialog-body">
      {profile.bio && <p>{profile.bio}</p>}
      <section><h3>Keahlian</h3>{profile.skills.length ? <ul className="tag-list">{profile.skills.map(skill => <li key={skill}>{skill}</li>)}</ul> : <p className="workspace-note">Belum diisi.</p>}</section>
      {profile.interests.length > 0 && <section><h3>Minat</h3><ul className="tag-list soft">{profile.interests.map(item => <li key={item}>{item}</li>)}</ul></section>}
      <section><h3>Riwayat tim di Kompekan</h3>{profile.teams.length ? <ul className="profile-history">{profile.teams.map(team => <li key={`${team.competitionId}-${team.teamName}`}><strong>{team.competitionTitle || team.competitionId}</strong><span className="workspace-note">{team.role} · {team.teamName}</span></li>)}</ul> : <p className="workspace-note">Belum pernah bergabung dengan tim.</p>}</section>
      {profile.portfolio && <a className="workspace-button secondary profile-portfolio" href={profile.portfolio} target="_blank" rel="noopener noreferrer nofollow">Buka portofolio</a>}
      <p className="workspace-note">{profile.available ? "Sedang siap bergabung dengan tim." : "Sedang tidak mencari tim."} Kampus diisi sendiri dan belum diverifikasi.</p>
    </div>}
  </dialog>;
}

import { TeamWorkspace } from "../components/TeamWorkspace";
import type { UserProfile } from "../types";
import "../workspace.css";

export function Teams({ competitionId, user, onSignIn }: { competitionId?: string; user: UserProfile | null; onSignIn: () => void }) {
  return <main className="workspace-page"><header><h1>Cari tim</h1><p className="workspace-note">Pilih lomba, buat grup, lalu undang anggota yang memenuhi aturan lomba.</p></header>
    {user ? <TeamWorkspace user={user} initialCompetitionId={competitionId || undefined}/> : <section className="workspace-signin" aria-labelledby="teams-signin-title"><h2 id="teams-signin-title">Masuk untuk mencari tim</h2><p>Setelah masuk, kamu bisa membuat grup, melihat undangan, dan mencari anggota.</p><button type="button" className="workspace-button" onClick={onSignIn}>Masuk</button></section>}
  </main>;
}

import { TeamFinder } from "../components/TeamFinder";
import { TeamWorkspace } from "../components/TeamWorkspace";
import type { UserProfile } from "../types";
import "../workspace.css";

export function Teams({ competitionId, user, onSignIn }: { competitionId?: string; user: UserProfile | null; onSignIn: () => void }) {
  return <main className="explore-page explore-simple teams-page">
    <header className="catalog-heading"><div><h1>Cari tim</h1><p className="workspace-note">Temukan tim yang membuka lowongan, atau buat grupmu sendiri dan undang anggota yang memenuhi aturan lomba.</p></div></header>
    <TeamFinder user={user} onSignIn={onSignIn}/>
    {user && <section className="workspace-page workspace-mine" aria-labelledby="teams-mine-title"><h2 id="teams-mine-title">Grup saya & undangan</h2>
      <TeamWorkspace user={user} initialCompetitionId={competitionId || undefined}/>
    </section>}
  </main>;
}

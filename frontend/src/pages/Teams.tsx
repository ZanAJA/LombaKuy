import { TeamWorkspace } from "../components/TeamWorkspace";
import type { UserProfile } from "../types";
import "../workspace.css";

export function Teams({ competitionId, user, onSignIn }: { competitionId?: string; user: UserProfile | null; onSignIn: () => void }) {
  return <main className="workspace-page"><header><h1>Teams & invitations</h1><p className="workspace-note">Create a group, invite eligible members, and manage your roster.</p></header>
    {user ? <TeamWorkspace user={user} initialCompetitionId={competitionId}/> : <section className="workspace-panel"><p>Sign in to manage teams. Only profiles that opt into discovery appear in matching.</p><button className="workspace-button" onClick={onSignIn}>Sign in</button></section>}
  </main>;
}

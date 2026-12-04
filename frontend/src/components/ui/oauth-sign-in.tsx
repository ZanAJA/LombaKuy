import { useEffect, useState } from "react";
import { Github } from "lucide-react";
import { workspaceRequest } from "../../lib/workspace";

export function OAuthSignIn({ busy }: { busy: boolean }) {
  const [providers, setProviders] = useState<{ google: boolean; github: boolean } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    void workspaceRequest<{ google: boolean; github: boolean }>("/auth/providers").then(value => { if (active) setProviders(value); }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);
  return <div className="auth-oauth">
    <div className="auth-divider"><span>atau</span></div>
    <div className="auth-oauth-buttons">
      <button type="button" disabled={busy || !providers?.google} title={providers?.google ? undefined : "Google belum dikonfigurasi"} onClick={() => window.location.assign("/api/auth/oauth/google/start")}><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12V14h5.4c-.3 1.3-.9 2.3-2 3-1 .7-2.1 1-3.4 1a6 6 0 1 1 0-12c1.5 0 2.8.5 3.8 1.5l2.9-2.9A9.7 9.7 0 0 0 12 2a10 10 0 1 0 0 20c2.7 0 5-.9 6.6-2.5 1.9-1.7 3-4.2 3-7.3Z" /></svg>Lanjutkan dengan Google</button>
      <button type="button" disabled={busy || !providers?.github} title={providers?.github ? undefined : "GitHub belum dikonfigurasi"} onClick={() => window.location.assign("/api/auth/oauth/github/start")}><Github size={18} aria-hidden="true" />Lanjutkan dengan GitHub</button>
    </div>
    {failed && <p role="status">Status masuk sosial belum dapat dimuat.</p>}
  </div>;
}

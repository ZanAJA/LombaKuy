import { useEffect, useState } from "react";
import { workspaceRequest } from "../../lib/workspace";

export function OAuthSignIn({ busy }: { busy: boolean }) {
  const [providers, setProviders] = useState<{ google: boolean; facebook: boolean } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    void workspaceRequest<{ google: boolean; facebook: boolean }>("/auth/providers").then(value => { if (active) setProviders(value); }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);
  return <div className="auth-oauth">
    <div className="auth-divider"><span>atau</span></div>
    <div className="auth-oauth-buttons">
      <button type="button" disabled={busy || !providers?.google} title={providers?.google ? undefined : "Google belum dikonfigurasi"} onClick={() => window.location.assign("/api/auth/oauth/google/start")}><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12V14h5.4c-.3 1.3-.9 2.3-2 3-1 .7-2.1 1-3.4 1a6 6 0 1 1 0-12c1.5 0 2.8.5 3.8 1.5l2.9-2.9A9.7 9.7 0 0 0 12 2a10 10 0 1 0 0 20c2.7 0 5-.9 6.6-2.5 1.9-1.7 3-4.2 3-7.3Z" /></svg>Lanjutkan dengan Google</button>
      <button type="button" disabled={busy || !providers?.facebook} title={providers?.facebook ? undefined : "Facebook belum dikonfigurasi"} onClick={() => window.location.assign("/api/auth/oauth/facebook/start")}><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07c0 6.03 4.39 11.02 10.13 11.93v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.96.93-1.96 1.89v2.25h3.33l-.53 3.49h-2.8V24C19.61 23.09 24 18.1 24 12.07Z" /></svg>Lanjutkan dengan Facebook</button>
    </div>
    {failed && <p role="status">Status masuk sosial belum dapat dimuat.</p>}
  </div>;
}

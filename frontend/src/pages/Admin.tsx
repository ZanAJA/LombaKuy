import { ReviewQueue } from "../components/ReviewQueue";
import { useCallback, useEffect, useState } from "react";
import type { UserProfile } from "../types";
import { workspaceRequest } from "../lib/workspace";
import { InteractiveLogsTable, type AdminLog } from "../components/ui/interactive-logs-table-shadcnui";
export function Admin({ user, onSignIn }: { user: UserProfile | null; onSignIn: () => void }) {
  const [logs, setLogs] = useState<AdminLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision(value => value + 1), []);
  useEffect(() => {
    let active = true; setLogs([]); setError("");
    if (!user?.isAdmin) return;
    setLoading(true);
    void workspaceRequest<{ logs: AdminLog[] }>("/admin/logs").then(result => { if (active) setLogs(result.logs); }).catch(failure => { if (active) setError(failure instanceof Error ? failure.message : "Log tidak dapat dimuat."); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user?.id, user?.isAdmin, revision]);
  if (!user) return <main className="admin-page"><h1>Admin</h1><p>Masuk dengan akun admin untuk melanjutkan.</p><button className="workspace-button" onClick={onSignIn}>Masuk</button></main>;
  if (!user.isAdmin) return <main className="admin-page"><h1>Akses terbatas.</h1><p>Akun ini tidak memiliki akses admin.</p></main>;
  return <main className="admin-page"><header><span className="admin-eyebrow">LOMBAKUY / ADMIN</span><h1>Log aktivitas.</h1><p>500 permintaan API terakhir sejak server dinyalakan. Waktu mengikuti zona perangkat.</p></header>{error && <p role="alert" className="workspace-error">{error}</p>}<ReviewQueue /><InteractiveLogsTable logs={logs} loading={loading} onRefresh={refresh} /></main>;
}

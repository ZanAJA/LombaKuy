import { Bell } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { navigate } from "../lib/navigation";
import { workspaceRequest } from "../lib/workspace";
import type { NotificationItem } from "../types";
import "./notification-bell.css";

interface Feed { items: NotificationItem[]; unread: number }

function timeAgo(value: string) {
  const minutes = Math.round((Date.now() - new Date(value).getTime()) / 60000);
  if (minutes < 1) return "baru saja";
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  return new Date(value).toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

/** Bell with unread count; polls while the tab is visible. */
export function NotificationBell({ userId }: { userId: string }) {
  const [feed, setFeed] = useState<Feed>({ items: [], unread: 0 });
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const load = useCallback(async () => {
    try { setFeed(await workspaceRequest<Feed>("/notifications")); } catch { /* keep the last list */ }
  }, []);
  useEffect(() => {
    void load();
    const timer = window.setInterval(() => { if (!document.hidden) void load(); }, 60000);
    const refresh = () => void load();
    window.addEventListener("kompekan-notifications-refresh", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("kompekan-notifications-refresh", refresh); };
  }, [load, userId]);
  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => { if (box.current && !box.current.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close); document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", escape); };
  }, [open]);
  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && feed.unread > 0) {
      setFeed(current => ({ ...current, unread: 0 }));
      void workspaceRequest("/notifications/seen", "POST").catch(() => undefined);
    }
  }
  function openItem(item: NotificationItem) {
    setOpen(false);
    navigate(item.view, item.competitionId || "");
  }
  return <div className="notification-bell" ref={box}>
    <button type="button" className="notification-trigger nav-icon-button" aria-expanded={open} aria-haspopup="true" aria-label={feed.unread ? `Notifikasi, ${feed.unread} belum dibaca` : "Notifikasi"} onClick={toggle}>
      <Bell size={20} aria-hidden="true"/>{feed.unread > 0 && <span className="notification-count" aria-hidden="true">{feed.unread > 9 ? "9+" : feed.unread}</span>}
    </button>
    {open && <div className="notification-panel" role="region" aria-label="Notifikasi">
      <p className="notification-heading">Notifikasi</p>
      {feed.items.length === 0 ? <p className="notification-empty">Belum ada notifikasi. Undangan tim, permintaan bergabung, dan deadline lomba yang Anda ikuti akan muncul di sini.</p>
        : <ul>{feed.items.map(item => <li key={item.id}><button type="button" className={item.unread ? "unread" : ""} onClick={() => openItem(item)}>
          <span className="notification-title">{item.title}</span><span className="notification-body">{item.body}</span>
          <span className="notification-time">{item.actionable ? "Perlu dijawab · " : ""}{timeAgo(item.at)}</span>
        </button></li>)}</ul>}
    </div>}
  </div>;
}

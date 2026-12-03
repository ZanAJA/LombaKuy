import { CalendarCheck, CalendarPlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { calendarStatus, formatRange } from "../lib/calendar";
import { workspaceRequest } from "../lib/workspace";
import type { CalendarClash, CalendarRemoveResult, CalendarSaveResult, CalendarView, Competition, UserProfile } from "../types";

interface CalendarButtonProps {
  competition: Competition;
  user: UserProfile | null;
  onSignIn: () => void;
  onOpenCalendar: () => void;
}

/** "Ikut lomba ini": adds the competition to the user's calendar, warning first when its dates clash. */
export function CalendarButton({ competition, user, onSignIn, onOpenCalendar }: CalendarButtonProps) {
  const [status, setStatus] = useState<"loading" | "manual" | "team" | "none">(user ? "loading" : "none");
  const [busy, setBusy] = useState(false);
  const [clashes, setClashes] = useState<CalendarClash[] | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const userId = user?.id;

  useEffect(() => {
    if (!userId) { setStatus("none"); return; }
    let active = true;
    setStatus("loading");
    workspaceRequest<CalendarView>("/calendar")
      .then(view => { if (active) setStatus(calendarStatus(view, competition.id)); })
      .catch(() => { if (active) setStatus("none"); });
    return () => { active = false; };
  }, [userId, competition.id]);

  useEffect(() => {
    if (clashes && !dialog.current?.open) dialog.current?.showModal();
    if (!clashes && dialog.current?.open) dialog.current.close();
  }, [clashes]);

  const save = async (confirm: boolean) => {
    if (!user) { onSignIn(); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      const result = await workspaceRequest<CalendarSaveResult>("/calendar", "POST", { competitionId: competition.id, confirm });
      if (!result.saved) { setClashes(result.clashes); return; }
      setClashes(null);
      setStatus(calendarStatus(result.calendar, competition.id));
      setMessage(result.clashes.length
        ? `Ditambahkan ke Kalender saya, dengan ${result.clashes.length} jadwal bertabrakan.`
        : "Ditambahkan ke Kalender saya.");
    } catch {
      setError("Kalender belum tersimpan. Coba lagi sebentar lagi.");
    } finally { setBusy(false); }
  };

  const remove = async () => {
    setBusy(true); setError(""); setMessage("");
    try {
      const result = await workspaceRequest<CalendarRemoveResult>(`/calendar/${encodeURIComponent(competition.id)}`, "DELETE");
      setStatus(calendarStatus(result.calendar, competition.id));
      setMessage(result.stillListedByTeam ? "Tanda ikut dihapus. Lomba ini tetap ada di kalender karena kamu anggota tim." : "Dihapus dari Kalender saya.");
    } catch {
      setError("Kalender belum tersimpan. Coba lagi sebentar lagi.");
    } finally { setBusy(false); }
  };

  const registered = status === "manual" || status === "team";
  return (
    <div className="calendar-join">
      <div className="calendar-join-actions">
        {status === "team"
          ? <button type="button" className="calendar-join-button is-on" disabled aria-describedby="calendar-join-team"><CalendarCheck size={15} aria-hidden="true" />Ada di kalender</button>
          : <button type="button" className={`calendar-join-button ${registered ? "is-on" : ""}`} disabled={busy || status === "loading"}
              aria-pressed={registered} onClick={() => (registered ? void remove() : void save(false))}>
              {registered ? <CalendarCheck size={15} aria-hidden="true" /> : <CalendarPlus size={15} aria-hidden="true" />}
              {busy ? "Menyimpan…" : registered ? "Sudah ikut · hapus" : "Ikut lomba ini"}
            </button>}
        {user && <button type="button" className="calendar-join-link" onClick={onOpenCalendar}>Kalender saya</button>}
      </div>
      {status === "team" && <p id="calendar-join-team" className="calendar-join-note">Kamu anggota tim untuk lomba ini, jadi lomba ini otomatis ada di kalendermu.</p>}
      {!user && <p className="calendar-join-note">Masuk untuk menyimpan lomba yang kamu ikuti ke kalender pribadi.</p>}
      <p role="status" className="calendar-join-note">{message}</p>
      {error && <p role="alert" className="calendar-join-error">{error}</p>}

      <dialog ref={dialog} className="workspace-dialog calendar-clash-dialog" aria-labelledby="calendar-clash-title"
        onCancel={event => { event.preventDefault(); setClashes(null); }}>
        <h2 id="calendar-clash-title">Jadwal bertabrakan</h2>
        <p className="workspace-note">Ada agenda <strong>{competition.title}</strong> yang jatuh di hari yang sama dengan lomba di kalendermu:</p>
        <ul className="calendar-clash-list">
          {(clashes ?? []).map((clash, index) => <li key={index}>
            <strong>{clash.second.title}</strong>: {clash.second.event} ({formatRange(clash.second.start, clash.second.end)})
            <span> bertabrakan dengan {clash.first.event} ({formatRange(clash.first.start, clash.first.end)}).</span>
          </li>)}
        </ul>
        <p className="workspace-note">Kamu tetap bisa ikut. Bentrokan ini akan ditandai di Kalender saya.</p>
        <div className="workspace-actions calendar-clash-actions">
          <button type="button" className="workspace-button secondary" autoFocus onClick={() => setClashes(null)}>Batal</button>
          <button type="button" className="workspace-button" disabled={busy} onClick={() => void save(true)}>{busy ? "Menyimpan…" : "Tetap ikut"}</button>
        </div>
      </dialog>
    </div>
  );
}

import { Download } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { type DayEntry, clashDays, dayKey, entriesByDay, eventLabel, formatMonth, formatRange, jakartaToday, parseDay } from "../lib/calendar";
import { workspaceRequest } from "../lib/workspace";
import type { CalendarRemoveResult, CalendarView, View } from "../types";
import "../workspace.css";
import "../calendar.css";

interface CalendarProps {
  go: (view: View) => void;
  selectCompetition: (id: string) => void;
}

const weekdays = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const weekdayNames = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

function firstMonth(view: CalendarView, today: string) {
  const starts = view.items.flatMap(item => item.events.filter(event => event.kind !== "registration_start").map(event => event.start ?? "")).filter(Boolean).sort();
  const pick = starts.find(start => start >= today) ?? starts[starts.length - 1] ?? today;
  const date = parseDay(pick);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

export function Calendar({ go, selectCompetition }: CalendarProps) {
  const [view, setView] = useState<CalendarView | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState("");
  const [month, setMonth] = useState<Date | null>(null);
  const today = useMemo(jakartaToday, []);

  const load = useCallback(() => {
    setError("");
    workspaceRequest<CalendarView>("/calendar")
      .then(result => { setView(result); setMonth(current => current ?? firstMonth(result, today)); })
      .catch(() => setError("Kalender belum bisa dimuat. Coba lagi sebentar lagi."));
  }, [today]);
  useEffect(load, [load]);

  const remove = async (id: string, title: string) => {
    setBusy(id); setMessage(""); setError("");
    try {
      const result = await workspaceRequest<CalendarRemoveResult>(`/calendar/${encodeURIComponent(id)}`, "DELETE");
      setView(result.calendar);
      setMessage(result.stillListedByTeam ? `Tanda ikut untuk ${title} dihapus. Lomba ini tetap tampil karena kamu anggota timnya.` : `${title} dihapus dari kalender.`);
    } catch { setError("Perubahan belum tersimpan. Coba lagi."); }
    finally { setBusy(""); }
  };

  const days = useMemo(() => (view ? entriesByDay(view) : new Map<string, DayEntry[]>()), [view]);
  const clashing = useMemo(() => (view ? clashDays(view) : new Set<string>()), [view]);

  if (error && !view) return <main className="workspace-page calendar-page"><h1>Kalender saya</h1><p role="alert" className="workspace-error">{error}</p><div className="workspace-actions"><button type="button" className="workspace-button" onClick={load}>Coba lagi</button></div></main>;
  if (!view || !month) return <main className="workspace-page calendar-page" aria-busy="true"><h1>Kalender saya</h1><p role="status" className="workspace-note">Memuat kalender…</p></main>;

  const dated = view.items.filter(item => item.datesKnown);
  const undated = view.items.filter(item => !item.datesKnown || item.undated.length > 0);
  const offset = (month.getUTCDay() + 6) % 7; // weeks start on Monday
  const daysInMonth = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0)).getUTCDate();
  const cells: (Date | null)[] = [...Array(offset).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth(), i + 1)))];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const shiftMonth = (by: number) => setMonth(new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + by, 1)));

  return (
    <main className="workspace-page calendar-page">
      <header className="calendar-header">
        <div>
          <h1>Kalender saya</h1>
          <p className="workspace-note">Lomba yang kamu tandai “Ikut lomba ini” dan lomba tempat kamu menjadi anggota tim. Tanggal diambil dari data lomba dalam waktu WIB (Asia/Jakarta); tanggal yang belum ada tidak kami tebak.</p>
        </div>
        {view.items.length > 0 && <a className="workspace-button secondary calendar-download" href="/api/calendar.ics" download="kalender-lomba-saya.ics"><Download size={15} aria-hidden="true" />Unduh .ics</a>}
      </header>
      <p role="status" className="workspace-note">{message}</p>
      {error && <p role="alert" className="workspace-error">{error}</p>}

      {view.items.length === 0 ? (
        <section className="workspace-panel">
          <h2>Kalendermu masih kosong</h2>
          <p className="workspace-note">Buka detail lomba lalu pilih “Ikut lomba ini”. Lomba yang kamu ikuti bersama tim juga akan muncul di sini.</p>
          <div className="workspace-actions"><button type="button" className="workspace-button" onClick={() => go("explore")}>Jelajahi lomba</button></div>
        </section>
      ) : <>
        {view.clashes.length > 0 && (
          <section className="calendar-clashes" aria-labelledby="calendar-clashes-title">
            <h2 id="calendar-clashes-title">Jadwal bertabrakan ({view.clashes.length})</h2>
            <ul>
              {view.clashes.map((clash, index) => <li key={index}>
                <strong>{formatRange(clash.start, clash.end)}</strong>: {clash.first.title} ({clash.first.event}) dan {clash.second.title} ({clash.second.event})
              </li>)}
            </ul>
          </section>
        )}

        <section className="calendar-month" aria-labelledby="calendar-month-title">
          <div className="calendar-month-head">
            <h2 id="calendar-month-title" aria-live="polite">{formatMonth(month)}</h2>
            <div className="workspace-actions">
              <button type="button" className="workspace-button secondary" onClick={() => shiftMonth(-1)}>Bulan sebelumnya</button>
              <button type="button" className="workspace-button secondary" onClick={() => shiftMonth(1)}>Bulan berikutnya</button>
            </div>
          </div>
          <div className="calendar-grid-scroll">
            <table className="calendar-grid">
              <caption className="sr-only">Agenda lomba bulan {formatMonth(month)}</caption>
              <thead><tr>{weekdays.map((day, index) => <th key={day} scope="col"><abbr title={weekdayNames[index]}>{day}</abbr></th>)}</tr></thead>
              <tbody>
                {weeks.map((week, row) => <tr key={row}>
                  {week.map((date, column) => {
                    if (!date) return <td key={column} className="is-empty" />;
                    const key = dayKey(date);
                    const entries = days.get(key) ?? [];
                    const clash = clashing.has(key);
                    return <td key={column} className={`${clash ? "is-clash" : ""} ${key === today ? "is-today" : ""}`} aria-current={key === today ? "date" : undefined}>
                      <span className="calendar-day">{date.getUTCDate()}{clash && <span className="sr-only"> (jadwal bertabrakan)</span>}</span>
                      {entries.length > 0 && <ul>
                        {entries.map(({ item, event }, index) => <li key={index} className={event.kind === "registration_start" ? "is-quiet" : ""}>
                          <button type="button" onClick={() => selectCompetition(item.competitionId)} title={`${eventLabel(event)}: ${item.title}`}>
                            <span className="calendar-chip-event">{event.title}</span> <span className="calendar-chip-title">{item.title}</span>
                          </button>
                        </li>)}
                      </ul>}
                    </td>;
                  })}
                </tr>)}
              </tbody>
            </table>
          </div>
        </section>

        {dated.length > 0 && (
          <section className="calendar-agenda" aria-labelledby="calendar-agenda-title">
            <h2 id="calendar-agenda-title">Daftar agenda</h2>
            {dated.map(item => <article key={item.competitionId} className="calendar-agenda-item">
              <div className="calendar-agenda-head">
                <h3>{item.title}</h3>
                <p className="workspace-note">{item.organizer ? `${item.organizer} · ` : ""}{item.source === "team" ? `Dari tim ${item.teamName ?? ""}` : item.source === "both" ? `Ditandai ikut · tim ${item.teamName ?? ""}` : "Ditandai ikut"}</p>
              </div>
              <ul className="calendar-agenda-events">
                {item.events.map((event, index) => <li key={index}><span>{formatRange(event.start, event.end)}</span> {eventLabel(event)}</li>)}
              </ul>
              <div className="workspace-actions">
                {!item.missing && <button type="button" className="workspace-button secondary" onClick={() => selectCompetition(item.competitionId)}>Lihat lomba</button>}
                {item.source !== "team" && <button type="button" className="workspace-button secondary" disabled={busy === item.competitionId} onClick={() => void remove(item.competitionId, item.title)}>Hapus dari kalender</button>}
              </div>
            </article>)}
          </section>
        )}

        {undated.length > 0 && (
          <section className="calendar-agenda" aria-labelledby="calendar-undated-title">
            <h2 id="calendar-undated-title">Tanggal belum pasti</h2>
            <p className="workspace-note">Data lomba ini belum memuat tanggal yang bisa dibaca. Cek sumber resmi penyelenggara.</p>
            {undated.map(item => <article key={item.competitionId} className="calendar-agenda-item">
              <div className="calendar-agenda-head">
                <h3>{item.title}</h3>
                {item.missing && <p className="workspace-note">Lomba ini sudah tidak ada di katalog.</p>}
              </div>
              {item.undated.length > 0
                ? <ul className="calendar-agenda-events">{item.undated.map((event, index) => <li key={index}><span>{event.label || "Belum ada tanggal"}</span> {event.title}</li>)}</ul>
                : <p className="workspace-note">Belum ada tanggal.</p>}
              {!item.datesKnown && <div className="workspace-actions">
                {!item.missing && <button type="button" className="workspace-button secondary" onClick={() => selectCompetition(item.competitionId)}>Lihat lomba</button>}
                {item.source !== "team" && <button type="button" className="workspace-button secondary" disabled={busy === item.competitionId} onClick={() => void remove(item.competitionId, item.title)}>Hapus dari kalender</button>}
              </div>}
            </article>)}
          </section>
        )}
      </>}
    </main>
  );
}

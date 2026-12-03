import type { CalendarEvent, CalendarItem, CalendarView } from "../types";

const dayFormat = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const monthFormat = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });

/** Dates from the API are plain YYYY-MM-DD days in Asia/Jakarta; they are read as UTC days so no offset shifts them. */
export function parseDay(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}
export function dayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}
export function formatDay(value: string) {
  return dayFormat.format(parseDay(value));
}
export function formatRange(start?: string, end?: string) {
  if (!start) return "Tanggal belum pasti";
  return !end || end === start ? formatDay(start) : `${formatDay(start)} – ${formatDay(end)}`;
}
export function formatMonth(date: Date) {
  return monthFormat.format(date);
}
export function eventLabel(event: CalendarEvent) {
  return event.time ? `${event.title}, pukul ${event.time} WIB` : event.title;
}

/** Today's date in Asia/Jakarta, as YYYY-MM-DD. */
export function jakartaToday() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (type: string) => parts.find(item => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function calendarStatus(view: CalendarView, competitionId: string): "manual" | "team" | "none" {
  const item = view.items.find(entry => entry.competitionId === competitionId);
  if (!item) return "none";
  return item.source === "team" ? "team" : "manual";
}

export interface DayEntry { item: CalendarItem; event: CalendarEvent }

/** Lists every calendar day an event covers; long ranges are capped so a bad record cannot flood the grid. */
export function entriesByDay(view: CalendarView) {
  const days = new Map<string, DayEntry[]>();
  for (const item of view.items) {
    for (const event of item.events) {
      if (!event.start) continue;
      const end = parseDay(event.end || event.start);
      for (let day = parseDay(event.start), count = 0; day <= end && count < 120; day = new Date(day.getTime() + 86400000), count++) {
        const key = dayKey(day);
        days.set(key, [...(days.get(key) ?? []), { item, event }]);
      }
    }
  }
  return days;
}

export function clashDays(view: CalendarView) {
  const days = new Set<string>();
  for (const clash of view.clashes) {
    const end = parseDay(clash.end);
    for (let day = parseDay(clash.start), count = 0; day <= end && count < 120; day = new Date(day.getTime() + 86400000), count++) days.add(dayKey(day));
  }
  return days;
}

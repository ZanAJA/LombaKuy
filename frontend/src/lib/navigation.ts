import type { View } from "../types";

export function readRoute(): { view: View; competitionId: string } {
  const [path, query] = window.location.hash.replace(/^#\/?/, "").split("?");
  const allowed: View[] = ["home", "explore", "detail", "teams", "dashboard", "drafts", "admin", "calendar"];
  return {
    view: allowed.includes(path as View) ? path as View : "home",
    competitionId: new URLSearchParams(query).get("competition") || "",
  };
}

export function navigate(view: View, competitionId: string) {
  window.location.hash = `/${view}${(view === "detail" || view === "teams") && competitionId ? `?competition=${encodeURIComponent(competitionId)}` : ""}`;
}

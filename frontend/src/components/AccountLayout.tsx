import type { ReactNode } from "react";
import { Bookmark, CalendarDays, FileText, LogOut, Settings, User, Users } from "lucide-react";
import { UserProfileSidebar, type NavItem } from "./ui/menu";
import type { UserProfile } from "../types";
import "./account-layout.css";

// The account area: the profile menu on the left (on top on phones) and the page on the right.
// Links are hash routes of the app's own router, so they never reload the page.
export const accountLinks = {
  profile: "#/dashboard",
  team: "#/dashboard?tab=tim",
  saved: "#/dashboard?tab=tersimpan",
  drafts: "#/drafts",
  calendar: "#/calendar",
  settings: "#/dashboard?tab=pengaturan",
} as const;
export type AccountSection = keyof typeof accountLinks;

const navItems: NavItem[] = [
  { label: "Profil", href: accountLinks.profile, icon: <User /> },
  { label: "Tim saya", href: accountLinks.team, icon: <Users /> },
  { label: "Lomba disimpan", href: accountLinks.saved, icon: <Bookmark /> },
  { label: "Draf lomba", href: accountLinks.drafts, icon: <FileText /> },
  { label: "Kalender", href: accountLinks.calendar, icon: <CalendarDays /> },
  { label: "Pengaturan", href: accountLinks.settings, icon: <Settings />, isSeparator: true },
];

export function AccountLayout({ user, active, onLogout, children }: { user: UserProfile; active: AccountSection; onLogout: () => void; children: ReactNode }) {
  return <div className="account-layout">
    <div className="account-layout-menu">
      <UserProfileSidebar
        user={{ name: user.name, email: user.email, avatarUrl: user.avatar }}
        navItems={navItems}
        activeHref={accountLinks[active]}
        logoutItem={{ label: "Keluar", icon: <LogOut />, onClick: onLogout }}
      />
    </div>
    <div className="account-layout-page">{children}</div>
  </div>;
}

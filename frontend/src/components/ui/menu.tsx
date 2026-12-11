import * as React from "react";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import { ChevronRight } from "lucide-react";
import { cn } from "../../lib/utils";
import "./menu.css";

// Profile side menu, adapted from the 21st.dev UserProfileSidebar: staggered entrance, avatar header,
// icon links with a hover chevron, optional spacing before a group, and a sign-out button.
// Kompekan changes: project colours and fonts instead of shadcn tokens, an active item
// (aria-current="page"), an initials circle when the account has no photo, and no motion when the
// visitor prefers reduced motion.

export interface NavItem {
  icon: React.ReactNode;
  label: string;
  href: string;
  isSeparator?: boolean; // Adds space before this item, to start a new group.
}

export interface UserProfile {
  name: string;
  email: string;
  avatarUrl?: string;
}

interface UserProfileSidebarProps {
  user: UserProfile;
  navItems: NavItem[];
  activeHref?: string;
  logoutItem: { icon: React.ReactNode; label: string; onClick: () => void };
  className?: string;
}

const sidebarVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.08 } },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, x: -20 },
  visible: { opacity: 1, x: 0, transition: { type: "spring", stiffness: 100, damping: 15 } },
};

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || "?") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export const UserProfileSidebar = React.forwardRef<HTMLElement, UserProfileSidebarProps>(
  ({ user, navItems, activeHref, logoutItem, className }, ref) => {
    const reduced = useReducedMotion();
    const [photoFailed, setPhotoFailed] = React.useState(false);
    const photo = user.avatarUrl && /^https:\/\//i.test(user.avatarUrl) && !photoFailed ? user.avatarUrl : "";
    return (
      <motion.aside
        ref={ref}
        className={cn("profile-menu", className)}
        initial={reduced ? false : "hidden"}
        animate="visible"
        variants={sidebarVariants}
        aria-label="Menu profil"
      >
        <motion.div variants={itemVariants} className="profile-menu-user">
          {photo
            ? <img src={photo} alt="" className="profile-menu-avatar" referrerPolicy="no-referrer" onError={() => setPhotoFailed(true)} />
            : <span className="profile-menu-avatar profile-menu-initials" aria-hidden="true">{initials(user.name)}</span>}
          <div className="profile-menu-who">
            <span className="profile-menu-name">{user.name}</span>
            <span className="profile-menu-email">{user.email}</span>
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className="profile-menu-rule" />

        <nav className="profile-menu-nav" aria-label="Halaman akun">
          {navItems.map(item => (
            <React.Fragment key={item.href}>
              {item.isSeparator && <motion.div variants={itemVariants} className="profile-menu-gap" aria-hidden="true" />}
              <motion.a
                href={item.href}
                variants={itemVariants}
                className="profile-menu-link"
                aria-current={item.href === activeHref ? "page" : undefined}
              >
                <span className="profile-menu-icon" aria-hidden="true">{item.icon}</span>
                <span>{item.label}</span>
                <ChevronRight className="profile-menu-chevron" aria-hidden="true" />
              </motion.a>
            </React.Fragment>
          ))}
        </nav>

        <motion.div variants={itemVariants} className="profile-menu-foot">
          <button type="button" onClick={logoutItem.onClick} className="profile-menu-logout">
            <span className="profile-menu-icon" aria-hidden="true">{logoutItem.icon}</span>
            <span>{logoutItem.label}</span>
          </button>
        </motion.div>
      </motion.aside>
    );
  }
);

UserProfileSidebar.displayName = "UserProfileSidebar";

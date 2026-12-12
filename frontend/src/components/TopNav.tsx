import { Menu, X } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { UserProfile, View } from "../types";
import { Brand } from "./Brand";
import { NotificationBell } from "./NotificationBell";
import { AnimatedThemeToggleButton } from "./ui/animated-theme-toggle-button";
import { InteractiveHoverButton } from "./ui/interactive-hover-button";
import { accountMenuGroups, Avatar, AvatarFallback, ProfileDropdown } from "./ui/profile-dropdown";
import "./mobile-drawer.css";

interface TopNavProps {
  active: View;
  go: (view: View) => void;
  currentUser: UserProfile | null;
  onOpenAuth: () => void;
  onOpenUpload: () => void;
  onLogout: () => void;
  savedCount: number;
  onShowHowItWorks: () => void;
}

export function TopNav({
  active,
  go,
  currentUser,
  onOpenAuth,
  onOpenUpload,
  onLogout,
  onShowHowItWorks,
}: TopNavProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileDialog = useRef<HTMLDialogElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!mobileOpen) return;
    mobileDialog.current?.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => { if (desktop.matches) setMobileOpen(false); };
    desktop.addEventListener("change", closeOnDesktop);
    return () => {
      document.body.style.overflow = previousOverflow;
      desktop.removeEventListener("change", closeOnDesktop);
    };
  }, [mobileOpen]);

  const navigate = (view: View) => {
    setMobileOpen(false);
    go(view);
  };

  return (
    <header className="site-header sticky top-0 z-50 bg-[var(--color-bg)] border-b border-[var(--color-primary)]/20">
      <div className="max-w-none mx-auto flex items-center justify-between gap-2 home-nav-inner">
        {/* Left: Brand Logo in bordered cell */}
        <div className="flex items-center gap-2 sm:gap-6 pr-2 sm:pr-6 border-r border-[var(--color-primary)]/10 h-full min-w-0">
          <Brand onClick={() => navigate("home")} editorial />
        </div>

        {/* Center: Desktop Navigation with technical accents */}
        <nav className="hidden lg:flex items-center font-normal text-[var(--color-primary)] home-nav-links">
          <button
            type="button"
            onClick={() => navigate("explore")}
            aria-current={active === "explore" ? "page" : undefined}
            className={`transition-colors py-2 relative hover:text-[var(--color-primary)] flex items-center gap-1.5 ${
              active === "explore" ? "text-[var(--color-primary)] font-extrabold" : ""
            }`}
          >
            <span>Jelajahi</span>
          </button>

          <button
            type="button"
            onClick={() => navigate("teams")}
            aria-current={active === "teams" ? "page" : undefined}
            className={`transition-colors py-2 relative hover:text-[var(--color-primary)] flex items-center gap-1.5 ${
              active === "teams" ? "text-[var(--color-primary)] font-extrabold" : ""
            }`}
          >
            <span>Cari Tim</span>
          </button>

          <button
            type="button"
            onClick={onShowHowItWorks}
            className="transition-colors py-2 hover:text-[var(--color-primary)]"
          >
            Cara Kerja
          </button>

        </nav>

        {/* Right Actions: Notifications & Chamfered Auth Button */}
        <div className="flex items-center gap-2 sm:gap-3 pl-2 sm:pl-6 border-l border-[var(--color-primary)]/10 h-full">
          {/* Signed in, the theme choice lives in the profile menu. */}
          {!currentUser && <AnimatedThemeToggleButton />}
          {currentUser?.id && <NotificationBell userId={currentUser.id} />}

          {currentUser ? (
            <ProfileDropdown
              name={currentUser.name}
              email={currentUser.email}
              initials={currentUser.avatar || currentUser.name.charAt(0)}
              groups={accountMenuGroups(hash => { setMobileOpen(false); window.location.hash = hash; }, onOpenUpload, currentUser.isAdmin)}
              onLogout={onLogout}
              trigger={<button type="button" className="pd-trigger" aria-label={`Menu akun ${currentUser.name}`}>
                <Avatar><AvatarFallback>{currentUser.avatar || currentUser.name.charAt(0)}</AvatarFallback></Avatar>
                <span className="pd-status" aria-hidden="true"/>
              </button>}
            />
          ) : (
            <div className="hidden sm:block">
              <InteractiveHoverButton text="MASUK" onClick={onOpenAuth}/>
            </div>
          )}

          {/* Mobile Menu Hamburger */}
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden w-11 h-11 border-0 bg-transparent flex items-center justify-center text-[var(--color-primary)]"
            aria-label={mobileOpen ? "Tutup menu" : "Buka menu"}
            aria-expanded={mobileOpen}
            aria-controls="site-mobile-menu"
            aria-haspopup="dialog"
          >
            {mobileOpen ? <X size={18} /> : <Menu size={24} strokeWidth={2.5} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {createPortal(<AnimatePresence>
      {mobileOpen && (
        <motion.dialog ref={mobileDialog} className="mobile-nav-dialog" aria-label="Menu navigasi"
          onCancel={event => { event.preventDefault(); setMobileOpen(false); }}
          onClick={event => { if (event.target === event.currentTarget) setMobileOpen(false); }}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0 : .25 }}>
        <motion.div className="mobile-nav-panel" initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
          transition={{ duration: reducedMotion ? 0 : .28, ease: [.22, 1, .36, 1] }}>
        <div className="mobile-nav-heading"><span>Menu</span><button type="button" autoFocus aria-label="Tutup menu" onClick={() => setMobileOpen(false)}><X size={24}/></button></div>
        <nav id="site-mobile-menu" aria-label="Navigasi utama" className="site-mobile-menu">
          <button
            type="button"
            onClick={() => navigate("explore")}
            className="w-full text-left px-4 py-2.5 text-sm font-semibold text-[var(--color-primary)] hover:bg-[var(--color-bg)]"
          >
            Jelajahi Lomba
          </button>
          <button
            type="button"
            onClick={() => navigate("teams")}
            className="w-full text-left px-4 py-2.5 text-sm font-semibold text-[var(--color-primary)] hover:bg-[var(--color-bg)]"
          >
            Cari Tim
          </button>
          {currentUser && (
            <button
              type="button"
              onClick={() => navigate("dashboard")}
              className="w-full text-left px-4 py-2.5 text-sm font-semibold text-[var(--color-primary)] hover:bg-[var(--color-bg)]"
            >
              Dashboard
            </button>
          )}
          {currentUser && (
            <button
              type="button"
              onClick={() => navigate("calendar")}
              className="w-full text-left px-4 py-2.5 text-sm font-semibold text-[var(--color-primary)] hover:bg-[var(--color-bg)]"
            >
              Kalender saya
            </button>
          )}
          {!currentUser && <button type="button" onClick={() => { setMobileOpen(false); onOpenAuth(); }} className="w-full text-left px-4 py-2.5 text-sm font-semibold text-[var(--color-primary)] hover:bg-[var(--color-bg)]">Masuk</button>}
          {currentUser && <button type="button" onClick={() => { setMobileOpen(false); onLogout(); }} className="w-full text-left px-4 py-2.5 text-sm font-semibold text-[var(--color-primary)] hover:bg-[var(--color-bg)]">Keluar</button>}
          {currentUser?.isAdmin && <button type="button" className="w-full text-left px-4 py-2.5 text-sm font-semibold" onClick={() => navigate("admin")}>Admin</button>}
        </nav>
        </motion.div>
        </motion.dialog>
      )}
      </AnimatePresence>, document.body)}
    </header>
  );
}


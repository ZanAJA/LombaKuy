import { LogOut, Menu, UserCircle as User, X } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { UserProfile, View } from "../types";
import { Brand } from "./Brand";
import { NotificationBell } from "./NotificationBell";
import { AnimatedThemeToggleButton } from "./ui/animated-theme-toggle-button";
import { InteractiveHoverButton } from "./ui/interactive-hover-button";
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
  savedCount,
  onShowHowItWorks,
}: TopNavProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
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

  // Close dropdowns on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setUserDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const navigate = (view: View) => {
    setMobileOpen(false);
    setUserDropdownOpen(false);
    go(view);
  };

  return (
    <header className="site-header sticky top-0 z-50 bg-[var(--color-bg)] border-b border-[var(--color-primary)]/20">
      <div className={`max-w-none mx-auto flex items-center justify-between gap-2 ${active === "home" ? "home-nav-inner" : "px-5 sm:px-8 lg:px-12 h-20"}`}>
        {/* Left: Brand Logo in bordered cell */}
        <div className="flex items-center gap-2 sm:gap-6 pr-2 sm:pr-6 border-r border-[var(--color-primary)]/10 h-full min-w-0">
          <Brand onClick={() => navigate("home")} editorial={active === "home"} />
        </div>

        {/* Center: Desktop Navigation with technical accents */}
        <nav className={`hidden lg:flex items-center font-normal  text-[var(--color-primary)] ${active === "home" ? "home-nav-links" : "gap-5 xl:gap-8 text-xs tracking-tight"}`}>
          {!currentUser && active === "home" && <button type="button" onClick={onOpenAuth}>Masuk</button>}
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

          {active !== "home" && <button
            type="button"
            onClick={() => navigate("detail")}
            aria-current={active === "detail" ? "page" : undefined}
            className={`transition-colors py-2 relative hover:text-[var(--color-primary)] flex items-center gap-1.5 ${
              active === "detail" ? "text-[var(--color-primary)] font-extrabold" : ""
            }`}
          >
            <span>Asisten AI</span>
          </button>}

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

          {currentUser && (
            <button
              type="button"
              onClick={() => navigate("dashboard")}
              aria-current={active === "dashboard" ? "page" : undefined}
              className={`transition-colors py-2 relative hover:text-[var(--color-primary)] flex items-center gap-1.5 ${
                active === "dashboard" ? "text-[var(--color-primary)] font-extrabold" : ""
              }`}
            >
              <span>Dashboard</span>
            </button>
          )}
          {currentUser && (
            <button
              type="button"
              onClick={() => navigate("calendar")}
              aria-current={active === "calendar" ? "page" : undefined}
              className={`transition-colors py-2 relative hover:text-[var(--color-primary)] flex items-center gap-1.5 ${
                active === "calendar" ? "text-[var(--color-primary)] font-extrabold" : ""
              }`}
            >
              <span>Kalender</span>
            </button>
          )}
          {currentUser?.isAdmin && <button type="button" onClick={() => navigate("admin")}>Admin</button>}
        </nav>

        {/* Right Actions: Notifications & Chamfered Auth Button */}
        <div className="flex items-center gap-2 sm:gap-4 pl-2 sm:pl-6 border-l border-[var(--color-primary)]/10 h-full" ref={dropdownRef}>
          <AnimatedThemeToggleButton />
          {currentUser?.id && <NotificationBell userId={currentUser.id} />}

          {/* User Profile or Chamfered Sign In Button */}
          {active === "home" ? (
            <div className="hidden sm:block"><InteractiveHoverButton text="UNGGAH POSTER" onClick={onOpenUpload}/></div>
          ) : currentUser ? (
            <div className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                className="flex items-center gap-2 pl-2 pr-3 py-1.5 border border-[var(--color-primary)]/20 bg-[var(--color-bg)] hover:bg-[var(--color-surface-soft)] transition-colors"
              >
                <div className="w-6 h-6 bg-[var(--color-primary)] text-[var(--color-bg)] flex items-center justify-center text-[10px] font-bold">
                  {currentUser.avatar}
                </div>
                <span className="text-sm font-semibold text-[var(--color-primary)] hidden sm:inline ">
                  {currentUser.name.split(" ")[0]}
                </span>
                
              </button>

              {userDropdownOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-[var(--color-bg)] shadow-xl border border-[var(--color-primary)]/15 py-2 z-50">
                  <div className="px-4 py-2 border-b border-[var(--color-stroke-light)]">
                    <p className="text-sm font-semibold text-[var(--color-primary)]">{currentUser.name}</p>
                    <p className="text-[11px] text-[var(--color-indigo)] truncate">{currentUser.email}</p>
                    <span className="inline-block mt-1 text-[10px] font-semibold text-[var(--color-success)] bg-[var(--color-success-bg)] px-2 py-0.5">
                      {currentUser.university}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate("dashboard")}
                    className="w-full text-left px-4 py-2 text-xs text-[var(--color-primary)] hover:bg-[var(--color-surface-soft)] flex items-center gap-2 font-medium"
                  >
                    <User size={14} className="text-[var(--color-indigo)]" />
                    Dashboard ({savedCount} Saved)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setUserDropdownOpen(false);
                      onLogout();
                    }}
                    className="w-full text-left px-4 py-2 text-xs text-[var(--color-primary)] hover:bg-[var(--color-ice)] flex items-center gap-2 font-medium"
                  >
                    <LogOut size={14} />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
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
            onClick={() => navigate("detail")}
            className="w-full text-left px-4 py-2.5 text-sm font-semibold text-[var(--color-primary)] hover:bg-[var(--color-bg)]"
          >
            Asisten AI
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


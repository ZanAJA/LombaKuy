import { Bookmark, Compass, Home, Sparkles, Users } from "lucide-react";
import type { View } from "../types";

interface MobileBottomNavProps {
  active: View;
  go: (view: View) => void;
  savedCount: number;
}

export function MobileBottomNav({ active, go, savedCount }: MobileBottomNavProps) {
  return (
    <nav aria-label="Navigasi cepat" className="mobile-bottom-nav md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--color-bg)] border-t border-[var(--color-primary)]/20 px-2 py-1 flex items-center justify-around">
      <button
        type="button"
        onClick={() => go("home")}
        aria-current={active === "home" ? "page" : undefined}
        className={`flex flex-col items-center gap-1 py-2 px-2 transition-colors ${
          active === "home" ? "text-[var(--color-primary)] font-bold" : "text-[var(--color-indigo)]"
        }`}
      >
        <Home size={20} strokeWidth={active === "home" ? 2.5 : 2} aria-hidden="true" />
        <span className="text-[10px]">Beranda</span>
      </button>

      <button
        type="button"
        onClick={() => go("explore")}
        aria-current={active === "explore" ? "page" : undefined}
        className={`flex flex-col items-center gap-1 py-2 px-2 transition-colors ${
          active === "explore" ? "text-[var(--color-primary)] font-bold" : "text-[var(--color-indigo)]"
        }`}
      >
        <Compass size={20} strokeWidth={active === "explore" ? 2.5 : 2} aria-hidden="true" />
        <span className="text-[10px]">Jelajahi</span>
      </button>

      <button
        type="button"
        onClick={() => go("detail")}
        aria-current={active === "detail" ? "page" : undefined}
        className={`flex flex-col items-center gap-1 py-2 px-2 transition-colors ${
          active === "detail" ? "text-[var(--color-primary)] font-bold" : "text-[var(--color-indigo)]"
        }`}
      >
        <div className="relative">
          <Sparkles size={20} strokeWidth={active === "detail" ? 2.5 : 2} aria-hidden="true" />
        </div>
        <span className="text-[10px]">Asisten</span>
      </button>

      <button
        type="button"
        onClick={() => go("teams")}
        aria-current={active === "teams" ? "page" : undefined}
        className={`flex flex-col items-center gap-1 py-2 px-2 transition-colors ${
          active === "teams" ? "text-[var(--color-primary)] font-bold" : "text-[var(--color-indigo)]"
        }`}
      >
        <Users size={20} strokeWidth={active === "teams" ? 2.5 : 2} aria-hidden="true" />
        <span className="text-[10px]">Tim</span>
      </button>

      <button
        type="button"
        onClick={() => go("dashboard")}
        aria-current={active === "dashboard" ? "page" : undefined}
        className={`flex flex-col items-center gap-1 py-2 px-2 transition-colors ${
          active === "dashboard" ? "text-[var(--color-primary)] font-bold" : "text-[var(--color-indigo)]"
        }`}
      >
        <div className="relative">
          <Bookmark size={20} fill={active === "dashboard" ? "currentColor" : "none"} aria-hidden="true" />
          {savedCount > 0 && (
            <span className="absolute -top-1 -right-1.5 w-3.5 h-3.5 rounded-full bg-[var(--color-primary)] text-[var(--color-bg)] text-[8px] font-bold flex items-center justify-center">
              {savedCount}
            </span>
          )}
        </div>
        <span className="text-[10px]">Simpan</span>
      </button>
    </nav>
  );
}

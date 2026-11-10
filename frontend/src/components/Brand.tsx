import { type CSSProperties } from "react";
import { SketchLettering } from "./SketchLettering";

export function Emblem({ className = "", style }: { className?: string; style?: CSSProperties }) {
  return <img className={className} style={style} src="/lombakuy-megaphone.svg" width={48} height={48} alt="" aria-hidden="true" />;
}
export function Brand({ onClick, editorial = false }: { onClick?: () => void; editorial?: boolean }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center border-0 bg-transparent text-[var(--color-primary)] p-0 whitespace-nowrap group hover:opacity-95 transition-opacity ${editorial ? "gap-3" : "gap-2.5"}`}
      onClick={onClick}
      aria-label="Beranda LombaKuy"
    >
      <Emblem className={editorial ? "w-12 h-12 shrink-0" : "w-8 h-8 shrink-0"} />
      <span className={`brand-wordmark ${editorial ? "brand-wordmark-editorial" : ""}`}><SketchLettering text="LombaKuy"/></span>
    </button>
  );
}


import { type CSSProperties } from "react";

export function Emblem({ className = "", style }: { className?: string; style?: CSSProperties }) {
  return <img className={className} style={style} src="/kompekan-favicon.svg" width={48} height={48} alt="" aria-hidden="true" />;
}
export function Brand({ onClick, editorial = false }: { onClick?: () => void; editorial?: boolean }) {
  const size = editorial ? "h-11" : "h-9";
  return (
    <button
      type="button"
      className="inline-flex items-center border-0 bg-transparent p-0 whitespace-nowrap group hover:opacity-95 transition-opacity"
      onClick={onClick}
      aria-label="Beranda Kompekan"
    >
      <img className={`brand-logo brand-logo-light ${size} w-auto`} src="/kompekan-wordmark.svg" alt="" aria-hidden="true" />
      <img className={`brand-logo brand-logo-dark ${size} w-auto`} src="/kompekan-wordmark-dark.svg" alt="" aria-hidden="true" />
    </button>
  );
}

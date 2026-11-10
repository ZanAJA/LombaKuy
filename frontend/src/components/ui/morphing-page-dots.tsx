import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import "./morphing-page-dots.css";

interface MorphingPageDotsProps {
  total: number;
  initialPage?: number;
  activeIndex?: number;
  onChange?: (page: number) => void;
  labels?: readonly string[];
  controls?: string;
}

export default function MorphingPageDots({ total, initialPage = 0, activeIndex, onChange, labels, controls }: MorphingPageDotsProps) {
  const [internalPage, setInternalPage] = useState(initialPage);
  const reducedMotion = useReducedMotion();
  const count = Math.max(0, Math.floor(total));
  const page = Math.max(0, Math.min(count - 1, activeIndex ?? internalPage));
  function choose(next: number) {
    if (activeIndex === undefined) setInternalPage(next);
    onChange?.(next);
  }
  if (!count) return null;
  return <nav className="morphing-page-dots" aria-label="Pilih langkah">
    {Array.from({ length: count }, (_, index) => <button
      key={index} type="button" className="morphing-dot-button"
      aria-label={labels?.[index] ?? `Halaman ${index + 1}`}
      aria-current={page === index ? "step" : undefined}
      aria-controls={controls}
      onClick={() => choose(index)}
      onKeyDown={event => {
        let next = index;
        if (event.key === "ArrowRight") next = (index + 1) % count;
        else if (event.key === "ArrowLeft") next = (index + count - 1) % count;
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = count - 1;
        else return;
        event.preventDefault();
        choose(next);
        (event.currentTarget.parentElement?.children[next] as HTMLButtonElement | undefined)?.focus();
      }}>
      <motion.span className="morphing-dot" data-active={page === index}
        initial={false} animate={{ width: page === index ? 28 : 10 }}
        transition={reducedMotion ? { duration: 0 } : { type: "spring", stiffness: 300, damping: 24 }}>
        {page === index && !reducedMotion && <motion.span className="morphing-dot-ripple"
          initial={{ scale: .8, opacity: .6 }} animate={{ scale: 1.6, opacity: 0 }} transition={{ duration: .6 }}/ >}
      </motion.span>
    </button>)}
  </nav>;
}

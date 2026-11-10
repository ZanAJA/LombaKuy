// Adapted from the supplied Hyperiux Vault chess-grid transition.
import { forwardRef, useEffect, useImperativeHandle, useRef, type ReactNode } from "react";
import gsap from "gsap";
import "./chess-grid-transition.css";

export interface ChessGridTransitionHandle { run: (swap: () => void) => void }
export const ChessGridTransition = forwardRef<ChessGridTransitionHandle, { children: ReactNode; onComplete?: () => void }>(
  function ChessGridTransition({ children, onComplete }, ref) {
    const grid = useRef<HTMLDivElement>(null);
    const content = useRef<HTMLDivElement>(null);
    const timeline = useRef<gsap.core.Timeline | null>(null);
    const pending = useRef<(() => void) | null>(null);
    const busy = useRef(false);
    const complete = useRef(onComplete);
    complete.current = onComplete;

    function finish() {
      busy.current = false;
      if (content.current) { content.current.inert = false; gsap.set(content.current, { clearProps: "opacity" }); }
      if (grid.current) { grid.current.hidden = true; grid.current.dataset.transitionPhase = "idle"; }
      if (pending.current) { play(); return; }
      document.getElementById("page-content")?.focus({ preventScroll: true });
      complete.current?.();
    }
    function play() {
      const overlay = grid.current;
      if (!overlay || !pending.current || busy.current) return;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) {
        busy.current = true;
        if (content.current) content.current.inert = true;
        overlay.dataset.transitionPhase = "cover";
        timeline.current = gsap.timeline({ onComplete: finish })
          .to(content.current, { opacity: 0, duration: .2, ease: "power1.out" })
          .call(() => {
            const swap = pending.current; pending.current = null;
            swap?.(); overlay.dataset.transitionPhase = "reveal";
          })
          .to(content.current, { opacity: 1, duration: .2, ease: "power1.out", clearProps: "opacity" });
        return;
      }
      busy.current = true;
      overlay.hidden = false;
      overlay.dataset.transitionPhase = "cover";
      if (content.current) content.current.inert = true;
      // Rows and columns use percentages so resizing cannot expose seams.
      const cols = 8;
      const rows = window.innerWidth <= 639 ? 9 : window.innerWidth <= 1025 ? 10 : 4;
      const widthScale = window.innerWidth <= 639 ? 1.6 : 1;
      const coverDuration = (rows + cols - 2) * .1 + .8;
      const cells = Array.from({ length: cols * rows }, (_, index) => {
        const cell = document.createElement("span");
        const col = index % cols;
        const row = Math.floor(index / cols);
        Object.assign(cell.style, { width: `calc(100% / ${cols} * ${widthScale} + 2px)`, height: `calc(100% / ${rows} + 2px)`, left: `calc(${col} * 100% / ${cols} * ${widthScale} - 1px)`, top: `calc(${row} * 100% / ${rows} - 1px)` });
        return cell;
      });
      overlay.replaceChildren(...cells);
      const sweep = gsap.timeline({ onComplete: finish });
      timeline.current = sweep;
      sweep.to(content.current, { opacity: 0, duration: .8 }, 0);
      cells.forEach((cell, index) => {
        const col = index % cols, row = Math.floor(index / cols);
        const delay = (row + col) * .1;
        sweep.fromTo(cell, { xPercent: (cols - col + 1) * 100 }, { xPercent: 0, duration: .8, ease: "power2.out" }, delay);
      });
      sweep.call(() => {
        const swap = pending.current; pending.current = null;
        swap?.();
        overlay.dataset.transitionPhase = "reveal";
      }, [], coverDuration);
      sweep.to(content.current, { opacity: 1, duration: .8, clearProps: "opacity" }, coverDuration + 1);
      cells.forEach((cell, index) => {
        const col = index % cols, row = Math.floor(index / cols);
        const delay = (row + col) * .1;
        sweep.to(cell, { xPercent: -(col + 2) * 100, duration: .8, ease: "power2.in" }, coverDuration + delay);
      });
    }
    useImperativeHandle(ref, () => ({ run(swap) { pending.current = swap; play(); } }));
    useEffect(() => {
      const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
      const stopMotion = () => {
        if (!preference.matches || !busy.current) return;
        timeline.current?.kill();
        const swap = pending.current; pending.current = null;
        swap?.(); finish();
      };
      preference.addEventListener("change", stopMotion);
      return () => {
        preference.removeEventListener("change", stopMotion);
        timeline.current?.kill(); busy.current = false; pending.current = null;
        if (content.current) { content.current.inert = false; gsap.set(content.current, { clearProps: "opacity" }); }
      };
    }, []);
    return <><div ref={content}>{children}</div><div ref={grid} className="chess-grid-transition" hidden aria-hidden="true" data-transition-phase="idle" data-lenis-prevent /></>;
  }
);
export default ChessGridTransition;


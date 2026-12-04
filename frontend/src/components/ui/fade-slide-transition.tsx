import { forwardRef, useImperativeHandle, useRef, type ReactNode } from "react";

// Page change: the old page fades while rising 12px, the new one rises 16px into place.
// Only the page area moves; the navigation and footer stay still. Reduced motion swaps instantly.
export interface FadeSlideTransitionHandle { run: (swap: () => void) => void }

const pageArea = () => document.getElementById("page-content");

export const FadeSlideTransition = forwardRef<FadeSlideTransitionHandle, { children: ReactNode; onComplete?: () => void }>(
  function FadeSlideTransition({ children, onComplete }, ref) {
    const pending = useRef<(() => void) | null>(null);
    const busy = useRef(false);
    const complete = useRef(onComplete);
    complete.current = onComplete;

    function finish() {
      busy.current = false;
      if (pending.current) { void play(); return; }
      pageArea()?.focus({ preventScroll: true });
      complete.current?.();
    }
    async function play() {
      if (busy.current || !pending.current) return;
      busy.current = true;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const leaving = pageArea();
      if (!reduced && leaving) {
        await leaving.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-12px)" }],
          { duration: 140, easing: "ease-in", fill: "forwards" }).finished.catch(() => undefined);
      }
      const swap = pending.current; pending.current = null;
      swap?.();
      const entering = pageArea();
      if (!reduced && entering) {
        await entering.animate([{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }],
          { duration: 240, easing: "cubic-bezier(.22,1,.36,1)" }).finished.catch(() => undefined);
      }
      finish();
    }
    useImperativeHandle(ref, () => ({ run(swap) { pending.current = swap; void play(); } }));
    return <>{children}</>;
  }
);
export default FadeSlideTransition;

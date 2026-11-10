import { useEffect, useRef } from "react";
import type Lenis from "lenis";
import "lenis/dist/lenis.css";

export function useSmoothScroll(route: string) {
  const instance = useRef<Lenis | null>(null);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let generation = 0;
    const syncDialog = () => {
      if (document.querySelector("dialog[open]")) instance.current?.stop();
      else instance.current?.start();
    };
    const update = () => {
      const current = ++generation;
      instance.current?.destroy(); instance.current = null;
      if (preference.matches) return;
      void import("lenis").then(({ default: Scroll }) => {
        if (current !== generation) return;
        instance.current = new Scroll({ autoRaf: true, lerp: .12, smoothWheel: true, syncTouch: false, anchors: true,
          prevent: node => Boolean(node.closest('dialog, [data-lenis-prevent]')) });
        syncDialog();
      });
    };
    const observer = new MutationObserver(syncDialog);
    observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"] });
    preference.addEventListener("change", update); update();
    return () => { generation++; observer.disconnect(); preference.removeEventListener("change", update); instance.current?.destroy(); instance.current = null; };
  }, []);
  useEffect(() => { instance.current?.scrollTo(0, { immediate: true, force: true }); }, [route]);
}

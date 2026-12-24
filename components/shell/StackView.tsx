"use client";
import { useRouter, useSelectedLayoutSegments } from "next/navigation";
import { AnimatePresence, animate, motion, useIsPresent, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useContext, useEffect, useRef } from "react";
import { LayoutRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { peekMorphOrigin } from "@/lib/morph";
import { nativePlatform } from "@/lib/native";

/** While a page is on screen it follows the live router (so streamed data and loading states update);
 *  only the page that is animating out is frozen on its last content. */
function FrozenRouter({ children }: { children: React.ReactNode }) {
  const ctx = useContext(LayoutRouterContext);
  const present = useIsPresent();
  const frozen = useRef(ctx);
  if (present) frozen.current = ctx;
  return <LayoutRouterContext.Provider value={frozen.current}>{children}</LayoutRouterContext.Provider>;
}

const EASE = [0.32, 0.72, 0, 1] as const;

/** iOS-style edge swipe to go back. Only in the installed app (display-mode: standalone), where the browser offers none. */
function useEdgeSwipeBack(enabled: boolean) {
  const router = useRouter();
  const x = useMotionValue(0);
  useEffect(() => {
    if (!enabled || !(matchMedia("(display-mode: standalone)").matches || nativePlatform() === "ios")) return;
    let sx = 0, sy = 0, active = false, locked = false;
    const down = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t.clientX > 24 || document.querySelector("[role='dialog']")) return;
      sx = t.clientX; sy = t.clientY; active = true; locked = false;
    };
    const move = (e: TouchEvent) => {
      if (!active) return;
      const t = e.touches[0]; const dx = t.clientX - sx; const dy = t.clientY - sy;
      if (!locked) { if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) { active = false; return; } if (dx > 8) locked = true; }
      if (locked) x.set(Math.max(0, dx));
    };
    const up = () => {
      if (!active) return; active = false;
      if (x.get() > Math.min(120, window.innerWidth * 0.3)) {
        animate(x, window.innerWidth, { duration: 0.22, ease: EASE }).then(() => { router.back(); x.set(0); });
      } else animate(x, 0, { duration: 0.25, ease: EASE });
    };
    window.addEventListener("touchstart", down, { passive: true });
    window.addEventListener("touchmove", move, { passive: true });
    window.addEventListener("touchend", up);
    window.addEventListener("touchcancel", up);
    return () => { window.removeEventListener("touchstart", down); window.removeEventListener("touchmove", move); window.removeEventListener("touchend", up); window.removeEventListener("touchcancel", up); };
  }, [enabled, router, x]);
  return x;
}

/** Stack navigation: deeper routes push in from the right, going back pops out to the right. */
export function StackView({ children }: { children: React.ReactNode }) {
  // key on the main slot's segments (not the URL) so an add/edit side sheet doesn't re-animate the page underneath
  const path = "/" + useSelectedLayoutSegments().filter((s) => !s.startsWith("(")).join("/");
  const reduce = useReducedMotion();
  const prev = useRef({ path, depth: path.split("/").filter(Boolean).length, dir: 0 });
  const depth = path.split("/").filter(Boolean).length;
  if (prev.current.path !== path) {
    const prevRoot = prev.current.path.split("/")[1];
    const root = path.split("/")[1];
    const morph = peekMorphOrigin();
    prev.current.dir = morph?.id && path.endsWith(morph.id) ? 2 // list row → detail: title morphs, pages cross-fade
      : root !== prevRoot ? 0 : depth > prev.current.depth ? 1 : depth < prev.current.depth ? -1 : 0;
    prev.current.depth = depth; prev.current.path = path;
  }
  const dir = prev.current.dir;
  const swipeX = useEdgeSwipeBack(depth > 1);
  const shadow = useTransform(swipeX, (v) => (v > 0 ? `-18px 0 30px -12px rgba(11,23,36,${Math.min(0.18, v / 2000)})` : "none"));
  // start every new page at the top (browser back/forward keeps its own restoration)
  useEffect(() => { if (dir !== -1) window.scrollTo({ top: 0 }); }, [path, dir]);
  const variants = {
    enter: (d: number) => (reduce || d === 2 ? { opacity: 0 } : d === 1 ? { x: "105%", opacity: 1, scale: 1 } : d === -1 ? { x: "-28%", opacity: 0.6, scale: 0.98 } : { y: 12, opacity: 0 }),
    center: { x: 0, y: 0, opacity: 1, scale: 1 },
    exit: (d: number) => (reduce || d === 2 ? { opacity: 0 } : d === 1 ? { x: "-28%", opacity: 0.5, scale: 0.98 } : d === -1 ? { x: "105%", opacity: 1, scale: 1 } : { opacity: 0 }),
  };
  // -mx-3 px-3: the clip edge is the screen edge, so card shadows and full-bleed strips aren't cut at the page padding
  return (
    <motion.div className="relative -mx-3 min-h-[calc(100vh-5rem)] overflow-x-clip px-3" style={{ x: swipeX, boxShadow: shadow }}>
      <AnimatePresence mode="popLayout" custom={dir} initial={false}>
        <motion.div key={path} custom={dir} variants={variants} initial="enter" animate="center" exit="exit"
          transition={{ x: { duration: 0.42, ease: EASE }, default: { duration: 0.26, ease: EASE } }}
          className="w-full" style={{ zIndex: dir === 1 ? 2 : 1 }}>
          <FrozenRouter>{children}</FrozenRouter>
        </motion.div>
      </AnimatePresence>
    </motion.div>
  );
}

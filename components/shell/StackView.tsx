"use client";
import { useSelectedLayoutSegments } from "next/navigation";
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from "motion/react";
import { useContext, useEffect, useRef } from "react";
import { LayoutRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";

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
    prev.current.dir = root !== prevRoot ? 0 : depth > prev.current.depth ? 1 : depth < prev.current.depth ? -1 : 0;
    prev.current.depth = depth; prev.current.path = path;
  }
  const dir = prev.current.dir;
  // start every new page at the top (browser back/forward keeps its own restoration)
  useEffect(() => { if (dir !== -1) window.scrollTo({ top: 0 }); }, [path, dir]);
  const variants = {
    enter: (d: number) => (reduce ? { opacity: 0 } : d === 1 ? { x: "100%", opacity: 1, scale: 1 } : d === -1 ? { x: "-28%", opacity: 0.6, scale: 0.98 } : { y: 12, opacity: 0 }),
    center: { x: 0, y: 0, opacity: 1, scale: 1 },
    exit: (d: number) => (reduce ? { opacity: 0 } : d === 1 ? { x: "-28%", opacity: 0.5, scale: 0.98 } : d === -1 ? { x: "100%", opacity: 1, scale: 1 } : { opacity: 0 }),
  };
  return (
    <div className="relative min-h-[calc(100vh-5rem)] overflow-x-clip">
      <AnimatePresence mode="popLayout" custom={dir} initial={false}>
        <motion.div key={path} custom={dir} variants={variants} initial="enter" animate="center" exit="exit"
          transition={{ x: { duration: 0.42, ease: EASE }, default: { duration: 0.26, ease: EASE } }}
          className="w-full will-change-transform" style={{ zIndex: dir === 1 ? 2 : 1 }}>
          <FrozenRouter>{children}</FrozenRouter>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

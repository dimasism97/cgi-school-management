"use client";
import { useEffect } from "react";

let open = 0;
/** While a sheet is in front, the page behind it steps back a little (html[data-behind], styles in globals.css). */
export function useRecede(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const el = document.documentElement;
    if (open++ === 0) {
      el.style.setProperty("--push-oy", `${window.scrollY + window.innerHeight / 2}px`);
      el.setAttribute("data-behind", "");
    }
    return () => { if (--open === 0) el.removeAttribute("data-behind"); };
  }, [active]);
}

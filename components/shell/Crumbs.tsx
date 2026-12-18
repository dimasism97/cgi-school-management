"use client";
import { createContext, useContext, useEffect, useState } from "react";

type Ctx = { labels: Record<string, string>; set: (path: string, label: string) => void };
const C = createContext<Ctx>({ labels: {}, set: () => {} });
export const useCrumbLabels = () => useContext(C);

export function CrumbProvider({ children }: { children: React.ReactNode }) {
  const [labels, setLabels] = useState<Record<string, string>>({});
  const set = (path: string, label: string) => setLabels((s) => (s[path] === label ? s : { ...s, [path]: label }));
  return <C.Provider value={{ labels, set }}>{children}</C.Provider>;
}

/** Register a human label for a path segment (e.g. the record name for /siswa/<id>). */
export function Crumb({ path, label }: { path: string; label: string }) {
  const { set } = useCrumbLabels();
  useEffect(() => { set(path, label); }, [path, label]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

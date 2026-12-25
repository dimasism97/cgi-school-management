"use client";
import { useDockSource } from "@/lib/dock";
import { askConfirm, UNDO_HINT } from "@/components/glass/Confirm";
import { Switch } from "@/components/glass/Switch";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import {
  Sun, Star, CalendarDays, UserRound, House, Plus, Repeat as RepeatIcon, Bell, Users, Trash2, ChevronDown, ChevronLeft, ChevronRight, Check,
  StickyNote, ArrowUpDown, Lightbulb, X, Share2, Pencil, ListPlus, CalendarClock, FolderInput, MoreHorizontal, ListChecks,
} from "lucide-react";
import { useToast } from "@/components/glass/Toast";
import { useContextMenu, type CtxItem } from "@/components/shell/ContextMenu";
import { BottomSheet } from "@/components/shell/BottomSheet";
import { haptic, useMediaNow } from "@/lib/prefs";
import {
  SMART, REPEAT_LABEL, LIST_COLORS, todayJkt, addDays, nextMonday, dueLabel, wallJkt, remindLabel,
  type Todo, type TodoList, type Person, type Step, type Repeat, type SmartKey,
} from "@/lib/todo";
import { BUILTIN, TodaySummary, CarryOver, QuickAddFab, QuickAddSheet, PresetSheet, usePresets, draftFrom, type Draft, type Preset } from "./TodoExtras";
import { addTodo, updateTodo, setDone, removeTodo, restoreTodo, addList, updateList, removeList, restoreList, loadTodo, todoIdeas, type Idea } from "@/app/(console)/todo/actions";
import { EmptyLine, EmptyState, Suggestion } from "@/components/data/EmptyState";
import type { EmptyAction } from "@/lib/empty";

type SortKey = "baru" | "jatuh-tempo" | "penting" | "abjad";
const SORT_LABEL: Record<SortKey, string> = { baru: "Terbaru", "jatuh-tempo": "Tanggal jatuh tempo", penting: "Penting dulu", abjad: "Abjad" };
const SMART_ICON: Record<SmartKey, React.ComponentType<{ size?: number; className?: string }>> = {
  "hari-ini": Sun, penting: Star, terjadwal: CalendarDays, "untuk-saya": UserRound, tugas: House,
};
const SMART_TINT: Record<SmartKey, string> = {
  "hari-ini": "text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]", penting: "text-rose-600", terjadwal: "text-teal-700 dark:text-teal-400",
  "untuk-saya": "text-emerald-700 dark:text-emerald-400", tugas: "text-[var(--color-academic)]",
};
const initials = (n?: string) => (n ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
const uid = () => Math.random().toString(36).slice(2, 10);
const TILE = "border border-white/60 bg-white/55 dark:border-white/10 dark:bg-white/[.06]";
const isSmart = (k: string): k is SmartKey => SMART.some((s) => s.key === k);

export function TodoApp({ me, initialTodos, initialLists, people }: { me: string; initialTodos: Todo[]; initialLists: TodoList[]; people: Person[] }) {
  const toast = useToast();
  const ctx = useContextMenu();
  const sp = useSearchParams();
  const wide = useMediaNow("(min-width: 1024px)");
  const xl = useMediaNow("(min-width: 1280px)");
  const [todos, setTodos] = useState(initialTodos);
  const [lists, setLists] = useState(initialLists);
  useEffect(() => setTodos(initialTodos), [initialTodos]);
  useEffect(() => setLists(initialLists), [initialLists]);
  const today = todayJkt();
  const peopleById = useMemo(() => Object.fromEntries(people.map((p) => [p.id, p])), [people]);

  // URL: ?l=<smart key | list uuid>&t=<task id>; history.replaceState keeps it in sync without a server round trip
  const [view, setView] = useState<string | null>(() => sp.get("l"));
  const [openId, setOpenId] = useState<string | null>(() => sp.get("t"));
  useEffect(() => {
    const t = sp.get("t");
    if (t && !sp.get("l")) {
      const td = initialTodos.find((x) => x.id === t);
      setView(td ? (td.list_id ?? (td.owner === me ? "tugas" : "untuk-saya")) : "hari-ini");
    }
  }, [sp, initialTodos, me]);
  const syncUrl = useCallback((l: string | null, t: string | null) => {
    const q = new URLSearchParams();
    if (l) q.set("l", l);
    if (t) q.set("t", t);
    window.history.replaceState(null, "", `/todo${q.size ? `?${q}` : ""}`);
  }, []);
  const current = view ?? (wide ? "hari-ini" : null); // phones start on the lists screen
  const go = (l: string | null) => { setView(l); setOpenId(null); syncUrl(l, null); haptic(6); };
  const openTask = (id: string | null) => { setOpenId(id); syncUrl(current, id); };

  const [sort, setSort] = useState<SortKey>("baru");
  useEffect(() => { try { const s = localStorage.getItem("cgi-todo-sort"); if (s && s in SORT_LABEL) setSort(s as SortKey); } catch { /* private mode */ } }, []);
  const chooseSort = (s: SortKey) => { setSort(s); try { localStorage.setItem("cgi-todo-sort", s); } catch { /* ignore */ } };

  // ---------- mutations (optimistic) ----------
  const replace = (t: Todo) => setTodos((all) => all.some((x) => x.id === t.id) ? all.map((x) => (x.id === t.id ? t : x)) : [t, ...all]);
  const patch = async (id: string, p: Partial<Todo>) => {
    const before = todos.find((x) => x.id === id);
    if (!before) return;
    setTodos((all) => all.map((x) => (x.id === id ? { ...x, ...p } : x)));
    const r = await updateTodo(id, p as Record<string, unknown>);
    if ("error" in r) { toast(r.error, "err"); setTodos((all) => all.map((x) => (x.id === id ? before : x))); }
    else replace(r.data);
  };
  const toggleDone = async (t: Todo) => {
    const done = !t.done_at;
    haptic(done ? 14 : 6);
    setTodos((all) => all.map((x) => (x.id === t.id ? { ...x, done_at: done ? new Date().toISOString() : null } : x)));
    const r = await setDone(t.id, done);
    if ("error" in r) { toast(r.error, "err"); setTodos((all) => all.map((x) => (x.id === t.id ? t : x))); return; }
    replace(r.data.todo);
    if (r.data.next) { replace(r.data.next); toast(`Berulang · berikutnya ${dueLabel(r.data.next.due_date!, today).toLowerCase()}`); }
  };
  const remove = async (t: Todo) => {
    if (!(await askConfirm({ title: `Hapus tugas “${t.title}”?`, message: UNDO_HINT }))) return;
    setTodos((all) => all.filter((x) => x.id !== t.id));
    if (openId === t.id) openTask(null);
    const r = await removeTodo(t.id);
    if ("error" in r) { toast(r.error, "err"); replace(t); return; }
    toast(`"${t.title}" dihapus`, "ok", { action: { label: "Urungkan", onClick: async () => { const b = await restoreTodo(t.id); if ("error" in b) toast(b.error, "err"); else replace(b.data); } } });
  };
  const create = async (title: string, viewKey: string) => {
    const base: Parameters<typeof addTodo>[0] = { title };
    if (viewKey === "hari-ini") base.my_day = today;
    else if (viewKey === "penting") base.important = true;
    else if (viewKey === "terjadwal") base.due_date = today;
    else if (viewKey === "untuk-saya") base.assigned_to = me;
    else if (!isSmart(viewKey)) base.list_id = viewKey;
    const r = await addTodo(base);
    if ("error" in r) { toast(r.error, "err"); return false; }
    replace(r.data); haptic(8);
    return true;
  };
  const createDraft = async (d: Draft) => {
    const r = await addTodo({ title: d.title, my_day: d.my_day ? today : null, important: d.important, due_date: d.due_date, due_time: d.due_time, repeat: d.repeat, assigned_to: d.assigned_to, list_id: d.list_id, notes: d.notes || null });
    if ("error" in r) { toast(r.error, "err"); return false; }
    replace(r.data); haptic(8);
    return true;
  };
  const bringAll = async (ts: Todo[]) => {
    await Promise.all(ts.map((t) => patch(t.id, { my_day: today })));
    toast(`${ts.length} tugas dibawa ke Hari Ini`);
  };
  const refresh = async () => { const d = await loadTodo(); setTodos(d.todos); setLists(d.lists); };

  // ---------- lists ----------
  const listById = useMemo(() => Object.fromEntries(lists.map((l) => [l.id, l])), [lists]);
  const newList = async (name: string) => {
    const r = await addList({ name, color: Object.keys(LIST_COLORS)[lists.length % 8] });
    if ("error" in r) { toast(r.error, "err"); return; }
    setLists((ls) => [...ls, r.data]); go(r.data.id);
  };
  const editList = async (id: string, p: Partial<TodoList>) => {
    const before = listById[id];
    setLists((ls) => ls.map((l) => (l.id === id ? { ...l, ...p } : l)));
    const r = await updateList(id, p as Record<string, unknown>);
    if ("error" in r) { toast(r.error, "err"); setLists((ls) => ls.map((l) => (l.id === id ? before : l))); return; }
    setLists((ls) => ls.map((l) => (l.id === id ? r.data : l)));
    if ("name" in p || "shared" in p) setTodos((all) => all.map((t) => (t.list_id === id ? { ...t, list_name: r.data.name, shared: r.data.shared } : t)));
  };
  const dropList = async (l: TodoList) => {
    const n = todos.filter((t) => t.list_id === l.id).length;
    if (!(await askConfirm({ title: `Hapus daftar “${l.name}”?`, message: `${n ? `${n} tugas di dalamnya ikut terhapus. ` : ""}${UNDO_HINT}` }))) return;
    const r = await removeList(l.id);
    if ("error" in r) { toast(r.error, "err"); return; }
    setLists((ls) => ls.filter((x) => x.id !== l.id));
    setTodos((all) => all.filter((t) => t.list_id !== l.id));
    go(wide ? "tugas" : null);
    toast(`Daftar "${l.name}" dihapus`, "ok", { action: { label: "Urungkan", onClick: async () => { const b = await restoreList(l.id); if ("error" in b) toast(b.error, "err"); else { await refresh(); go(l.id); } } } });
  };

  // ---------- filtering ----------
  const mine = (t: Todo) => t.owner === me || t.assigned_to === me;
  const inView = useCallback((t: Todo, key: string) => {
    switch (key) {
      case "hari-ini": return t.my_day === today && mine(t);
      case "penting": return t.important;
      case "terjadwal": return !!t.due_date;
      case "untuk-saya": return t.assigned_to === me;
      case "tugas": return t.list_id === null && t.owner === me;
      default: return t.list_id === key;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, me]);
  const count = (key: string) => todos.filter((t) => !t.done_at && inView(t, key)).length;
  const sorter = useCallback((a: Todo, b: Todo) => {
    if (sort === "abjad") return a.title.localeCompare(b.title, "id");
    if (sort === "penting" && a.important !== b.important) return a.important ? -1 : 1;
    if (sort === "jatuh-tempo") {
      const x = `${a.due_date ?? "9999"}${a.due_time ?? ""}`, y = `${b.due_date ?? "9999"}${b.due_time ?? ""}`;
      if (x !== y) return x < y ? -1 : 1;
    }
    return b.sort - a.sort;
  }, [sort]);
  const viewTodos = current ? todos.filter((t) => inView(t, current)) : [];
  const open = viewTodos.filter((t) => !t.done_at).sort(sorter);
  const done = viewTodos.filter((t) => t.done_at).sort((a, b) => (b.done_at! > a.done_at! ? 1 : -1));
  const selected = openId ? todos.find((t) => t.id === openId) ?? null : null;

  // ---------- reminders while the app is open: toast + system notification ----------
  const fired = useRef(new Set<string>());
  useEffect(() => {
    const timers: number[] = [];
    const horizon = Date.now() + 12 * 36e5;
    for (const t of todos) {
      if (t.done_at || !t.remind_at || !mine(t) || fired.current.has(t.id + t.remind_at)) continue;
      const at = Date.parse(t.remind_at);
      if (at > horizon || at < Date.now() - 60_000) continue;
      timers.push(window.setTimeout(() => {
        fired.current.add(t.id + t.remind_at);
        toast(`Pengingat: ${t.title}`, "ok", { duration: 12000, action: { label: "Buka", onClick: () => openTask(t.id) } });
        try { if (Notification.permission === "granted") new Notification("Pengingat To Do", { body: t.title, icon: "/pwa/icon-192.png", tag: t.id }); } catch { /* unsupported */ }
      }, Math.max(0, at - Date.now())));
    }
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todos]);

  // ---------- context menu on a task ----------
  const moveTargets = (t: Todo): CtxItem[] => [
    { label: "Tugas", icon: House, onSelect: () => patch(t.id, { list_id: null }) },
    ...lists.filter((l) => l.id !== t.list_id).map((l) => ({ label: l.name, onSelect: () => patch(t.id, { list_id: l.id }) })),
  ];
  const taskMenu = (e: React.MouseEvent, t: Todo) => ctx.open(e, [
    { label: t.my_day === today ? "Hapus dari Hari Ini" : "Tambahkan ke Hari Ini", icon: Sun, onSelect: () => patch(t.id, { my_day: t.my_day === today ? null : today }) },
    { label: t.important ? "Hapus tanda penting" : "Tandai penting", icon: Star, onSelect: () => patch(t.id, { important: !t.important }) },
    { label: t.done_at ? "Tandai belum selesai" : "Tandai selesai", icon: Check, onSelect: () => toggleDone(t) },
    { sep: true },
    { label: "Jatuh tempo hari ini", icon: CalendarDays, onSelect: () => patch(t.id, { due_date: today }) },
    { label: "Jatuh tempo besok", icon: CalendarClock, onSelect: () => patch(t.id, { due_date: addDays(today, 1) }) },
    ...(t.due_date ? [{ label: "Hapus tanggal jatuh tempo", icon: X, onSelect: () => patch(t.id, { due_date: null, due_time: null }) }] : []),
    { label: "Pindahkan ke…", icon: FolderInput, children: moveTargets(t) },
    { sep: true },
    { label: "Hapus tugas", icon: Trash2, danger: true, onSelect: () => remove(t) },
  ], t.title, { only: true });

  const title = current ? (isSmart(current) ? SMART.find((s) => s.key === current)!.label : listById[current]?.name ?? "Daftar") : "To Do";
  const curList = current && !isSmart(current) ? listById[current] : undefined;

  // keyboard: N = new task (focus the add box), Esc closes the detail
  const addRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, [contenteditable=true], [role=dialog]") || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape" && openId) { e.preventDefault(); openTask(null); }
    };
    const n = (e: Event) => { e.preventDefault(); if (addRef.current) addRef.current.focus(); else openQuick(); };
    window.addEventListener("keydown", k);
    window.addEventListener("cgi:new", n);
    return () => { window.removeEventListener("keydown", k); window.removeEventListener("cgi:new", n); };
  });

  const [shareOpen, setShareOpen] = useState(false);

  // ---------- floating add: tap = current view's defaults, hold = presets ----------
  const presets = usePresets();
  const [quick, setQuick] = useState<{ draft: Draft; name?: string; expand?: boolean } | null>(null);
  const [managePresets, setManagePresets] = useState(false);
  const viewDefaults = (k: string | null): Partial<Preset> =>
    !k || k === "hari-ini" ? { my_day: true } : k === "penting" ? { important: true } : k === "terjadwal" ? { due: "today" } : k === "untuk-saya" ? { assign: me } : isSmart(k) ? {} : { list_id: k };
  const openQuick = (p?: Preset) => setQuick({ draft: draftFrom(p ?? viewDefaults(current), today), name: p?.label, expand: p?.assign === "pick" });
  // the "Tambah tugas" buttons on empty pages: the box above the list when it is there, the add sheet otherwise
  const addNow = () => { if (addRef.current) addRef.current.focus(); else openQuick(); };
  const asked = useRef<string | null>(null);
  useEffect(() => { // /todo?tambah=1, from the dashboard
    const want = sp.get("tambah");
    if (!want || asked.current === want) { if (!want) asked.current = null; return; }
    asked.current = want; syncUrl("hari-ini", null);
    setTimeout(() => { if (want === "1") addNow(); else setQuick({ draft: { ...draftFrom({ my_day: true }, today), title: want.slice(0, 300) } }); }, 350); // "?tambah=<text>": from the search
  }); // eslint-disable-line react-hooks/exhaustive-deps
  const jump = (k: string) => {
    if (k === "#carry") { if (current !== "hari-ini") go("hari-ini"); setTimeout(() => document.getElementById("carry")?.scrollIntoView({ behavior: "smooth", block: "start" }), 120); return; }
    go(k);
  };

  return (
    <div className={clsx("grid gap-[var(--sp-gap)] pb-20 lg:pb-16", wide && "grid-cols-[230px_minmax(0,1fr)]", xl && selected && "max-[1439px]:gap-5 max-[1439px]:grid-cols-[200px_minmax(0,1fr)_320px] min-[1440px]:grid-cols-[230px_minmax(0,1fr)_360px]")}>
      {/* lists column (desktop) / lists screen (phone) */}
      {(wide || !current) && (
        <div className="min-w-0 space-y-[var(--sp-part)]">
          {!wide && <TodaySummary todos={todos} me={me} today={today} onGo={jump} onOpen={() => go("hari-ini")} onAdd={() => openQuick()} compact />}
          <ListsNav current={current} lists={lists} me={me} count={count} go={go} onNewList={newList} wide={wide} />
        </div>
      )}

      {current && (
        <section className="@container min-w-0">
          <header className={clsx("flex flex-wrap items-center gap-x-2 gap-y-3", current === "hari-ini" ? "mb-1" : "mb-[var(--sp-part)]")}>
            {!wide && (
              <button type="button" className="btn btn-icon btn-sm" onClick={() => go(null)} aria-label="Kembali ke daftar"><ChevronLeft size={18} /></button>
            )}
            <ListTitle title={title} smart={isSmart(current) ? current : null} list={curList} canEdit={!!curList && curList.owner === me} onRename={(name) => curList && editList(curList.id, { name })} />
            <div className="ml-auto flex items-center gap-[var(--sp-item)]">
              {current === "hari-ini" && <Suggestions todos={todos.filter((t) => !t.done_at && mine(t) && t.my_day !== today && !!t.due_date && t.due_date <= addDays(today, 1))} today={today} onAdd={(t) => patch(t.id, { my_day: today })} />}
              {curList && <button type="button" className="btn btn-sm" onClick={() => setShareOpen(true)} title="Bagikan daftar"><Share2 size={15} /><span className="hidden @lg:inline">{curList.shared ? "Semua staf" : curList.members.length ? `${curList.members.length} orang` : "Bagikan"}</span></button>}
              <Link href={`/kalender?src=todo&v=${current === "hari-ini" ? "minggu" : "bulan"}`} className="btn btn-sm" title="Lihat tugas di kalender">
                <CalendarDays size={15} /><span className="hidden @lg:inline">Kalender</span>
              </Link>
              <button type="button" className="btn btn-sm" title="Urutkan"
                onClick={(e) => ctx.open(e, (Object.keys(SORT_LABEL) as SortKey[]).map((s) => ({ label: `${sort === s ? "✓ " : ""}${SORT_LABEL[s]}`, onSelect: () => chooseSort(s) })), "Urutkan", { only: true })}>
                <ArrowUpDown size={15} /><span className="hidden @lg:inline">{SORT_LABEL[sort]}</span>
              </button>
              {curList && curList.owner === me && (
                <button type="button" className="btn btn-icon btn-sm" aria-label="Opsi daftar"
                  onClick={(e) => ctx.open(e, [
                    { label: "Warna", icon: Pencil, children: Object.keys(LIST_COLORS).map((c) => ({ label: `${curList.color === c ? "✓ " : ""}${COLOR_NAME[c]}`, onSelect: () => editList(curList.id, { color: c }) })) },
                    { label: "Bagikan…", icon: Share2, onSelect: () => setShareOpen(true) },
                    { sep: true },
                    { label: "Hapus daftar", icon: Trash2, danger: true, onSelect: () => dropList(curList) },
                  ], curList.name, { only: true })}>
                  <MoreHorizontal size={17} />
                </button>
              )}
            </div>
          </header>
          {current === "hari-ini" && <p className="mb-[var(--sp-part)] text-sm text-[var(--ink-2)]">{new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Jakarta" }).format(new Date())}</p>}

          {current === "hari-ini" && (
            <div className="mb-[var(--sp-sec)] space-y-[var(--sp-sec)]">
              <TodaySummary todos={todos} me={me} today={today} onGo={jump} />
              <CarryOver todos={todos} me={me} today={today} onBring={(t) => patch(t.id, { my_day: today })} onBringAll={bringAll} onOpen={(t) => openTask(t.id)} onMoveDue={(t) => patch(t.id, { due_date: today })} />
            </div>
          )}
          {current === "hari-ini" && (wide || open.length > 0) && <h2 className="sec-title mb-[var(--sp-head)]">Tugas hari ini</h2>}
          {wide && <AddTask inputRef={addRef} onAdd={(t) => create(t, current)} placeholder={current === "hari-ini" ? "Tambah tugas untuk hari ini" : "Tambah tugas"} />}

          {current === "terjadwal" ? (
            <Scheduled todos={open} today={today} render={renderRow} />
          ) : (
            <ul className={clsx("space-y-[var(--sp-item)]", wide && "mt-[var(--sp-head)]")}>
              <AnimatePresence initial={false}>{open.map(renderRow)}</AnimatePresence>
            </ul>
          )}
          {!open.length && (
            <Empty key={current} view={current} name={title} icon={isSmart(current) ? undefined : "ListTodo"} todos={todos} mine={mine} today={today} finished={current === "hari-ini" ? done.length > 0 : false} roomy={wide}
              onAdd={addNow} onIdea={(t) => create(t, current)} onPatch={patch} onAssign={() => openQuick(BUILTIN.find((p) => p.id === "rekan"))} />
          )}
          {!!done.length && <Completed n={done.length}>{done.map(renderRow)}</Completed>}
        </section>
      )}

      {/* detail: right pane on wide screens, sheet otherwise */}
      {selected && xl && (
        <aside className="glass sticky top-[calc(var(--hdr)+16px)] max-h-[calc(100dvh-var(--hdr)-40px)] self-start overflow-y-auto rounded-[24px] p-5">
          <Detail key={selected.id} t={selected} {...detailProps()} />
        </aside>
      )}
      {!xl && (
        <BottomSheet open={!!selected} onClose={() => openTask(null)} title="Detail tugas">
          {selected && <div className="pt-1"><Detail key={selected.id} t={selected} {...detailProps()} /></div>}
        </BottomSheet>
      )}
      {curList && <ShareSheet open={shareOpen} onClose={() => setShareOpen(false)} list={curList} people={people.filter((p) => p.id !== curList.owner)} canEdit={curList.owner === me} owner={peopleById[curList.owner]?.full_name}
        onSave={(p) => editList(curList.id, p)} />}
      <QuickAddFab onTap={() => openQuick()} onPreset={openQuick} presets={presets.visible} onManage={() => setManagePresets(true)} />
      <QuickAddSheet open={!!quick} onClose={() => setQuick(null)} initial={quick?.draft ?? draftFrom({}, today)} presetName={quick?.name} expand={quick?.expand}
        onAdd={createDraft} lists={lists} people={people} me={me} today={today} onSavePreset={(p) => { presets.add(p); toast(`Pintasan "${p.label}" disimpan · tahan tombol + untuk memakainya`); }} />
      <PresetSheet open={managePresets} onClose={() => setManagePresets(false)} presets={presets} />
    </div>
  );

  function detailProps() {
    return {
      today, lists, people, peopleById, me,
      onPatch: (p: Partial<Todo>) => selected && patch(selected.id, p),
      onToggle: () => selected && toggleDone(selected),
      onDelete: () => selected && remove(selected),
      onClose: () => openTask(null),
    };
  }

  function renderRow(t: Todo) {
    const overdue = !t.done_at && t.due_date && t.due_date < today;
    const stepsDone = t.steps?.filter((s) => s.done).length ?? 0;
    const showList = current && isSmart(current) && current !== "tugas";
    const who = t.assigned_to ? peopleById[t.assigned_to] : null;
    return (
      <motion.li key={t.id} layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0, marginTop: 0 }} transition={{ duration: 0.25, ease: [0.32, 0.72, 0, 1] }}
        onContextMenu={(e) => taskMenu(e, t)}
        className={clsx(TILE, "group flex items-center gap-3 rounded-2xl px-4 py-[var(--sp-row)]", openId === t.id && "ring-2 ring-[var(--color-gold)]/60")}>
        <CheckCircle done={!!t.done_at} onClick={() => toggleDone(t)} label={t.title} />
        <button type="button" className="min-w-0 flex-1 text-left" onClick={() => openTask(openId === t.id ? null : t.id)}>
          <span className={clsx("block truncate text-[14px]", t.done_at && "text-[var(--ink-2)] line-through")}>{t.title}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-[var(--ink-2)] empty:hidden">
            {t.my_day === today && current !== "hari-ini" && <span className="inline-flex items-center gap-1"><Sun size={11} /> Hari Ini</span>}
            {showList && <span className="inline-flex items-center gap-1">{t.list_id && listById[t.list_id] ? <i className="h-2 w-2 rounded-full" style={{ background: LIST_COLORS[listById[t.list_id].color] }} /> : null}{t.list_name}</span>}
            {!!t.steps?.length && <span className="inline-flex items-center gap-1"><ListChecks size={11} /> {stepsDone} dari {t.steps.length}</span>}
            {t.due_date && <span className={clsx("inline-flex items-center gap-1", overdue && "font-semibold text-red-600", t.due_date === today && !t.done_at && "font-semibold text-[var(--color-academic)]")}><CalendarDays size={11} /> {dueLabel(t.due_date, today)}{t.due_time ? ` ${t.due_time.slice(0, 5).replace(":", ".")}` : ""}</span>}
            {t.repeat && <RepeatIcon size={11} aria-label={REPEAT_LABEL[t.repeat]} />}
            {t.remind_at && !t.done_at && <span className="inline-flex items-center gap-1"><Bell size={11} /> {remindLabel(t.remind_at, today)}</span>}
            {t.notes && <StickyNote size={11} aria-label="Ada catatan" />}
            {t.shared && <Users size={11} aria-label="Daftar bersama" />}
          </span>
        </button>
        {who && <span title={`Ditugaskan ke ${who.full_name}`} className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-academic)]/20 text-[10px] font-bold text-[var(--color-navy)] dark:text-white">{initials(who.full_name)}</span>}
        <button type="button" onClick={() => { haptic(6); patch(t.id, { important: !t.important }); }} aria-pressed={t.important} aria-label={t.important ? "Hapus tanda penting" : "Tandai penting"}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-white/50 dark:hover:bg-white/10">
          <Star size={17} className={t.important ? "fill-rose-500 text-rose-500" : "text-[var(--ink-2)]"} />
        </button>
      </motion.li>
    );
  }
}

const COLOR_NAME: Record<string, string> = { navy: "Navy", blue: "Biru", gold: "Emas", green: "Hijau", red: "Merah", purple: "Ungu", teal: "Toska", gray: "Abu-abu" };

function CheckCircle({ done, onClick, label }: { done: boolean; onClick: () => void; label: string }) {
  return (
    <button type="button" role="checkbox" aria-checked={done} aria-label={`${done ? "Batalkan selesai" : "Tandai selesai"}: ${label}`} onClick={onClick}
      className={clsx("group/c relative flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border-2 transition-colors",
        done ? "border-[var(--color-academic)] bg-[var(--color-academic)] text-white" : "border-[var(--ink-2)]/60 text-[var(--ink-2)] hover:border-[var(--color-academic)]")}>
      <motion.span initial={false} animate={{ scale: done ? 1 : 0.6, opacity: done ? 1 : 0 }} className="group-hover/c:!opacity-60">
        <Check size={13} strokeWidth={3} />
      </motion.span>
    </button>
  );
}

function ListsNav({ current, lists, me, count, go, onNewList, wide }:
  { current: string | null; lists: TodoList[]; me: string; count: (k: string) => number; go: (k: string) => void; onNewList: (n: string) => void; wide: boolean }) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const item = (key: string, label: string, icon: React.ReactNode, extra?: React.ReactNode) => {
    const n = count(key); const on = current === key;
    return (
      <li key={key}>
        <button type="button" onClick={() => go(key)} aria-current={on ? "page" : undefined}
          className={clsx("flex w-full items-center gap-3 rounded-xl px-3 text-left text-[14px] transition-colors", wide ? "h-[var(--sp-nav)]" : "h-[52px]",
            on ? "bg-white/70 font-semibold text-[var(--color-navy)] shadow-[0_6px_18px_-10px_rgba(21,59,89,.45)] dark:bg-white/12 dark:text-white" : "hover:bg-white/40 dark:hover:bg-white/5")}>
          {icon}<span className="min-w-0 flex-1 truncate">{label}</span>{extra}
          {n > 0 && <span className="text-xs tabular-nums text-[var(--ink-2)]">{n}</span>}
          {!wide && <ChevronRight size={16} className="text-[var(--ink-2)]" />}
        </button>
      </li>
    );
  };
  return (
    <nav className={clsx("glass self-start rounded-[24px] p-3", wide && "sticky top-[calc(var(--hdr)+16px)]")} aria-label="Daftar tugas">
      <ul className="space-y-0.5">
        {SMART.map((s) => { const I = SMART_ICON[s.key]; return item(s.key, s.label, <I size={18} className={SMART_TINT[s.key]} />); })}
      </ul>
      <div className="mx-3 my-3 h-px bg-[var(--line)]" />
      <ul className="space-y-0.5">
        {lists.map((l) => item(l.id, l.name,
          l.emoji ? <span className="w-[18px] text-center text-base leading-none">{l.emoji}</span> : <span className="flex w-[18px] justify-center"><i className="h-3 w-3 rounded-full" style={{ background: LIST_COLORS[l.color] }} /></span>,
          (l.shared || l.members.length > 0 || l.owner !== me) ? <Users size={13} className="text-[var(--ink-2)]" aria-label="Dibagikan" /> : null))}
      </ul>
      {adding ? (
        <form className="mt-1 flex gap-1.5 p-1" onSubmit={(e) => { e.preventDefault(); if (name.trim()) { onNewList(name.trim()); setName(""); setAdding(false); } }}>
          <input autoFocus className="field h-9 flex-1 text-sm" placeholder="Nama daftar" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} onBlur={() => !name && setAdding(false)} onKeyDown={(e) => e.key === "Escape" && setAdding(false)} />
          <button className="btn btn-sm btn-primary" disabled={!name.trim()}>Buat</button>
        </form>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="mt-1 flex h-[var(--sp-nav)] w-full items-center gap-3 rounded-xl px-3 text-[14px] text-[var(--color-academic)] hover:bg-white/40 dark:hover:bg-white/5">
          <ListPlus size={18} /> Daftar baru
        </button>
      )}
    </nav>
  );
}

/** the open list's name; travels into the header while scrolling, like every page title */
function ListName({ title, color, onEdit }: { title: string; color?: string; onEdit?: () => void }) {
  const h1 = useRef<HTMLHeadingElement>(null);
  useDockSource({ title: h1 }, { label: title, context: "To Do", icon: "ListTodo" });
  return (
    <h1 ref={h1} className={clsx("truncate text-2xl font-bold", onEdit && "cursor-text")} style={{ fontFamily: "var(--font-display)", color }} onClick={onEdit} title={onEdit ? "Klik untuk mengganti nama" : undefined}>
      <span className={clsx(!color && "text-[var(--color-navy)] dark:text-white")}>{title}</span>
    </h1>
  );
}

function ListTitle({ title, smart, list, canEdit, onRename }: { title: string; smart: SmartKey | null; list?: TodoList; canEdit: boolean; onRename: (n: string) => void }) {
  const [edit, setEdit] = useState(false);
  const [val, setVal] = useState(title);
  useEffect(() => setVal(title), [title]);
  const I = smart ? SMART_ICON[smart] : null;
  const color = list ? LIST_COLORS[list.color] : undefined;
  const save = () => { setEdit(false); if (val.trim() && val.trim() !== title) onRename(val.trim()); else setVal(title); };
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      {I && <I size={24} className={SMART_TINT[smart!]} />}
      {list?.emoji && <span className="text-2xl leading-none">{list.emoji}</span>}
      {edit ? (
        <input autoFocus className="field h-10 min-w-0 text-xl font-bold" value={val} maxLength={60} onChange={(e) => setVal(e.target.value)} onBlur={save}
          onKeyDown={(e) => { if (e.key === "Enter") save(); if (e.key === "Escape") { setVal(title); setEdit(false); } }} />
      ) : (
        <ListName title={title} color={color} onEdit={canEdit ? () => setEdit(true) : undefined} />
      )}
    </div>
  );
}

function AddTask({ onAdd, placeholder, inputRef }: { onAdd: (t: string) => Promise<boolean>; placeholder: string; inputRef: React.RefObject<HTMLInputElement | null> }) {
  const [v, setV] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form className="glass flex items-center gap-3 rounded-2xl px-4 py-2" onSubmit={async (e) => {
      e.preventDefault(); const t = v.trim(); if (!t || busy) return;
      setBusy(true); const ok = await onAdd(t); setBusy(false); if (ok) setV("");
    }}>
      <Plus size={20} className="shrink-0 text-[var(--color-academic)]" />
      <input ref={inputRef} className="h-10 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-[var(--ink-2)]" placeholder={placeholder} value={v} maxLength={300}
        onChange={(e) => setV(e.target.value)} enterKeyHint="done" aria-label={placeholder} />
      {v.trim() && <button className="btn btn-sm btn-primary" disabled={busy}>Tambah</button>}
    </form>
  );
}

function Scheduled({ todos, today, render }: { todos: Todo[]; today: string; render: (t: Todo) => React.ReactNode }) {
  const groups: [string, Todo[]][] = [
    ["Terlambat", todos.filter((t) => t.due_date! < today)],
    ["Hari ini", todos.filter((t) => t.due_date === today)],
    ["Besok", todos.filter((t) => t.due_date === addDays(today, 1))],
    ["7 hari ke depan", todos.filter((t) => t.due_date! > addDays(today, 1) && t.due_date! <= addDays(today, 7))],
    ["Nanti", todos.filter((t) => t.due_date! > addDays(today, 7))],
  ];
  return (
    <div className="mt-[var(--sp-part)] space-y-[var(--sp-part)]">
      {groups.filter(([, l]) => l.length).map(([g, l]) => (
        <div key={g}>
          <h2 className={clsx("mb-[var(--sp-item)] text-xs font-bold uppercase tracking-wider", g === "Terlambat" ? "text-red-600" : "text-[var(--ink-2)]")}>{g} · {l.length}</h2>
          <ul className="space-y-[var(--sp-item)]"><AnimatePresence initial={false}>{l.sort((a, b) => `${a.due_date}${a.due_time ?? ""}` < `${b.due_date}${b.due_time ?? ""}` ? -1 : 1).map(render)}</AnimatePresence></ul>
        </div>
      ))}
    </div>
  );
}

function Completed({ n, children }: { n: number; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-[var(--sp-part)]">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex items-center gap-1.5 rounded-xl px-2 py-1 text-sm font-semibold text-[var(--ink-2)] hover:bg-white/40 dark:hover:bg-white/5">
        <ChevronDown size={16} className={clsx("transition-transform", !open && "-rotate-90")} /> Selesai <span className="tabular-nums">{n}</span>
      </button>
      {open && <ul className="mt-3 space-y-[var(--sp-item)]"><AnimatePresence initial={false}>{children}</AnimatePresence></ul>}
    </div>
  );
}

/** first tasks to try when the school's own data has nothing waiting */
const EXAMPLES: Idea[] = [
  { title: "Susun rencana minggu depan", hint: "" },
  { title: "Kabari orang tua soal perkembangan anak", hint: "" },
  { title: "Rapikan catatan rapat terakhir", hint: "" },
];
const EMPTY: Record<string, { icon: string; title: string; text: string; add: string }> = {
  "hari-ini": { icon: "Sun", title: "Mulai dari satu tugas", text: "Tulis yang paling penting untuk hari ini. Yang lain bisa menyusul.", add: "Tambah tugas sekarang" },
  penting: { icon: "Star", title: "Belum ada tugas penting", text: "Tandai tugas dengan bintang supaya terkumpul di sini.", add: "Tambah tugas penting" },
  terjadwal: { icon: "CalendarDays", title: "Belum ada tugas bertanggal", text: "Tugas yang punya tenggat muncul di sini dan di Kalender.", add: "Tambah tugas bertanggal" },
  "untuk-saya": { icon: "UserRound", title: "Belum ada tugas dari rekan", text: "Tugas yang ditugaskan rekan kepada Anda muncul di sini. Anda juga bisa menugaskan sesuatu ke rekan.", add: "Tugaskan ke rekan" },
  tugas: { icon: "ListTodo", title: "Belum ada tugas", text: "Tulis tugas pertama Anda, atau ambil salah satu saran di bawah.", add: "Tambah tugas sekarang" },
};

/** An empty to-do list: one button to add a task, then tasks that fit this list, one tap each. */
function Empty({ view, name, icon, todos, mine, today, finished, roomy, onAdd, onIdea, onPatch, onAssign }: {
  view: string; name: string; icon?: string; todos: Todo[]; mine: (t: Todo) => boolean; today: string; finished: boolean; roomy: boolean;
  onAdd: () => void; onIdea: (title: string) => Promise<boolean>; onPatch: (id: string, p: Partial<Todo>) => Promise<void>; onAssign: () => void;
}) {
  const [ideas, setIdeas] = useState<Idea[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const wantIdeas = view === "hari-ini" || view === "tugas";
  useEffect(() => {
    if (!wantIdeas) return;
    let live = true;
    todoIdeas().then((r) => { if (live) setIdeas(r); }).catch(() => { if (live) setIdeas([]); });
    return () => { live = false; };
  }, [wantIdeas]);

  const act = (key: string, f: () => Promise<unknown>) => async () => { if (busy) return; setBusy(key); await f(); setBusy(null); };
  // tasks that are already written down somewhere else and fit here
  const fit = todos.filter((t) => !t.done_at && mine(t) && (view === "hari-ini" ? t.my_day !== today && !!t.due_date && t.due_date <= addDays(today, 1) : view === "penting" ? !t.important : view === "terjadwal" ? !t.due_date : false))
    .sort((a, b) => (a.due_date ?? "9").localeCompare(b.due_date ?? "9")).slice(0, 3);
  const change: Partial<Todo> = view === "penting" ? { important: true } : view === "terjadwal" ? { due_date: addDays(today, 1) } : { my_day: today };
  const verb = view === "penting" ? "Tandai penting" : view === "terjadwal" ? "Beri tenggat besok" : "Bawa ke Hari Ini";
  const rows: (EmptyAction & { key: string })[] = fit.map((t) => ({ key: t.id, label: t.title, hint: `${verb} · ${t.due_date ? dueLabel(t.due_date, today).toLowerCase() : t.list_name}`, icon: view === "penting" ? "Star" : view === "terjadwal" ? "CalendarDays" : "Sun", onClick: act(t.id, () => onPatch(t.id, change)), busy: busy === t.id }));
  const known = new Set(todos.filter((t) => !t.done_at).map((t) => t.title));
  const real = (ideas ?? []).filter((i) => !known.has(i.title)), pool = real.length || !ideas || rows.length || !wantIdeas ? real : EXAMPLES.filter((i) => !known.has(i.title));
  for (const i of pool.slice(0, Math.max(0, 4 - rows.length))) rows.push({ key: i.title, label: i.title, hint: i.hint, icon: "ListTodo", onClick: act(i.title, () => onIdea(i.title)), busy: busy === i.title });

  const list = rows.length > 0 && (
    <ul className="divide-y divide-[var(--line)]">{rows.map(({ key, ...a }) => <li key={key}><Suggestion a={a} end={<Plus size={17} className="shrink-0 text-[var(--ink-2)]" aria-hidden />} /></li>)}</ul>
  );
  const space = roomy ? "mt-[var(--sp-head)]" : "";
  if (finished) return (
    <div className={clsx("glass rounded-[24px] p-[var(--sp-card)]", space)}>
      <EmptyLine text="Tidak ada lagi yang tersisa untuk hari ini." action={{ label: "Tambah tugas lagi", icon: "Plus", onClick: onAdd }} />
      {list && <div className="mt-[var(--sp-part)]"><p className="mb-[var(--sp-item)] text-[13px] font-semibold text-[var(--ink-2)]">Bisa juga dikerjakan</p>{list}</div>}
    </div>
  );
  const e = EMPTY[view] ?? { icon: icon ?? "ListTodo", title: `${name} masih kosong`, text: "Tulis tugas pertama untuk daftar ini.", add: "Tambah tugas sekarang" };
  return (
    <div className={clsx("glass rounded-[24px]", space)}>
      <EmptyState bare className={list ? "!pb-0" : undefined} level={3} icon={e.icon} title={e.title} text={e.text} primary={{ label: e.add, icon: "Plus", onClick: view === "untuk-saya" ? onAssign : onAdd }} />
      {list && <div className="mx-auto max-w-md px-[var(--sp-card)] pt-[var(--sp-sec)] pb-[var(--sp-card)]"><p className="mb-[var(--sp-item)] text-[13px] font-semibold text-[var(--ink-2)]">{fit.length || real.length ? "Saran untuk Anda" : "Contoh, ketuk untuk memakai"}</p>{list}</div>}
    </div>
  );
}

function Suggestions({ todos, today, onAdd }: { todos: Todo[]; today: string; onAdd: (t: Todo) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn btn-sm" onClick={() => setOpen(true)} title="Saran untuk Hari Ini">
        <Lightbulb size={15} /><span className="hidden @lg:inline">Saran</span>{todos.length > 0 && <span className="chip chip-amber !px-1.5 !py-0 text-[11px]">{todos.length}</span>}
      </button>
      <BottomSheet open={open} onClose={() => setOpen(false)} title="Saran untuk Hari Ini">
        <div className="py-1">
          {!todos.length ? <p className="py-6 text-center text-sm text-[var(--ink-2)]">Tidak ada saran. Semua tugas yang jatuh tempo sudah ada di Hari Ini.</p> : (
            <ul className="space-y-1.5">
              {todos.map((t) => (
                <li key={t.id} className={clsx(TILE, "flex items-center gap-3 rounded-2xl px-3 py-2.5")}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{t.title}</p>
                    <p className={clsx("text-xs", t.due_date! < today ? "text-red-600" : "text-[var(--ink-2)]")}>{t.list_name} · {t.due_date! < today ? "terlambat, " : ""}{dueLabel(t.due_date!, today).toLowerCase()}</p>
                  </div>
                  <button type="button" className="btn btn-sm" onClick={() => onAdd(t)}><Plus size={14} /> Hari Ini</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </BottomSheet>
    </>
  );
}

function Detail({ t, today, lists, people, peopleById, me, onPatch, onToggle, onDelete, onClose }: {
  t: Todo; today: string; lists: TodoList[]; people: Person[]; peopleById: Record<string, Person>; me: string;
  onPatch: (p: Partial<Todo>) => void; onToggle: () => void; onDelete: () => void; onClose: () => void;
}) {
  const [title, setTitle] = useState(t.title);
  const [notes, setNotes] = useState(t.notes ?? "");
  const [step, setStep] = useState("");
  useEffect(() => setTitle(t.title), [t.title]);
  const steps = t.steps ?? [];
  const setSteps = (s: Step[]) => onPatch({ steps: s });
  const remindPreset = (ymd: string, hm: string) => onPatch({ remind_at: `${ymd}T${hm}:00+07:00` });
  const askNotify = () => { try { if ("Notification" in window && Notification.permission === "default") Notification.requestPermission(); } catch { /* unsupported */ } };
  const owner = peopleById[t.owner]?.full_name;
  const row = `${TILE} rounded-2xl p-[var(--sp-row)]`;
  return (
    <div className="space-y-[var(--sp-item)]">
      <div className={clsx(row, "flex items-start gap-3")}>
        <div className="pt-2"><CheckCircle done={!!t.done_at} onClick={onToggle} label={t.title} /></div>
        <textarea className="min-h-10 flex-1 resize-none bg-transparent py-1.5 text-[17px] font-semibold outline-none" rows={Math.min(5, Math.ceil(title.length / 20) || 1)} style={{ fieldSizing: "content" } as React.CSSProperties} value={title} maxLength={300} aria-label="Judul tugas"
          onChange={(e) => setTitle(e.target.value.replace(/\n/g, ""))} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); (e.target as HTMLTextAreaElement).blur(); } }}
          onBlur={() => { const v = title.trim(); if (v && v !== t.title) onPatch({ title: v }); else setTitle(t.title); }} />
        <button type="button" onClick={() => onPatch({ important: !t.important })} aria-pressed={t.important} aria-label="Penting" className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/50 dark:hover:bg-white/10">
          <Star size={19} className={t.important ? "fill-rose-500 text-rose-500" : "text-[var(--ink-2)]"} />
        </button>
        <button type="button" onClick={onClose} aria-label="Tutup detail" className="hidden h-9 w-9 items-center justify-center rounded-full hover:bg-white/50 xl:flex dark:hover:bg-white/10"><X size={18} /></button>
      </div>

      {/* steps */}
      <div className={row}>
        <ul className="space-y-1">
          {steps.map((s, i) => (
            <li key={s.id} className="group flex items-center gap-2.5">
              <CheckCircle done={s.done} onClick={() => setSteps(steps.map((x, j) => (j === i ? { ...x, done: !x.done } : x)))} label={s.title} />
              <input className={clsx("h-8 min-w-0 flex-1 bg-transparent text-sm outline-none", s.done && "text-[var(--ink-2)] line-through")} defaultValue={s.title} maxLength={300} aria-label="Langkah"
                onBlur={(e) => { const v = e.target.value.trim(); if (!v) setSteps(steps.filter((_, j) => j !== i)); else if (v !== s.title) setSteps(steps.map((x, j) => (j === i ? { ...x, title: v } : x))); }} />
              <button type="button" className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink-2)] opacity-60 hover:bg-white/50 hover:opacity-100 dark:hover:bg-white/10" aria-label={`Hapus langkah ${s.title}`}
                onClick={async () => { if (await askConfirm({ title: `Hapus langkah “${s.title}”?` })) setSteps(steps.filter((x) => x.id !== s.id)); }}><X size={14} /></button>
            </li>
          ))}
        </ul>
        <form className="flex items-center gap-2.5" onSubmit={(e) => { e.preventDefault(); const v = step.trim(); if (!v) return; setSteps([...steps, { id: uid(), title: v, done: false }]); setStep(""); }}>
          <Plus size={18} className="ml-0.5 text-[var(--color-academic)]" />
          <input className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[var(--color-academic)]" placeholder={steps.length ? "Langkah berikutnya" : "Tambah langkah"} value={step} maxLength={300} onChange={(e) => setStep(e.target.value)} />
        </form>
      </div>

      <button type="button" onClick={() => onPatch({ my_day: t.my_day === today ? null : today })}
        className={clsx(row, "flex w-full items-center gap-3 text-left text-sm", t.my_day === today && "font-semibold text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]")}>
        <Sun size={18} /> {t.my_day === today ? "Ditambahkan ke Hari Ini" : "Tambahkan ke Hari Ini"}
        {t.my_day === today && <X size={15} className="ml-auto text-[var(--ink-2)]" />}
      </button>

      <div className={clsx(row, "space-y-3 text-sm")}>
        {/* reminder */}
        <Field icon={<Bell size={17} />} label="Ingatkan saya">
          <input type="datetime-local" className="field h-9 w-full text-sm" value={t.remind_at ? wallJkt(t.remind_at) : ""} aria-label="Waktu pengingat"
            onChange={(e) => { askNotify(); onPatch({ remind_at: e.target.value ? `${e.target.value}:00+07:00` : null }); }} />
          <Chips items={[
            ["Nanti 17.00", () => { askNotify(); remindPreset(today, "17:00"); }],
            ["Besok 09.00", () => { askNotify(); remindPreset(addDays(today, 1), "09:00"); }],
            ["Senin 09.00", () => { askNotify(); remindPreset(nextMonday(today), "09:00"); }],
            ...(t.remind_at ? [["Hapus", () => onPatch({ remind_at: null })] as [string, () => void]] : []),
          ]} />
        </Field>
        {/* due */}
        <Field icon={<CalendarDays size={17} />} label="Jatuh tempo">
          <div className="flex gap-2">
            <input type="date" className="field h-9 min-w-0 flex-1 text-sm" value={t.due_date ?? ""} aria-label="Tanggal jatuh tempo" onChange={(e) => onPatch({ due_date: e.target.value || null, ...(e.target.value ? {} : { due_time: null }) })} />
            <input type="time" className="field h-9 w-28 text-sm" value={t.due_time?.slice(0, 5) ?? ""} aria-label="Jam" disabled={!t.due_date} onChange={(e) => onPatch({ due_time: e.target.value || null })} />
          </div>
          <Chips items={[
            ["Hari ini", () => onPatch({ due_date: today })], ["Besok", () => onPatch({ due_date: addDays(today, 1) })], ["Minggu depan", () => onPatch({ due_date: nextMonday(today) })],
            ...(t.due_date ? [["Hapus", () => onPatch({ due_date: null, due_time: null })] as [string, () => void]] : []),
          ]} />
        </Field>
        {/* repeat */}
        <Field icon={<RepeatIcon size={17} />} label="Ulangi">
          <select className="field h-9 w-full text-sm" value={t.repeat ?? ""} aria-label="Ulangi" onChange={(e) => onPatch({ repeat: (e.target.value || null) as Repeat | null, ...(e.target.value && !t.due_date ? { due_date: today } : {}) })}>
            <option value="">Tidak berulang</option>
            {(Object.keys(REPEAT_LABEL) as Repeat[]).map((r) => <option key={r} value={r}>{REPEAT_LABEL[r]}</option>)}
          </select>
        </Field>
      </div>

      <div className={clsx(row, "space-y-3 text-sm")}>
        <Field icon={<UserRound size={17} />} label="Tugaskan ke">
          <select className="field h-9 w-full text-sm" value={t.assigned_to ?? ""} aria-label="Tugaskan ke" onChange={(e) => onPatch({ assigned_to: e.target.value || null })}>
            <option value="">Belum ditugaskan</option>
            <option value={me}>Saya sendiri</option>
            {people.filter((p) => p.id !== me).map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
          </select>
        </Field>
        <Field icon={<FolderInput size={17} />} label="Daftar">
          <select className="field h-9 w-full text-sm" value={t.list_id ?? ""} aria-label="Daftar" onChange={(e) => onPatch({ list_id: e.target.value || null })}>
            <option value="">Tugas</option>
            {lists.map((l) => <option key={l.id} value={l.id}>{l.emoji ? `${l.emoji} ` : ""}{l.name}{l.shared || l.members.length ? " (bersama)" : ""}</option>)}
          </select>
        </Field>
      </div>

      <div className={row}>
        <textarea className="min-h-28 w-full resize-y bg-transparent text-sm outline-none placeholder:text-[var(--ink-2)]" placeholder="Tambahkan catatan" value={notes} maxLength={5000} aria-label="Catatan"
          onChange={(e) => setNotes(e.target.value)} onBlur={() => { if ((t.notes ?? "") !== notes) onPatch({ notes: notes || null }); }} />
      </div>

      <div className="flex items-center gap-2 px-1 pb-2 text-xs text-[var(--ink-2)]">
        <span className="min-w-0 flex-1 truncate">
          {t.done_at ? `Selesai ${dueLabel(wallJkt(t.done_at).slice(0, 10), today).toLowerCase()}` : `Dibuat ${dueLabel(wallJkt(t.created_at).slice(0, 10), today).toLowerCase()}`}{owner && t.owner !== me ? ` oleh ${owner}` : ""}
        </span>
        <button type="button" className="btn btn-sm text-red-700 dark:text-red-300" onClick={onDelete}>
          <Trash2 size={14} /> Hapus
        </button>
      </div>
    </div>
  );
}

function Field({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="mt-2 text-[var(--ink-2)]">{icon}</span>
      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="text-xs font-semibold text-[var(--ink-2)]">{label}</p>
        {children}
      </div>
    </div>
  );
}

function Chips({ items }: { items: [string, () => void][] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map(([l, f]) => <button key={l} type="button" onClick={f} className="chip chip-gray hover:brightness-95">{l}</button>)}
    </div>
  );
}

function ShareSheet({ open, onClose, list, people, canEdit, owner, onSave }: {
  open: boolean; onClose: () => void; list: TodoList; people: Person[]; canEdit: boolean; owner?: string; onSave: (p: Partial<TodoList>) => void;
}) {
  const [q, setQ] = useState("");
  const shown = people.filter((p) => p.full_name.toLowerCase().includes(q.toLowerCase()));
  const toggle = (id: string) => onSave({ members: list.members.includes(id) ? list.members.filter((m) => m !== id) : [...list.members, id] });
  return (
    <BottomSheet open={open} onClose={onClose} title={`Bagikan "${list.name}"`}>
      <div className="space-y-3 py-1">
        {!canEdit && <p className="rounded-2xl bg-[var(--color-gold)]/15 px-3 py-2 text-sm">Daftar ini dibagikan oleh {owner ?? "rekan"}. Hanya pembuatnya yang dapat mengubah anggota.</p>}
        <label className={clsx(TILE, "flex items-center gap-3 rounded-2xl px-3 py-3")}>
          <Users size={18} className="text-[var(--color-academic)]" />
          <span className="flex-1 text-sm"><span className="font-semibold">Semua staf</span><br /><span className="text-xs text-[var(--ink-2)]">Setiap staf dapat melihat dan mengerjakan tugas di daftar ini</span></span>
          <Switch checked={list.shared} disabled={!canEdit} onChange={(v) => onSave({ shared: v })} />
        </label>
        {!list.shared && (
          <>
            <p className="px-1 text-xs font-semibold text-[var(--ink-2)]">Atau pilih orang ({list.members.length} dipilih)</p>
            <input className="field h-10 w-full text-sm" placeholder="Cari nama" value={q} onChange={(e) => setQ(e.target.value)} />
            <ul className="max-h-72 space-y-1 overflow-y-auto">
              {shown.map((p) => (
                <li key={p.id}>
                  <label className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 hover:bg-white/40 dark:hover:bg-white/5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-academic)]/20 text-xs font-bold">{initials(p.full_name)}</span>
                    <span className="flex-1 text-sm">{p.full_name}</span>
                    <input type="checkbox" className="h-5 w-5" checked={list.members.includes(p.id)} disabled={!canEdit} onChange={() => toggle(p.id)} />
                  </label>
                </li>
              ))}
              {!shown.length && <li className="py-4 text-center text-sm text-[var(--ink-2)]">Tidak ada nama yang cocok.</li>}
            </ul>
          </>
        )}
      </div>
    </BottomSheet>
  );
}

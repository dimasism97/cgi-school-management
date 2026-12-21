/** TipTap setup shared by the document viewer (/dokumen/[id]) and the editor (/dokumen/[id]/edit). */
import { Extension, Node, mergeAttributes, type Editor } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { Node as PMNode } from "@tiptap/pm/model";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import Highlight from "@tiptap/extension-highlight";
import Image from "@tiptap/extension-image";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import { TaskList, TaskItem } from "@tiptap/extension-list";
import { TableKit, TableCell, TableHeader } from "@tiptap/extension-table";
import { TextStyleKit } from "@tiptap/extension-text-style";
import { CharacterCount, Placeholder } from "@tiptap/extensions";

/* ---------- page break ---------- */
declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    pageBreak: { setPageBreak: () => ReturnType };
    searchReplace: {
      setSearchTerm: (term: string) => ReturnType;
      setReplaceTerm: (term: string) => ReturnType;
      setCaseSensitive: (on: boolean) => ReturnType;
      gotoResult: (step: 1 | -1) => ReturnType;
      replaceCurrent: () => ReturnType;
      replaceAll: () => ReturnType;
    };
  }
}

/** `<div data-page-break class="page-break">`: dashed "Halaman baru" line on screen, a real page break in print and .docx. */
export const PageBreak = Node.create({
  name: "pageBreak",
  group: "block",
  atom: true,
  selectable: true,
  parseHTML: () => [{ tag: "div[data-page-break]" }, { tag: "div.page-break" }],
  renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes, { "data-page-break": "", class: "page-break", style: "page-break-after: always" })],
  addCommands() {
    return {
      setPageBreak: () => ({ chain }) => chain().insertContent([{ type: this.name }, { type: "paragraph" }]).run(),
    };
  },
  addKeyboardShortcuts() {
    return { "Mod-Enter": () => this.editor.commands.setPageBreak() };
  },
});

/* ---------- table cells with a background colour ---------- */
const bg = {
  backgroundColor: {
    default: null as string | null,
    parseHTML: (el: HTMLElement) => el.style.backgroundColor || el.getAttribute("data-bg") || null,
    renderHTML: (a: { backgroundColor?: string | null }) => (a.backgroundColor ? { style: `background-color: ${a.backgroundColor}` } : {}),
  },
};
const Cell = TableCell.extend({ addAttributes() { return { ...this.parent?.(), ...bg }; } });
const Header = TableHeader.extend({ addAttributes() { return { ...this.parent?.(), ...bg }; } });

/* ---------- find & replace ---------- */
export type SearchStorage = { term: string; replace: string; caseSensitive: boolean; results: { from: number; to: number }[]; index: number };
const searchKey = new PluginKey<DecorationSet>("searchReplace");
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function findAll(doc: PMNode, term: string, cs: boolean) {
  const out: { from: number; to: number }[] = [];
  if (!term) return out;
  const re = new RegExp(escapeRe(term), cs ? "g" : "gi");
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    // one character per position: text is 1:1, inline leaves (images, line breaks) become U+FFFC
    const text = node.textBetween(0, node.content.size, undefined, "\uFFFC");
    for (const m of text.matchAll(re)) {
      if (!m[0].length) continue;
      out.push({ from: pos + 1 + m.index!, to: pos + 1 + m.index! + m[0].length });
      if (out.length >= 2000) return false;
    }
    return false;
  });
  return out;
}

export const SearchReplace = Extension.create<object, SearchStorage>({
  name: "searchReplace",
  addStorage: () => ({ term: "", replace: "", caseSensitive: false, results: [], index: 0 }),
  addCommands() {
    const s = this.storage;
    const touch = (tr: { setMeta: (k: PluginKey, v: unknown) => unknown }, dispatch: unknown) => { if (dispatch) tr.setMeta(searchKey, true); return true; };
    return {
      setSearchTerm: (term) => ({ tr, dispatch }) => { s.term = term; s.index = 0; return touch(tr, dispatch); },
      setReplaceTerm: (term) => () => { s.replace = term; return true; },
      setCaseSensitive: (on) => ({ tr, dispatch }) => { s.caseSensitive = on; s.index = 0; return touch(tr, dispatch); },
      gotoResult: (step) => ({ tr, dispatch }) => {
        if (!s.results.length) return false;
        s.index = (s.index + step + s.results.length) % s.results.length;
        return touch(tr, dispatch);
      },
      replaceCurrent: () => ({ tr, dispatch }) => {
        const r = s.results[s.index];
        if (!r) return false;
        if (dispatch) {
          if (s.replace) tr.insertText(s.replace, r.from, r.to); else tr.delete(r.from, r.to);
          tr.setMeta(searchKey, true);
        }
        return true;
      },
      replaceAll: () => ({ tr, dispatch }) => {
        if (!s.results.length) return false;
        if (dispatch) {
          for (const r of [...s.results].reverse()) { if (s.replace) tr.insertText(s.replace, r.from, r.to); else tr.delete(r.from, r.to); }
          s.index = 0;
          tr.setMeta(searchKey, true);
        }
        return true;
      },
    };
  },
  addProseMirrorPlugins() {
    const s = this.storage;
    const build = (doc: PMNode) => {
      s.results = findAll(doc, s.term, s.caseSensitive);
      if (s.index >= s.results.length) s.index = 0;
      return DecorationSet.create(doc, s.results.map((r, i) =>
        Decoration.inline(r.from, r.to, { class: i === s.index ? "search-hit search-hit-now" : "search-hit" })));
    };
    return [new Plugin({
      key: searchKey,
      state: {
        init: (_, { doc }) => build(doc),
        apply: (tr, old) => (tr.docChanged || tr.getMeta(searchKey) ? build(tr.doc) : old),
      },
      props: { decorations: (state) => searchKey.getState(state) },
    })];
  },
});

export const searchOf = (ed: Editor) => (ed.storage as unknown as { searchReplace: SearchStorage }).searchReplace;
export const countOf = (ed: Editor) => (ed.storage as unknown as { characterCount: { words: () => number; characters: () => number } }).characterCount;

/* ---------- the set ---------- */
export function docExtensions({ placeholder }: { placeholder?: string } = {}) {
  return [
    StarterKit.configure({ link: { openOnClick: false, autolink: true, HTMLAttributes: { rel: "noopener noreferrer nofollow", target: "_blank" } } }),
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    Highlight.configure({ multicolor: true }),
    Image.configure({ resize: { enabled: true, directions: ["bottom-right", "bottom-left"], minWidth: 48, minHeight: 32, alwaysPreserveAspectRatio: true } }),
    Subscript, Superscript,
    TaskList, TaskItem.configure({ nested: true }),
    TableKit.configure({ table: { resizable: true }, tableCell: false, tableHeader: false }), Cell, Header,
    TextStyleKit,
    PageBreak,
    SearchReplace,
    CharacterCount,
    Placeholder.configure({ placeholder: placeholder ?? "" }),
  ];
}

/** Headings for the outline ("Daftar isi"); `i` is the heading's index among all h1–h3 in the page. */
export function outlineOf(ed: Editor) {
  const out: { level: number; text: string; i: number }[] = [];
  let i = 0;
  ed.state.doc.descendants((n) => {
    if (n.type.name === "heading") { const t = n.textContent.trim(); if (t) out.push({ level: n.attrs.level as number, text: t, i }); i++; return false; }
    return n.isBlock;
  });
  return out;
}

export const FONTS = [
  { label: "Bawaan (Inter)", value: "" },
  { label: "Arial", value: "Arial, Helvetica, sans-serif" },
  { label: "Calibri", value: "Calibri, Carlito, sans-serif" },
  { label: "Times New Roman", value: "\"Times New Roman\", Times, serif" },
  { label: "Georgia", value: "Georgia, serif" },
  { label: "Cambria", value: "Cambria, Caladea, serif" },
  { label: "Verdana", value: "Verdana, sans-serif" },
  { label: "Courier New", value: "\"Courier New\", monospace" },
  { label: "Comic Sans MS", value: "\"Comic Sans MS\", \"Comic Sans\", cursive" },
];
export const SIZES = ["8pt", "9pt", "10pt", "11pt", "12pt", "14pt", "16pt", "18pt", "20pt", "24pt", "28pt", "36pt", "48pt"];
export const TEXT_COLORS = ["#1b2733", "#153B59", "#2c5577", "#6D91AC", "#CF9D46", "#B45309", "#B91C1C", "#BE185D", "#7C3AED", "#047857", "#0E7490", "#64748B"];
export const MARK_COLORS = ["#F3E2BD", "#FEF08A", "#FED7AA", "#FBCFE8", "#DDD6FE", "#BFDBFE", "#BBF7D0", "#E5E7EB"];
export const CELL_COLORS = ["#153B59", "#6D91AC", "#D4DDE5", "#F5F6F4", "#F3E2BD", "#FEF9C3", "#DCFCE7", "#FEE2E2"];

/** HTML ready for html-to-docx: task lists become ☐/☑ lines, page breaks get the converter's markup, resized images keep their width. */
export function htmlForDocx(html: string) {
  const d = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  d.querySelectorAll('ul[data-type="taskList"]').forEach((ul) => {
    const frag = d.createDocumentFragment();
    ul.querySelectorAll(":scope > li").forEach((li) => {
      const done = li.getAttribute("data-checked") === "true";
      const body = li.querySelector(":scope > div");
      const p = d.createElement("p");
      p.innerHTML = `${done ? "☑" : "☐"} ${body?.querySelector("p")?.innerHTML ?? body?.textContent ?? ""}`;
      frag.appendChild(p);
    });
    ul.replaceWith(frag);
  });
  d.querySelectorAll("div[data-page-break]").forEach((el) => { el.outerHTML = '<div class="page-break" style="page-break-after: always;"></div>'; });
  d.querySelectorAll("img").forEach((img) => {
    const w = Number(img.getAttribute("width")) || 0;
    if (w > 600) { const h = Number(img.getAttribute("height")) || 0; img.setAttribute("width", "600"); if (h) img.setAttribute("height", String(Math.round((h * 600) / w))); }
  });
  return d.body.innerHTML;
}

/**
 * Share Space text can hold pictures, stored as ![caption](url), and linked
 * words, stored as [word](target). Styled words are stored between tags, as in
 * {b}word{/b}, always within one line. Tables are stored as Markdown tables:
 * lines of | cell | cell |, with |---|---| under the first one. Only files this app stored, and its
 * example pictures, count as pictures. Anything else stays plain text.
 */
const IMAGE =
  /!\[([^\]\n]*)\]\(((?:\/api\/uploads\/|\/images\/threads\/|\/api\/group-files\/|https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/uploads\/)[^\s()"<>]+)\)/g;

/** A target is a section (#id), a page in this app, or a web address. */
const TARGET = String.raw`#[\w-]{1,48}|\/(?:sharespace|threads)\/\d{1,9}|https?:\/\/[^\s()<>"]+`;
const LINK = new RegExp(String.raw`(!?)\[([^[\]|\n]{1,200})\]\((${TARGET})\)`, "g");
const ONLY_TARGET = new RegExp(`^(?:${TARGET})$`);

export function isShareImageUrl(url: unknown): url is string {
  return typeof url === "string" && `![](${url})`.replace(IMAGE, "") === "" && !url.includes("..");
}

/** Turns what someone typed or pasted into a link target, or null when it cannot be one. */
export function shareLinkTarget(raw: string, origin = ""): string | null {
  let target = raw.trim();
  if (/^[\w-]+(\.[\w-]+)+([/?#]|$)/.test(target)) target = `https://${target}`;
  target = target.replace(/\(/g, "%28").replace(/\)/g, "%29");
  if (origin && target.startsWith(`${origin}/`)) {
    const page = target.slice(origin.length).match(/^\/(?:sharespace|threads)\/\d{1,9}(?=$|[/?#])/);
    if (page) return page[0];
  }
  if (!ONLY_TARGET.test(target)) return null;
  if (target.startsWith("http")) {
    try {
      new URL(target);
    } catch {
      return null;
    }
  }
  return target;
}

export const SHARE_SIZES = ["small", "large", "huge"] as const;
export type ShareSize = (typeof SHARE_SIZES)[number];

export interface ShareTextPiece {
  text: string;
  target?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  size?: ShareSize;
}

const TAGS = ["b", "i", "u", ...SHARE_SIZES];
const TAG = new RegExp(String.raw`\{(\/?)(${TAGS.join("|")})\}`, "g");

/** Splits text without links into styled pieces. "open" holds the tags that are open so far. */
function styledPieces(text: string, rest: string, open: Set<string>, target?: string) {
  const pieces: ShareTextPiece[] = [];
  const add = (words: string) => {
    if (!words) return;
    const size = SHARE_SIZES.findLast((s) => open.has(s));
    pieces.push({
      text: words,
      ...(target && { target }),
      ...(open.has("b") && { bold: true }),
      ...(open.has("i") && { italic: true }),
      ...(open.has("u") && { underline: true }),
      ...(size && { size }),
    });
  };
  let at = 0;
  for (const m of text.matchAll(TAG)) {
    const [all, closing, tag] = m;
    const end = m.index + all.length;
    // A tag without its partner on the same line is just something someone typed.
    const counts = closing
      ? open.has(tag)
      : !open.has(tag) && (text.slice(end) + rest).includes(`{/${tag}}`);
    if (!counts) continue;
    add(text.slice(at, m.index));
    if (closing) open.delete(tag);
    else open.add(tag);
    at = end;
  }
  add(text.slice(at));
  return pieces;
}

/** Splits one line without pictures into plain, styled and linked words. */
export function parseShareLine(line: string): ShareTextPiece[] {
  const pieces: ShareTextPiece[] = [];
  const open = new Set<string>();
  let at = 0;
  for (const m of line.matchAll(LINK)) {
    // "![...]" is a picture from somewhere else, which stays as typed.
    if (m[1]) continue;
    const end = m.index + m[0].length;
    pieces.push(...styledPieces(line.slice(at, m.index), line.slice(m.index), open));
    pieces.push(...styledPieces(m[2], line.slice(end), open, m[3]));
    at = end;
  }
  pieces.push(...styledPieces(line.slice(at), "", open));
  return pieces;
}

/** The saved form of a styled or linked piece. */
export function formatSharePiece({ text, target, ...style }: ShareTextPiece): string {
  // These characters would break the saved form of a linked word.
  const word = text.replace(/[[\]|]/g, "");
  const saved = target && word.trim() && word.length <= 200 ? `[${word}](${target})` : text;
  const tags = [
    style.size,
    style.bold && "b",
    style.italic && "i",
    style.underline && "u",
  ].filter(Boolean);
  return tags.reduceRight<string>((inner, tag) => `{${tag}}${inner}{/${tag}}`, saved);
}

export type ShareTextPart =
  | { type: "text"; text: string }
  | { type: "image"; url: string; caption: string }
  /** The first row is the header. Every row has the same number of cells. */
  | { type: "table"; rows: string[][] };

const TABLE_RULE = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;

const tableCells = (line: string) =>
  line
    .trim()
    .replace(/^\|/, "")
    .replace(/(?<!\\)\|$/, "")
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim().replace(/\\\|/g, "|"));

/** Reads the table that starts at a line, or returns null. "end" is the line after it. */
export function readTable(
  lines: string[],
  start: number,
  /** Markdown files may leave out the | at the start of a line. */
  loose = false,
): { rows: string[][]; end: number } | null {
  const isRow = (line: string | undefined) =>
    line !== undefined && (loose ? line.includes("|") : line.startsWith("|"));
  const rule = lines[start + 1];
  if (!isRow(lines[start]) || !isRow(rule) || !TABLE_RULE.test(rule)) return null;
  const header = tableCells(lines[start]);
  if (tableCells(rule).length !== header.length) return null;
  const rows = [header];
  let end = start + 2;
  for (; isRow(lines[end]); end++) {
    const cells = tableCells(lines[end]);
    rows.push(header.map((_, i) => cells[i] ?? ""));
  }
  return { rows, end };
}

export function formatTable(rows: string[][]): string {
  const row = (cells: string[]) =>
    `| ${cells.map((c) => c.replace(/\s*\n\s*/g, " ").replace(/\|/g, "\\|")).join(" | ")} |`;
  const [header, ...body] = rows;
  return [row(header), `|${header.map(() => "---|").join("")}`, ...body.map(row)].join("\n");
}

/** Takes the tables out of text without pictures. */
function splitTables(text: string): ShareTextPart[] {
  if (!text.includes("|")) return [{ type: "text", text }];
  const parts: ShareTextPart[] = [];
  const lines = text.split(/\r?\n/);
  let from = 0;
  const addText = (to: number) => {
    let words = lines.slice(from, to).join("\n");
    // As with pictures, the page already leaves space around a table.
    if (from > 0) words = words.replace(/^\n+/, "");
    if (to < lines.length) words = words.replace(/\n+$/, "");
    if (words.trim()) parts.push({ type: "text", text: words });
  };
  for (let i = 0; i < lines.length; ) {
    const table = readTable(lines, i);
    if (!table) {
      i++;
      continue;
    }
    addText(i);
    parts.push({ type: "table", rows: table.rows });
    i = from = table.end;
  }
  addText(lines.length);
  return parts;
}

export function parseShareText(value: string): ShareTextPart[] {
  const parts: ShareTextPart[] = [];
  let at = 0;
  for (const m of value.matchAll(IMAGE)) {
    // The line breaks around a picture would only add empty space.
    const text = value.slice(at, m.index).replace(/^[\r\n]+|[\r\n]+$/g, "");
    if (text.trim()) parts.push(...splitTables(text));
    parts.push({ type: "image", caption: m[1], url: m[2] });
    at = m.index + m[0].length;
  }
  const rest = at === 0 ? value : value.slice(at).replace(/^[\r\n]+/, "");
  if (rest.trim()) parts.push(...splitTables(rest));
  return parts;
}

export function shareTextImages(value: string): string[] {
  return Array.from(value.matchAll(IMAGE), (m) => m[2]);
}

/** The words only, for cards and previews. */
export function plainShareText(value: string): string {
  return parseShareText(value)
    .map((part) => {
      if (part.type === "text") return part.text;
      return part.type === "table" ? part.rows.map((row) => row.join("  ")).join("\n") : "";
    })
    .join("\n\n")
    .split(/\r?\n/)
    .map((line) => parseShareLine(line).map((piece) => piece.text).join(""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

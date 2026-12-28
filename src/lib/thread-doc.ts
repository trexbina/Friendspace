/**
 * The rich text of a thread: the document tree that the Tiptap editor produces.
 * It comes from the browser, so sanitizeThreadDoc keeps only what is listed here.
 */
export interface ThreadMark {
  type: string;
  attrs?: Record<string, string>;
}

export interface ThreadNode {
  type: string;
  attrs?: Record<string, string | number>;
  content?: ThreadNode[];
  marks?: ThreadMark[];
  text?: string;
}

export const EMPTY_THREAD_DOC: ThreadNode = { type: "doc", content: [{ type: "paragraph" }] };

export const THREAD_IMAGE_SIZES = ["small", "medium", "full"] as const;
export const THREAD_MAX_TEXT = 60_000;
export const THREAD_MAX_JSON = 600_000;

const MAX_DEPTH = 14;
const BLOCKS = new Set(["bulletList", "listItem", "blockquote", "codeBlock"]);
const PLAIN_MARKS = new Set(["bold", "italic", "underline", "strike", "code"]);
const ALIGNMENTS = new Set(["left", "center", "right", "justify"]);

const IMAGE_URL =
  /^(?:\/api\/uploads\/threads\/|\/api\/group-files\/|\/images\/threads\/|https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/uploads\/\d+\/threads\/)[^\s"'<>()\\]+$/;

/** Pictures of the example threads, which are part of the app. */
export const isExampleImage = (url: string) => /^\/images\/threads\/[\w-]+\.jpg$/.test(url);

/** True for a picture that was uploaded for a thread, or belongs to an example. */
export function isThreadImageUrl(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= 500 &&
    !value.includes("..") &&
    IMAGE_URL.test(value)
  );
}

export function safeLink(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2000) return null;
  const href = value.trim();
  if (!/^(https?:\/\/|mailto:)[^\s"<>]+$/i.test(href)) return null;
  try {
    new URL(href);
    return href;
  } catch {
    return null;
  }
}

const COLOR = /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%/]{1,40}\))$/i;
const FONT = /^[\w\s,"'-]{1,120}$/;

function fontSize(value: unknown): string | null {
  const m = typeof value === "string" ? /^(\d{1,3}(?:\.\d{1,3})?)(px|pt)$/.exec(value.trim()) : null;
  if (!m) return null;
  const px = Number(m[1]) * (m[2] === "pt" ? 4 / 3 : 1);
  return `${Math.round(Math.min(96, Math.max(8, px)))}px`;
}

function cleanMarks(raw: unknown): ThreadMark[] {
  if (!Array.isArray(raw)) return [];
  const marks: ThreadMark[] = [];
  for (const mark of raw.slice(0, 10)) {
    const type = mark?.type;
    if (marks.some((m) => m.type === type)) continue;
    if (PLAIN_MARKS.has(type)) marks.push({ type });
    if (type === "link") {
      const href = safeLink(mark.attrs?.href);
      if (href) marks.push({ type, attrs: { href } });
    }
    if (type === "textStyle") {
      const { color, backgroundColor, fontFamily, fontSize: size } = mark.attrs ?? {};
      const attrs: Record<string, string> = {};
      if (typeof color === "string" && COLOR.test(color)) attrs.color = color;
      if (typeof backgroundColor === "string" && COLOR.test(backgroundColor)) {
        attrs.backgroundColor = backgroundColor;
      }
      if (typeof fontFamily === "string" && FONT.test(fontFamily)) attrs.fontFamily = fontFamily;
      const px = fontSize(size);
      if (px) attrs.fontSize = px;
      if (Object.keys(attrs).length > 0) marks.push({ type, attrs });
    }
  }
  return marks;
}

function cleanNode(
  raw: unknown,
  isImage: (url: string) => boolean,
  depth: number
): ThreadNode | null {
  if (!raw || typeof raw !== "object" || depth > MAX_DEPTH) return null;
  const node = raw as ThreadNode;
  const type = node.type;

  if (type === "text") {
    if (typeof node.text !== "string" || !node.text) return null;
    const marks = cleanMarks(node.marks);
    return { type, text: node.text, ...(marks.length > 0 && { marks }) };
  }
  if (type === "hardBreak" || type === "horizontalRule") return { type };
  if (type === "image") {
    const src = node.attrs?.src;
    if (!isThreadImageUrl(src) || !isImage(src)) return null;
    const size = THREAD_IMAGE_SIZES.find((s) => s === node.attrs?.size) ?? "full";
    const alt = typeof node.attrs?.alt === "string" ? node.attrs.alt.slice(0, 300) : "";
    return { type, attrs: { src, size, alt } };
  }

  const attrs: Record<string, string | number> = {};
  if (type === "paragraph" || type === "heading") {
    const align = node.attrs?.textAlign;
    if (typeof align === "string" && ALIGNMENTS.has(align)) attrs.textAlign = align;
    if (type === "heading") attrs.level = node.attrs?.level === 3 ? 3 : 2;
  } else if (type === "orderedList") {
    const start = Number(node.attrs?.start);
    if (Number.isInteger(start) && start > 0 && start < 100000) attrs.start = start;
  } else if (!BLOCKS.has(type)) {
    return null;
  }
  const content = (Array.isArray(node.content) ? node.content : [])
    .map((child) => cleanNode(child, isImage, depth + 1))
    .filter((child): child is ThreadNode => child !== null);
  return {
    type,
    ...(Object.keys(attrs).length > 0 && { attrs }),
    ...(content.length > 0 && { content }),
  };
}

export function sanitizeThreadDoc(
  raw: unknown,
  isImage: (url: string) => boolean = () => true
): ThreadNode {
  const doc = raw as ThreadNode | null;
  if (doc?.type !== "doc" || !Array.isArray(doc.content)) return EMPTY_THREAD_DOC;
  const content = doc.content
    .map((child) => cleanNode(child, isImage, 1))
    .filter((child): child is ThreadNode => child !== null && child.type !== "text");
  // Empty lines at the end only add space.
  while (content.at(-1)?.type === "paragraph" && !content.at(-1)?.content) content.pop();
  return content.length > 0 ? { type: "doc", content } : EMPTY_THREAD_DOC;
}

/** The words only, with a line break after each block. */
export function threadDocText(node: ThreadNode): string {
  if (node.type === "text") return node.text ?? "";
  if (node.type === "hardBreak") return "\n";
  const inner = (node.content ?? []).map(threadDocText).join("");
  return ["paragraph", "heading", "codeBlock"].includes(node.type) ? `${inner}\n` : inner;
}

export function threadDocImages(node: ThreadNode): string[] {
  if (node.type === "image") return [String(node.attrs?.src)];
  return (node.content ?? []).flatMap(threadDocImages);
}

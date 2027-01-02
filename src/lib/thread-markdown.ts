import { type ThreadMark, type ThreadNode, sanitizeThreadDoc, threadDocImages } from "./thread-doc";

/**
 * AI apps read and write threads as Markdown. Colors, fonts and sizes have no
 * Markdown form, so applyThreadMarkdown keeps every block the AI left alone.
 */

const MAX_DEPTH = 6;
const PART = String.raw`((?:\\.|[^\\]){1,2000}?)`;
const INLINE = new RegExp(
  [
    String.raw`\\([\\\x60*_~[\]<>#+\-.!()•])`,
    String.raw`\x60([^\x60\n]+)\x60`,
    String.raw`\*\*\*(?!\*)${PART}\*\*\*(?!\*)`,
    String.raw`\*\*${PART}\*\*(?!\*)`,
    String.raw`~~${PART}~~`,
    String.raw`<u>${PART}<\/u>`,
    String.raw`\[${PART}\]\(([^)\s]+)\)`,
    String.raw`\*(?![\s*])${PART}(?<![\s*])\*(?!\*)`,
    String.raw`(?<!\w)_(?!\s)${PART}(?<!\s)_(?!\w)`,
  ].join("|"),
  "gs"
);

/** Joins neighbors that look the same, ignoring marks Markdown can't show. */
function joinText(nodes: ThreadNode[]): ThreadNode[] {
  const look = (n: ThreadNode) =>
    JSON.stringify((n.marks ?? []).filter((m) => m.type !== "textStyle").map((m) => [m.type, m.attrs?.href]).sort());
  const joined: ThreadNode[] = [];
  for (const node of nodes) {
    const last = joined.at(-1);
    if (node.type === "text" && last?.type === "text" && look(node) === look(last)) {
      joined[joined.length - 1] = { ...last, text: `${last.text ?? ""}${node.text ?? ""}` };
    } else joined.push(node);
  }
  return joined;
}

export function parseInline(text: string, marks: ThreadMark[] = [], depth = 0): ThreadNode[] {
  const nodes: ThreadNode[] = [];
  const add = (words: string, extra = marks) => {
    words.split("\n").forEach((line, i) => {
      if (i > 0) nodes.push({ type: "hardBreak" });
      if (line) nodes.push({ type: "text", text: line, ...(extra.length > 0 && { marks: extra }) });
    });
  };
  if (depth > MAX_DEPTH) {
    add(text);
    return nodes;
  }
  const inside = (words: string, ...added: ThreadMark[]) =>
    nodes.push(...parseInline(words, [...marks, ...added], depth + 1));
  let at = 0;
  for (const m of text.matchAll(INLINE)) {
    add(text.slice(at, m.index));
    at = m.index + m[0].length;
    const [, escaped, code, both, bold, strike, underline, label, href, italic, italic2] = m;
    if (escaped) add(escaped);
    else if (code) add(code, [{ type: "code" }]);
    else if (both) inside(both, { type: "bold" }, { type: "italic" });
    else if (bold) inside(bold, { type: "bold" });
    else if (strike) inside(strike, { type: "strike" });
    else if (underline) inside(underline, { type: "underline" });
    else if (label) inside(label, { type: "link", attrs: { href } });
    else inside(italic ?? italic2, { type: "italic" });
  }
  add(text.slice(at));
  return joinText(nodes);
}

const FENCE = /^\s*```/;
const HEADING = /^(#{1,6})\s+(.+?)\s*#*$/;
const RULE = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
const PICTURE = /^\s*!\[([^\]]*)\]\(([^)\s]+)\)\s*$/;
const QUOTE = /^\s*>\s?/;
const ITEM = /^(\s*)([-*+•]|\d{1,5}[.)])\s+(.*)$/;
const startsBlock = (line: string) =>
  !line.trim() || [FENCE, HEADING, RULE, PICTURE, QUOTE, ITEM].some((r) => r.test(line));

const paragraph = (text: string): ThreadNode => {
  const content = parseInline(text);
  return { type: "paragraph", ...(content.length > 0 && { content }) };
};

function parseBlocks(lines: string[], depth = 0): ThreadNode[] {
  if (depth > MAX_DEPTH) return [paragraph(lines.join("\n").trim())];
  const blocks: ThreadNode[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
    } else if (FENCE.test(line)) {
      const start = ++i;
      while (i < lines.length && !FENCE.test(lines[i])) i++;
      const text = lines.slice(start, i++).join("\n");
      blocks.push({ type: "codeBlock", ...(text && { content: [{ type: "text", text }] }) });
    } else if (HEADING.test(line)) {
      const [, marks, text] = line.match(HEADING)!;
      blocks.push({
        type: "heading",
        attrs: { level: marks.length > 2 ? 3 : 2 },
        content: parseInline(text),
      });
      i++;
    } else if (RULE.test(line)) {
      blocks.push({ type: "horizontalRule" });
      i++;
    } else if (PICTURE.test(line)) {
      const [, alt, src] = line.match(PICTURE)!;
      blocks.push({ type: "image", attrs: { src, alt } });
      i++;
    } else if (QUOTE.test(line)) {
      const start = i;
      while (i < lines.length && QUOTE.test(lines[i])) i++;
      const inner = lines.slice(start, i).map((l) => l.replace(QUOTE, ""));
      const content = parseBlocks(inner, depth + 1);
      blocks.push({ type: "blockquote", content: content.length ? content : [paragraph("")] });
    } else if (ITEM.test(line)) {
      const isOrdered = (l: string) => /\d/.test(l.match(ITEM)?.[2] ?? "");
      const ordered = isOrdered(line);
      const base = line.match(ITEM)![1].length;
      const items: string[][] = [];
      for (; i < lines.length; i++) {
        const l = lines[i];
        const indent = l.length - l.trimStart().length;
        if (!l.trim()) {
          // An empty line ends the list, unless the list goes on after it.
          const next = lines[i + 1] ?? "";
          const nextIndent = next.length - next.trimStart().length;
          const goesOn =
            next.trim() && (nextIndent > base || (ITEM.test(next) && isOrdered(next) === ordered));
          if (!goesOn) break;
          items.at(-1)!.push("");
        } else if (indent > base && items.length > 0) {
          items.at(-1)!.push(l.slice(Math.min(indent, base + (ordered ? 3 : 2))));
        } else if (ITEM.test(l) && isOrdered(l) === ordered) {
          items.push([l.match(ITEM)![3]]);
        } else break;
      }
      blocks.push({
        type: ordered ? "orderedList" : "bulletList",
        ...(ordered && { attrs: { start: parseInt(line.match(ITEM)![2], 10) || 1 } }),
        content: items.map((item) => {
          const rest = parseBlocks(item.slice(1), depth + 1);
          return { type: "listItem", content: [paragraph(item[0]), ...rest] };
        }),
      });
    } else {
      const start = i++;
      while (i < lines.length && !startsBlock(lines[i])) i++;
      const text = lines.slice(start, i).map((l) => l.trim()).join("\n");
      blocks.push(paragraph(text));
    }
  }
  return blocks;
}

export function markdownToThreadDoc(markdown: string): ThreadNode {
  return { type: "doc", content: parseBlocks(markdown.replace(/\r\n?/g, "\n").split("\n")) };
}

const WRAP: Record<string, [string, string]> = {
  bold: ["**", "**"],
  italic: ["*", "*"],
  strike: ["~~", "~~"],
  underline: ["<u>", "</u>"],
};

function inlineToMarkdown(nodes: ThreadNode[] = []): string {
  const text = joinText(nodes)
    .map((node) => {
      if (node.type === "hardBreak") return "\n";
      const raw = node.text ?? "";
      const marks = node.marks ?? [];
      if (marks.some((m) => m.type === "code") && !raw.includes("`")) return `\`${raw}\``;
      const [, before, words, after] = raw.match(/^(\s*)([\s\S]*?)(\s*)$/)!;
      if (!words) return raw;
      let out = words.replace(/[\\`*_~[\]<]/g, "\\$&");
      for (const type of ["italic", "bold", "strike", "underline"]) {
        if (marks.some((m) => m.type === type)) out = WRAP[type][0] + out + WRAP[type][1];
      }
      const href = marks.find((m) => m.type === "link")?.attrs?.href;
      if (href) out = `[${out}](${href.replace(/\(/g, "%28").replace(/\)/g, "%29")})`;
      return before + out + after;
    })
    .join("");
  // Words that would look like a heading, a quote or a list at the start of a line.
  return text
    .replace(/^(#{1,6}\s|>|[-+•]\s)/gm, "\\$1")
    .replace(/^(\d{1,5})([.)]\s)/gm, "$1\\$2");
}

function blockToMarkdown(node: ThreadNode): string {
  const blocks = (gap: string) => (node.content ?? []).map(blockToMarkdown).join(gap);
  switch (node.type) {
    case "heading":
      return `${node.attrs?.level === 3 ? "###" : "##"} ${inlineToMarkdown(node.content).replace(/\n/g, " ")}`;
    case "codeBlock":
      return `\`\`\`\n${(node.content ?? []).map((n) => n.text ?? "").join("")}\n\`\`\``;
    case "horizontalRule":
      return "---";
    case "image":
      return `![${String(node.attrs?.alt ?? "").replace(/[[\]\n]/g, "")}](${node.attrs?.src})`;
    case "blockquote":
      return blocks("\n\n").replace(/^/gm, "> ");
    case "bulletList":
    case "orderedList": {
      const first = Number(node.attrs?.start ?? 1);
      return (node.content ?? [])
        .map((item, i) => {
          const mark = node.type === "orderedList" ? `${first + i}. ` : "- ";
          const text = (item.content ?? []).map(blockToMarkdown).join("\n\n");
          return mark + text.replace(/\n(?=.)/g, `\n${" ".repeat(mark.length)}`);
        })
        .join("\n");
    }
    default:
      return inlineToMarkdown(node.content);
  }
}

export function threadDocToMarkdown(doc: ThreadNode): string {
  return (doc.content ?? []).map(blockToMarkdown).filter((b) => b.trim()).join("\n\n");
}

/**
 * Turns the AI's text into a document. Blocks that did not change keep their
 * colors, fonts and picture sizes, and only pictures of this thread are allowed.
 */
export function applyThreadMarkdown(current: ThreadNode, markdown: string): ThreadNode {
  // Reading each block back gives the same key as the AI's unchanged copy of it.
  const kept = new Map(
    (current.content ?? []).map((node) => [
      threadDocToMarkdown(markdownToThreadDoc(blockToMarkdown(node))),
      node,
    ])
  );
  const pictures = new Set(threadDocImages(current));
  const doc = markdownToThreadDoc(markdown);
  return sanitizeThreadDoc(
    { type: "doc", content: doc.content?.map((node) => kept.get(blockToMarkdown(node)) ?? node) },
    (url) => pictures.has(url)
  );
}

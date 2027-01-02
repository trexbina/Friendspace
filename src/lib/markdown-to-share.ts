import {
  formatSharePiece,
  formatTable,
  isShareImageUrl,
  readTable,
  shareLinkTarget,
  type ShareSize,
} from "./share-text";
import type { ThreadNode } from "./thread-doc";
import { markdownToThreadDoc, parseInline } from "./thread-markdown";

/** Turns Markdown, such as a .md file, into the text a Share Space saves (see share-text.ts). */

const FENCE = /^\s*```/;
const HEADING = /^(#{1,6})\s+(.+?)\s*#*$/;
const PICTURE = /!\[([^\]\n]*)\]\(([^)\s]+)\)/g;

/** Text with its bold, italic, underlined and linked words. Code is shown as plain words. */
function inline(nodes: ThreadNode[] = [], style: { bold?: boolean; size?: ShareSize } = {}): string {
  return nodes
    .map((node) => {
      if (node.type === "hardBreak") return "\n";
      const has = (type: string) => node.marks?.some((m) => m.type === type) ?? false;
      const href = node.marks?.find((m) => m.type === "link")?.attrs?.href;
      // "#part" points inside the file, and there is nothing like it on the page.
      const target = typeof href === "string" && !href.startsWith("#") && shareLinkTarget(href);
      return formatSharePiece({
        text: node.text ?? "",
        target: target || undefined,
        bold: style.bold || has("bold"),
        italic: has("italic"),
        underline: has("underline"),
        size: style.size,
      });
    })
    .join("");
}

const indent = (text: string, by: string) => text.replace(/^(?=.)/gm, by);

function block(node: ThreadNode): string {
  const content = node.content ?? [];
  switch (node.type) {
    case "horizontalRule":
      return "";
    case "codeBlock":
      return content.map((n) => n.text ?? "").join("");
    case "image":
      return `![${node.attrs?.alt ?? ""}](${node.attrs?.src})`;
    case "blockquote":
      return indent(blocks(content), "    ");
    case "bulletList":
    case "orderedList":
      return content
        .map((item, i) => {
          const mark = node.type === "bulletList" ? "• " : `${Number(node.attrs?.start ?? 1) + i}. `;
          const [first, ...rest] = (item.content ?? []).map(block);
          return [mark + (first ?? ""), ...rest.map((r) => indent(r, "    "))].join("\n");
        })
        .join("\n");
    default:
      return inline(content);
  }
}

const blocks = (nodes: ThreadNode[]) => nodes.map(block).filter((b) => b.trim()).join("\n\n");

export function markdownToShareText(markdown: string): string {
  const lines = markdown
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    // Settings that some apps put at the top of a file.
    .replace(/^---\n(?:[\w-]+:.*\n|[ \t-].*\n)+---\n/, "")
    .split("\n");
  const parts: string[] = [];
  let waiting: string[] = [];
  const flush = () => {
    parts.push(blocks(markdownToThreadDoc(waiting.join("\n")).content ?? []));
    waiting = [];
  };
  let inCode = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (FENCE.test(line)) inCode = !inCode;
    else if (!inCode) {
      const heading = line.match(HEADING);
      if (heading) {
        flush();
        const level = heading[1].length;
        const size = level === 1 ? "huge" : level <= 3 ? "large" : undefined;
        parts.push(inline(parseInline(heading[2]), { bold: true, size }));
        continue;
      }
      const table = readTable(lines, i, true);
      if (table) {
        flush();
        parts.push(
          formatTable(
            table.rows.map((row) =>
              row.map((cell) =>
                inline(parseInline(cell.replace(/<br\s*\/?>/gi, " ").replace(PICTURE, "[$1]($2)"))),
              ),
            ),
          ),
        );
        i = table.end - 1;
        continue;
      }
      // Pictures from other places can't be shown, so they become links.
      waiting.push(
        line.replace(PICTURE, (all, alt: string, url: string) =>
          all === line.trim() && isShareImageUrl(url) ? all : `[${alt || "Picture"}](${url})`,
        ),
      );
      continue;
    }
    waiting.push(line);
  }
  flush();
  return parts.filter((p) => p.trim()).join("\n\n");
}

/** Whether pasted text has Markdown signs that would look wrong on the page. */
export function looksLikeMarkdown(text: string): boolean {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  return (
    /^#{1,6} \S/m.test(text) ||
    /\*\*[^\s*][^*\n]*\*\*/.test(text) ||
    lines.some((_, i) => readTable(lines, i, true) !== null)
  );
}

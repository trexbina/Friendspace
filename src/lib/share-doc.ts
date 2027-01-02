import {
  type ShareSize,
  formatSharePiece,
  formatTable,
  parseShareLine,
  parseShareText,
} from "./share-text";

/**
 * Share Space text is saved as plain text (see share-text.ts). While someone
 * edits it, every line is a paragraph, and every picture or table is a block of its own.
 */
export interface ShareDocNode {
  type: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
  content?: ShareDocNode[];
}

const line = (saved: string): ShareDocNode => ({
  type: "paragraph",
  content: parseShareLine(saved).map(({ text, target, bold, italic, underline, size }) => ({
    type: "text",
    text,
    marks: [
      ...(target ? [{ type: "shareLink", attrs: { target } }] : []),
      ...(size ? [{ type: "shareSize", attrs: { size } }] : []),
      ...(bold ? [{ type: "bold" }] : []),
      ...(italic ? [{ type: "italic" }] : []),
      ...(underline ? [{ type: "underline" }] : []),
    ],
  })),
});

export function shareTextToDoc(value: string): ShareDocNode {
  const content = parseShareText(value.replace(/\r\n?/g, "\n")).flatMap((part): ShareDocNode[] => {
    if (part.type === "image")
      return [{ type: "shareImage", attrs: { src: part.url, caption: part.caption } }];
    if (part.type === "text") return part.text.split("\n").map(line);
    return [
      {
        type: "table",
        content: part.rows.map((cells, i) => ({
          type: "tableRow",
          content: cells.map((cell) => ({
            type: i === 0 ? "tableHeader" : "tableCell",
            content: [line(cell)],
          })),
        })),
      },
    ];
  });
  return { type: "doc", content: content.length > 0 ? content : [{ type: "paragraph" }] };
}

const savedLine = (block: ShareDocNode): string =>
  (block.content ?? [])
    .map(({ text = "", marks = [] }) => {
      const mark = (type: string) => marks.find((m) => m.type === type);
      return formatSharePiece({
        text,
        target: mark("shareLink")?.attrs?.target as string | undefined,
        size: mark("shareSize")?.attrs?.size as ShareSize | undefined,
        bold: Boolean(mark("bold")),
        italic: Boolean(mark("italic")),
        underline: Boolean(mark("underline")),
      });
    })
    .join("");

export function docToShareText(doc: ShareDocNode): string {
  return (doc.content ?? [])
    .map((block) => {
      if (block.type === "shareImage")
        return `![${block.attrs?.caption ?? ""}](${block.attrs?.src})`;
      if (block.type === "table") {
        const rows = (block.content ?? []).map((row) =>
          (row.content ?? []).map((cell) => (cell.content ?? []).map(savedLine).join(" ")),
        );
        // The empty line keeps the next line out of the table.
        return `${formatTable(rows)}\n`;
      }
      return savedLine(block);
    })
    .join("\n");
}

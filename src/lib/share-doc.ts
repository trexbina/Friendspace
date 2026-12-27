import { parseShareLinks, parseShareText } from "./share-text";

/**
 * Share Space text is saved as plain text (see share-text.ts). While someone
 * edits it, every line is a paragraph, and every picture is a block of its own.
 */
export interface ShareDocNode {
  type: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
  content?: ShareDocNode[];
}

const line = (text: string): ShareDocNode => ({
  type: "paragraph",
  content: parseShareLinks(text).map((piece) =>
    typeof piece === "string"
      ? { type: "text", text: piece }
      : {
          type: "text",
          text: piece.word,
          marks: [{ type: "shareLink", attrs: { target: piece.target } }],
        },
  ),
});

export function shareTextToDoc(value: string): ShareDocNode {
  const content = parseShareText(value.replace(/\r\n?/g, "\n")).flatMap((part) =>
    part.type === "image"
      ? [{ type: "shareImage", attrs: { src: part.url, caption: part.caption } }]
      : part.text.split("\n").map(line),
  );
  return { type: "doc", content: content.length > 0 ? content : [{ type: "paragraph" }] };
}

export function docToShareText(doc: ShareDocNode): string {
  return (doc.content ?? [])
    .map((block) => {
      if (block.type === "shareImage")
        return `![${block.attrs?.caption ?? ""}](${block.attrs?.src})`;
      return (block.content ?? [])
        .map(({ text = "", marks }) => {
          const target = marks?.find((m) => m.type === "shareLink")?.attrs?.target;
          // These characters would break the saved form of a linked word.
          const word = text.replace(/[[\]|]/g, "");
          return target && word.trim() && word.length <= 200 ? `[${word}](${target})` : text;
        })
        .join("");
    })
    .join("\n");
}

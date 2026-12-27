import React from "react";
import type { ThreadMark, ThreadNode } from "@/lib/thread-doc";

function applyMark(mark: ThreadMark, child: React.ReactNode, key: string): React.ReactNode {
  switch (mark.type) {
    case "bold":
      return <strong key={key}>{child}</strong>;
    case "italic":
      return <em key={key}>{child}</em>;
    case "underline":
      return <u key={key}>{child}</u>;
    case "strike":
      return <s key={key}>{child}</s>;
    case "code":
      return <code key={key}>{child}</code>;
    case "link":
      return (
        <a key={key} href={mark.attrs?.href} target="_blank" rel="noopener noreferrer nofollow ugc">
          {child}
        </a>
      );
    case "textStyle":
      return (
        <span key={key} style={mark.attrs}>
          {child}
        </span>
      );
    default:
      return child;
  }
}

function renderNode(node: ThreadNode, key: string): React.ReactNode {
  const children = node.content?.map((child, i) => renderNode(child, `${key}.${i}`));
  const style = node.attrs?.textAlign
    ? { textAlign: node.attrs.textAlign as React.CSSProperties["textAlign"] }
    : undefined;

  switch (node.type) {
    case "text":
      // The first mark is the outermost one, as in the editor.
      return (node.marks ?? []).reduceRight<React.ReactNode>(
        (child, mark) => applyMark(mark, child, key),
        node.text
      );
    case "paragraph":
      // An empty line in the editor stays an empty line.
      return (
        <p key={key} style={style}>
          {children ?? <br />}
        </p>
      );
    case "heading":
      return React.createElement(node.attrs?.level === 3 ? "h3" : "h2", { key, style }, children);
    case "bulletList":
      return <ul key={key}>{children}</ul>;
    case "orderedList":
      return (
        <ol key={key} start={Number(node.attrs?.start ?? 1)}>
          {children}
        </ol>
      );
    case "listItem":
      return <li key={key}>{children}</li>;
    case "blockquote":
      return <blockquote key={key}>{children}</blockquote>;
    case "codeBlock":
      return (
        <pre key={key}>
          <code>{children}</code>
        </pre>
      );
    case "horizontalRule":
      return <hr key={key} />;
    case "hardBreak":
      return <br key={key} />;
    case "image":
      return (
        <img
          key={key}
          src={String(node.attrs?.src)}
          alt={String(node.attrs?.alt ?? "")}
          data-size={node.attrs?.size}
          loading="lazy"
        />
      );
    default:
      return null;
  }
}

/** Shows a thread's text. Give it a document that went through sanitizeThreadDoc. */
export function RichText({ doc, className = "" }: { doc: ThreadNode; className?: string }) {
  return (
    <div className={`fs-rich ${className}`}>
      {doc.content?.map((node, i) => {
        const key = String(i);
        return <React.Fragment key={key}>{renderNode(node, key)}</React.Fragment>;
      })}
    </div>
  );
}

"use client";

import React from "react";
import Link from "next/link";
import { type ShareTextPiece, parseShareLine, parseShareText } from "@/lib/share-text";

export interface ShareTextSections {
  sections: ReadonlyArray<{ id: string; title: string }>;
  onSection: (id: string) => void;
}

export const SHARE_LINK_CLASS =
  "font-medium text-[var(--share-link)] underline decoration-1 underline-offset-2 hover:decoration-2";

function styledWord({ text, bold, italic, underline, size }: ShareTextPiece): React.ReactNode {
  let word: React.ReactNode = text;
  if (underline) word = <u>{word}</u>;
  if (italic) word = <em>{word}</em>;
  if (bold) word = <strong>{word}</strong>;
  return size ? <span data-share-size={size}>{word}</span> : word;
}

/** Text without pictures. Linked words open a section, a page or a website. */
export function ShareLinkedText({ text, sections, onSection }: { text: string } & ShareTextSections) {
  const pieces = text
    .split("\n")
    .flatMap((line, i) => [...(i > 0 ? [{ text: "\n" }] : []), ...parseShareLine(line)]);
  return pieces.map((piece: ShareTextPiece, i) => {
    const { target } = piece;
    const word = styledWord(piece);
    if (!target) return <React.Fragment key={i}>{word}</React.Fragment>;
    if (target.startsWith("#")) {
      const id = target.slice(1);
      const section = sections.find((s) => s.id === id);
      // The section was removed, so only the word is left.
      if (!section) return <React.Fragment key={i}>{word}</React.Fragment>;
      return (
        <a
          key={i}
          href={target}
          title={section.title}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey) return;
            e.preventDefault();
            onSection(id);
          }}
          className={SHARE_LINK_CLASS}
        >
          {word}
        </a>
      );
    }
    if (target.startsWith("/")) {
      return (
        <Link key={i} href={target} className={SHARE_LINK_CLASS}>
          {word}
        </Link>
      );
    }
    return (
      <a key={i} href={target} title={target} target="_blank" rel="noopener noreferrer nofollow ugc" className={SHARE_LINK_CLASS}>
        {word}
      </a>
    );
  });
}

/** Shows Share Space text with its pictures, tables and linked words. */
export function ShareText({
  value,
  className = "",
  ...links
}: { value: string; className?: string } & ShareTextSections) {
  return (
    <div className={`space-y-4 ${className}`}>
      {parseShareText(value).map((part, i) =>
        part.type === "text" ? (
          <div key={i} className="whitespace-pre-wrap break-words">
            <ShareLinkedText text={part.text} {...links} />
          </div>
        ) : part.type === "table" ? (
          <div key={i} className="fs-share-table" tabIndex={0} role="region" aria-label="Table">
            <table>
              <thead>
                <tr>
                  {part.rows[0].map((cell, c) => (
                    <th key={c} scope="col">
                      <ShareLinkedText text={cell} {...links} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {part.rows.slice(1).map((row, r) => (
                  <tr key={r}>
                    {row.map((cell, c) => (
                      <td key={c}>
                        <ShareLinkedText text={cell} {...links} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <a key={i} href={part.url} target="_blank" rel="noopener noreferrer" className="block w-fit">
            <img
              src={part.url}
              alt={part.caption}
              loading="lazy"
              className="max-w-full max-h-[560px] rounded-2xl"
            />
          </a>
        )
      )}
    </div>
  );
}

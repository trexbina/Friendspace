"use client";

import React from "react";
import Link from "next/link";
import { parseShareLinks, parseShareText } from "@/lib/share-text";

export interface ShareTextSections {
  sections: ReadonlyArray<{ id: string; title: string }>;
  onSection: (id: string) => void;
}

export const SHARE_LINK_CLASS =
  "font-medium text-[var(--share-link)] underline decoration-1 underline-offset-2 hover:decoration-2";

/** Text without pictures. Linked words open a section, a page or a website. */
export function ShareLinkedText({ text, sections, onSection }: { text: string } & ShareTextSections) {
  return parseShareLinks(text).map((piece, i) => {
    if (typeof piece === "string") return <React.Fragment key={i}>{piece}</React.Fragment>;
    const { word, target } = piece;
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

/** Shows Share Space text with its pictures and linked words. */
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

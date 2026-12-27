"use client";

import React, { useId, useRef, useState } from "react";
import Link from "next/link";
import { ImagePlus, Link2, X } from "lucide-react";
import {
  fromEditableText,
  parseShareLinks,
  parseShareText,
  shareTextImages,
  shareTextLinks,
  toEditableText,
} from "@/lib/share-text";
import { sendForm } from "@/lib/upload-client";
import ShareLinkPicker from "./ShareLinkPicker";

export interface ShareTextSections {
  sections: ReadonlyArray<{ id: string; title: string }>;
  onSection: (id: string) => void;
}

/** Text without pictures. Linked words open a section, a page or a website. */
export function ShareLinkedText({ text, sections, onSection }: { text: string } & ShareTextSections) {
  const className =
    "font-medium text-[var(--share-link)] underline decoration-1 underline-offset-2 hover:decoration-2";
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
          className={className}
        >
          {word}
        </a>
      );
    }
    if (target.startsWith("/")) {
      return (
        <Link key={i} href={target} className={className}>
          {word}
        </Link>
      );
    }
    return (
      <a key={i} href={target} title={target} target="_blank" rel="noopener noreferrer nofollow ugc" className={className}>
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

interface ShareTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  onUploading?: (uploading: boolean) => void;
  label: string;
  placeholder?: string;
  rows?: number;
  autoFocus?: boolean;
  dark?: boolean;
  className?: string;
  /** The sections a word can link to. */
  sections: ReadonlyArray<{ id: string; title: string }>;
}

/** A text box that can hold pictures and linked words, shown as [Image 1] and [word|Link 1]. */
export function ShareTextEditor({
  value,
  onChange,
  onUploading,
  label,
  placeholder,
  rows = 7,
  autoFocus,
  dark = false,
  className = "",
  sections,
}: ShareTextEditorProps) {
  const id = useId();
  // Only grows, so [Image 2] stays the same picture while others are removed.
  const [urls, setUrls] = useState<string[]>(() => shareTextImages(value));
  const [targets, setTargets] = useState<string[]>(() => shareTextLinks(value));
  const [linking, setLinking] = useState<{ start: number; end: number; word: string } | null>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const latest = useRef(value);
  latest.current = value;
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  // An AI draft or its undo can bring in pictures this box has not seen yet.
  const known = [...urls];
  const knownTargets = [...targets];
  const text = toEditableText(value, known, knownTargets);
  const used = shareTextImages(value);
  const usedLinks = [...new Set(shareTextLinks(value))];

  const startLink = () => {
    if (linking) return setLinking(null);
    const area = areaRef.current;
    let start = area?.selectionStart ?? text.length;
    let end = area?.selectionEnd ?? text.length;
    // Double-clicking a word often selects the space after it.
    while (start < end && /\s/.test(text[start])) start++;
    while (end > start && /\s/.test(text[end - 1])) end--;
    const word = text.slice(start, end);
    if (/[[\]|\n]/.test(word)) {
      setError("Select one word or a few words on the same line, without a picture or link.");
      return;
    }
    setError("");
    setLinking({ start, end, word });
  };

  const addLink = (word: string, target: string) => {
    if (!linking) return;
    const all = [...knownTargets];
    if (!all.includes(target)) all.push(target);
    const label = `[${word}|Link ${all.indexOf(target) + 1}]`;
    setTargets(all);
    onChange(
      fromEditableText(text.slice(0, linking.start) + label + text.slice(linking.end), known, all)
    );
    setLinking(null);
    areaRef.current?.focus();
  };

  const removeLink = (target: string) => {
    const n = knownTargets.indexOf(target) + 1;
    onChange(
      fromEditableText(
        text.replace(new RegExp(`\\[([^[\\]|\\n]+)\\|Link ${n}\\]`, "g"), "$1"),
        known,
        knownTargets
      )
    );
  };

  const addImages = async (files: File[]) => {
    if (files.length === 0 || uploading) return;
    const caret = areaRef.current?.selectionStart ?? text.length;
    setError("");
    setUploading(true);
    onUploading?.(true);
    const added: string[] = [];
    try {
      for (const file of files) {
        const fd = new FormData();
        fd.append("image", file);
        const res = await sendForm("/api/sharespace/images", fd, { image: "sharespace-design" });
        const data = await res.json();
        if (!data.success) throw new Error(data.error);
        added.push(data.url);
      }
    } catch (err) {
      setError((err instanceof Error && err.message) || "Could not add the image.");
    }
    if (added.length > 0) {
      const all = [...urls];
      const allTargets = [...targets];
      const now = toEditableText(latest.current, all, allTargets);
      const labels = added.map((url) => {
        all.push(url);
        return `[Image ${all.length}]`;
      });
      const before = now.slice(0, caret);
      const after = now.slice(caret);
      const block =
        (before && !before.endsWith("\n") ? "\n" : "") +
        labels.join("\n") +
        (after.startsWith("\n") ? "" : "\n");
      setUrls(all);
      setTargets(allTargets);
      onChange(fromEditableText(before + block + after, all, allTargets));
    }
    setUploading(false);
    onUploading?.(false);
  };

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-semibold cursor-pointer disabled:opacity-60 ${
            dark
              ? "border-slate-600 text-slate-100 hover:bg-slate-800"
              : "border-gray-300 bg-white text-gray-800 hover:bg-gray-100"
          }`}
        >
          <ImagePlus className="w-4 h-4" />
          {uploading ? "Adding..." : "Add image"}
        </button>
        <span className={`text-xs ${dark ? "text-slate-400" : "text-gray-500"}`}>
          or paste it into the text
        </span>
        <button
          type="button"
          aria-expanded={linking !== null}
          // Keeps the selected words selected.
          onMouseDown={(e) => e.preventDefault()}
          onClick={startLink}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-semibold cursor-pointer ${
            dark
              ? "border-slate-600 text-slate-100 hover:bg-slate-800"
              : "border-gray-300 bg-white text-gray-800 hover:bg-gray-100"
          }`}
        >
          <Link2 className="w-4 h-4" />
          Link word
        </button>
        <input
          ref={fileRef}
          id={id}
          type="file"
          multiple
          hidden
          aria-label={`${label} images`}
          accept="image/jpeg,image/png,image/gif,image/webp"
          onChange={(e) => {
            addImages(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
        {used.map((url, i) => {
          const name = `Image ${known.indexOf(url) + 1}`;
          return (
            <span
              key={`${url}-${i}`}
              className={`inline-flex items-center gap-1.5 p-1 rounded-lg border text-xs font-medium ${
                dark ? "border-slate-600 text-slate-200" : "border-gray-200 bg-white text-gray-700"
              }`}
            >
              <img src={url} alt="" className="w-8 h-8 rounded object-cover" />
              {name}
              <button
                type="button"
                aria-label={`Remove ${name}`}
                onClick={() =>
                  onChange(
                    fromEditableText(
                      text.replace(new RegExp(`\\n?\\[${name}\\]`), ""),
                      known,
                      knownTargets
                    )
                  )
                }
                className="p-1 rounded cursor-pointer hover:text-red-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          );
        })}
        {usedLinks.map((target) => {
          const n = knownTargets.indexOf(target) + 1;
          const name = target.startsWith("#")
            ? sections.find((s) => s.id === target.slice(1))?.title || "Removed section"
            : target.startsWith("/")
            ? target.replace("/sharespace/", "Share Space ").replace("/threads/", "Thread ")
            : target.replace(/^https?:\/\/(www\.)?/, "");
          return (
            <span
              key={target}
              className={`inline-flex items-center gap-1.5 py-1 pl-2.5 pr-1 max-w-[260px] rounded-lg border text-xs font-medium ${
                dark ? "border-slate-600 text-slate-200" : "border-gray-200 bg-white text-gray-700"
              }`}
            >
              <span className="truncate">
                Link {n}: {name}
              </span>
              <button
                type="button"
                aria-label={`Remove link ${n}`}
                onClick={() => removeLink(target)}
                className="p-1 rounded cursor-pointer hover:text-red-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          );
        })}
      </div>
      {linking && (
        <ShareLinkPicker
          key={`${linking.start}:${linking.end}`}
          word={linking.word}
          sections={sections}
          onCancel={() => setLinking(null)}
          onPick={addLink}
        />
      )}
      <textarea
        ref={areaRef}
        rows={rows}
        autoFocus={autoFocus}
        aria-label={label}
        value={text}
        placeholder={placeholder}
        onChange={(e) => {
          setUrls(known);
          setTargets(knownTargets);
          setLinking(null);
          onChange(fromEditableText(e.target.value, known, knownTargets));
        }}
        onPaste={(e) => {
          const images = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith("image/"));
          if (images.length === 0) return;
          e.preventDefault();
          addImages(images);
        }}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) e.preventDefault();
        }}
        onDrop={(e) => {
          if (e.dataTransfer.files.length === 0) return;
          e.preventDefault();
          addImages(Array.from(e.dataTransfer.files));
        }}
        className={`${className} [field-sizing:content] min-h-[9rem] max-h-[65vh]`}
      />
      {used.length > 0 && (
        <p className={`mt-1.5 text-xs ${dark ? "text-slate-400" : "text-gray-500"}`}>
          [Image 1] marks where the picture shows. Move that text to move the picture.
        </p>
      )}
      {usedLinks.length > 0 && (
        <p className={`mt-1.5 text-xs ${dark ? "text-slate-400" : "text-gray-500"}`}>
          [word|Link 1] shows as a linked word on the page.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-1.5 text-sm font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

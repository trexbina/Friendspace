"use client";

import React, { useId, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import {
  fromEditableText,
  parseShareText,
  shareTextImages,
  toEditableText,
} from "@/lib/share-text";
import { sendForm } from "@/lib/upload-client";

/** Shows Share Space text with its pictures. */
export function ShareText({ value, className = "" }: { value: string; className?: string }) {
  return (
    <div className={`space-y-4 ${className}`}>
      {parseShareText(value).map((part, i) =>
        part.type === "text" ? (
          <div key={i} className="whitespace-pre-wrap break-words">
            {part.text}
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
}

/** A text box that can hold pictures. They look like [Image 1] while typing. */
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
}: ShareTextEditorProps) {
  const id = useId();
  // Only grows, so [Image 2] stays the same picture while others are removed.
  const [urls, setUrls] = useState<string[]>(() => shareTextImages(value));
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const latest = useRef(value);
  latest.current = value;
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  // An AI draft or its undo can bring in pictures this box has not seen yet.
  const known = [...urls];
  const text = toEditableText(value, known);
  const used = shareTextImages(value);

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
      const now = toEditableText(latest.current, all);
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
      onChange(fromEditableText(before + block + after, all));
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
                      known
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
      </div>
      <textarea
        ref={areaRef}
        rows={rows}
        autoFocus={autoFocus}
        aria-label={label}
        value={text}
        placeholder={placeholder}
        onChange={(e) => {
          setUrls(known);
          onChange(fromEditableText(e.target.value, known));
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
      {error && (
        <p role="alert" className="mt-1.5 text-sm font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

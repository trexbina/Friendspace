"use client";

import React, { useState } from "react";
import { EyeOff, ImagePlus, Plus, TableProperties, X } from "lucide-react";
import { INFOBOX_MAX_ROWS, ShareInfobox } from "@/lib/sharespace";
import { sendForm } from "@/lib/upload-client";

/** The info box while editing: same place and look as on the page, with fields. */
export default function ShareInfoboxEditor({
  title,
  infobox,
  iconPhoto,
  hidden,
  accentColor,
  onAccent,
  dark,
  square,
  onChange,
  onHidden,
  onUploading,
}: {
  title: string;
  infobox: ShareInfobox;
  /** Shows when the box has no picture of its own. */
  iconPhoto: string | null;
  hidden: boolean;
  accentColor: string;
  onAccent: string;
  dark: boolean;
  square: boolean;
  onChange: (patch: Partial<ShareInfobox>) => void;
  onHidden: (hidden: boolean) => void;
  onUploading: (uploading: boolean) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const picture = infobox.image ?? iconPhoto;
  const { rows } = infobox;

  const pickPicture = async (file: File) => {
    setError("");
    setUploading(true);
    onUploading(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await sendForm("/api/sharespace/images", fd, { image: "sharespace-design" });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      onChange({ image: data.url });
    } catch (err) {
      setError((err instanceof Error && err.message) || "Could not add the picture.");
    } finally {
      setUploading(false);
      onUploading(false);
    }
  };

  const place = "shrink-0 w-full md:w-[320px] xl:w-[360px] font-sans leading-5";
  if (hidden || (rows.length === 0 && !picture)) {
    return (
      <button
        type="button"
        onClick={() => {
          onHidden(false);
          if (rows.length === 0) onChange({ rows: [{ label: "", value: "" }] });
        }}
        className={`${place} flex items-center gap-3 p-4 rounded-xl border-2 border-dashed border-current/30 text-left text-sm cursor-pointer hover:border-current/60`}
      >
        <TableProperties className="w-5 h-5 shrink-0" />
        <span>
          <span className="block font-bold">{hidden ? "Show the info box" : "Add info box"}</span>
          <span className="opacity-75">Quick facts and a picture, like on a wiki</span>
        </span>
      </button>
    );
  }

  const line = dark ? "border-slate-700" : "border-gray-200";
  const field = `w-full min-w-0 h-9 px-2.5 rounded-lg border bg-transparent text-sm outline-none focus:border-[var(--share-link)] ${
    dark ? "border-slate-600" : "border-gray-300"
  }`;
  const small =
    "inline-flex items-center gap-1.5 text-sm font-semibold cursor-pointer hover:underline";
  const setRow = (index: number, patch: Partial<ShareInfobox["rows"][number]>) =>
    onChange({ rows: rows.map((row, i) => (i === index ? { ...row, ...patch } : row)) });

  return (
    <div
      role="group"
      aria-label="Info box"
      className={`${place} border overflow-hidden ${line} ${square ? "" : "rounded-xl"} ${
        dark ? "bg-slate-800" : "bg-white"
      }`}
    >
      <div
        className="px-4 py-2.5 text-center text-lg font-extrabold break-words"
        style={{ backgroundColor: accentColor, color: onAccent }}
      >
        {title || "Info box"}
      </div>
      {picture && (
        <img src={picture} alt="Info box picture" className="w-full max-h-[320px] object-contain" />
      )}
      <div className="p-3 space-y-2">
        <div className="flex flex-wrap items-center gap-4">
          <label className={small}>
            <ImagePlus className="w-4 h-4" />
            {uploading ? "Uploading..." : picture ? "Change picture" : "Add picture"}
            <input
              type="file"
              hidden
              aria-label="Info box picture file"
              accept="image/jpeg,image/png,image/gif,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) pickPicture(file);
                e.target.value = "";
              }}
            />
          </label>
          {infobox.image && (
            <button type="button" onClick={() => onChange({ image: null })} className={small}>
              Remove
            </button>
          )}
        </div>
        {rows.map((row, i) => (
          <div key={i} className="flex items-center gap-1.5">
            <input
              aria-label={`Fact ${i + 1} name`}
              maxLength={60}
              placeholder="Age"
              value={row.label}
              onChange={(e) => setRow(i, { label: e.target.value })}
              className={`${field} w-[38%]! font-bold`}
            />
            <input
              aria-label={`Fact ${i + 1}`}
              maxLength={500}
              placeholder="6 years old"
              value={row.value}
              onChange={(e) => setRow(i, { value: e.target.value })}
              className={field}
            />
            <button
              type="button"
              aria-label={`Remove fact ${i + 1}`}
              onClick={() => onChange({ rows: rows.filter((_, j) => j !== i) })}
              className="p-1.5 rounded-lg opacity-60 hover:opacity-100 hover:text-red-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          {rows.length < INFOBOX_MAX_ROWS && (
            <button
              type="button"
              onClick={() => onChange({ rows: [...rows, { label: "", value: "" }] })}
              className={small}
            >
              <Plus className="w-4 h-4" /> Add fact
            </button>
          )}
          <button type="button" onClick={() => onHidden(true)} className={`${small} opacity-75`}>
            <EyeOff className="w-4 h-4" /> Hide box
          </button>
        </div>
        {error && (
          <p role="alert" className="text-sm font-medium text-red-600">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

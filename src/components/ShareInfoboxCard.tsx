"use client";

import React from "react";
import { Pencil } from "lucide-react";
import type { ShareInfobox } from "@/lib/sharespace";
import { ShareLinkedText, ShareTextSections } from "./ShareText";

/** Quick facts beside the main text, which flows around the box. */
export default function ShareInfoboxCard({
  title,
  infobox,
  picture,
  extraRows,
  accentColor,
  onAccent,
  dark,
  square,
  onOpenPicture,
  onEdit,
  ...links
}: {
  title: string;
  infobox: ShareInfobox;
  picture: string | null;
  extraRows: ShareInfobox["rows"];
  accentColor: string;
  onAccent: string;
  dark: boolean;
  square: boolean;
  onOpenPicture: (url: string) => void;
  /** Only for people who can change the page. */
  onEdit?: () => void;
} & ShareTextSections) {
  const line = dark ? "border-slate-700" : "border-gray-200";
  return (
    <aside
      aria-label="Info box"
      className={`mb-6 w-full max-w-[420px] mx-auto md:mx-0 md:float-right md:ml-8 md:w-[300px] xl:w-[340px] border overflow-hidden ${line} ${
        square ? "" : "rounded-xl"
      } ${dark ? "bg-slate-800" : "bg-white"}`}
    >
      <h3
        className="px-4 py-2.5 text-center text-lg font-extrabold break-words"
        style={{ backgroundColor: accentColor, color: onAccent }}
      >
        {title}
      </h3>
      {picture && (
        <button
          type="button"
          onClick={() => onOpenPicture(picture)}
          aria-label="Open picture"
          className="block w-full cursor-pointer"
        >
          <img src={picture} alt={title} className="w-full max-h-[420px] object-contain" />
        </button>
      )}
      <dl className="text-sm">
        {[...infobox.rows, ...extraRows].map((r, i) => (
          <div key={i} className={`grid grid-cols-[38%_minmax(0,1fr)] gap-3 px-4 py-2.5 border-t ${line}`}>
            <dt className="font-bold break-words">{r.label}</dt>
            <dd className="break-words whitespace-pre-wrap">
              <ShareLinkedText text={r.value} {...links} />
            </dd>
          </div>
        ))}
      </dl>
      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          className={`w-full flex items-center justify-center gap-1.5 py-2.5 border-t text-xs font-semibold cursor-pointer ${line} ${
            dark ? "hover:bg-slate-700" : "hover:bg-gray-50"
          }`}
        >
          <Pencil className="w-3.5 h-3.5" /> Edit info box
        </button>
      )}
    </aside>
  );
}

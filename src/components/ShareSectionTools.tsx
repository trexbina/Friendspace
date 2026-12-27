"use client";

import React from "react";
import { ArrowLeft, ArrowRight, Trash2 } from "lucide-react";
import { ShareSpaceSection, shareSectionMenu } from "@/lib/sharespace";

/** Name, place and order of the section that is being edited. */
export default function ShareSectionTools({
  section,
  sections,
  dark,
  fontClass,
  onChange,
  onSections,
  onRemoved,
}: {
  section: ShareSpaceSection;
  sections: ShareSpaceSection[];
  dark: boolean;
  fontClass: string;
  onChange: (patch: Partial<ShareSpaceSection>) => void;
  onSections: (change: (sections: ShareSpaceSection[]) => ShareSpaceSection[]) => void;
  onRemoved: () => void;
}) {
  const menu = shareSectionMenu(sections);
  const children = menu.find((m) => m.section.id === section.id)?.children ?? [];
  const parents = menu.map((m) => m.section).filter((s) => s.id !== section.id);
  const parent = parents.find((p) => p.id === section.parentId);
  const siblings = parent
    ? (menu.find((m) => m.section.id === parent.id)?.children ?? [])
    : menu.map((m) => m.section);
  const at = siblings.findIndex((s) => s.id === section.id);

  const move = (step: -1 | 1) => {
    const other = siblings[at + step];
    if (!other) return;
    onSections((all) =>
      all.map((s) => (s.id === section.id ? other : s.id === other.id ? section : s)),
    );
  };

  const remove = () => {
    const filled = section.content.trim() || children.length > 0;
    const question =
      children.length > 0
        ? `Delete "${section.title}"? The sections in its list move to the menu bar.`
        : `Delete "${section.title}" and its text?`;
    if (filled && !confirm(question)) return;
    // The sections of its list take its place in the menu bar.
    const freed = children.map((child) => ({ ...child, parentId: undefined }));
    onSections((all) =>
      all
        .filter((s) => s.parentId !== section.id)
        .flatMap((s) => (s.id === section.id ? freed : [s])),
    );
    onRemoved();
  };

  const button = `inline-flex items-center justify-center h-10 min-w-10 px-2.5 rounded-lg cursor-pointer disabled:opacity-35 disabled:cursor-default ${
    dark ? "bg-slate-800 hover:bg-slate-700" : "bg-gray-100 hover:bg-gray-200"
  }`;

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <input
        type="text"
        autoFocus={!section.title}
        maxLength={60}
        aria-label="Section name"
        value={section.title}
        onChange={(e) => onChange({ title: e.target.value })}
        placeholder="Section name"
        className={`flex-1 basis-64 min-w-0 px-3 py-1.5 rounded-xl border-2 border-dashed border-current/25 bg-transparent text-2xl sm:text-3xl font-extrabold outline-none focus:border-solid focus:border-[var(--share-link)] ${fontClass}`}
      />
      <label className="inline-flex items-center gap-2 text-sm font-semibold">
        Show in
        <select
          aria-label="Show in"
          value={parent?.id ?? ""}
          disabled={children.length > 0 || parents.length === 0}
          title={
            children.length > 0
              ? "This section has its own list, so it stays in the menu bar."
              : undefined
          }
          onChange={(e) => onChange({ parentId: e.target.value || undefined })}
          className={`h-10 max-w-60 px-3 rounded-lg border font-medium outline-none cursor-pointer disabled:opacity-60 disabled:cursor-default ${
            dark ? "bg-slate-800 border-slate-600" : "bg-white border-gray-300"
          }`}
        >
          <option value="">Menu bar</option>
          {parents.map((p) => (
            <option key={p.id} value={p.id}>
              List of {p.title.trim() || "New section"}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        aria-label="Move left"
        title="Move left"
        disabled={at <= 0}
        onClick={() => move(-1)}
        className={button}
      >
        <ArrowLeft className="w-4 h-4" />
      </button>
      <button
        type="button"
        aria-label="Move right"
        title="Move right"
        disabled={at === siblings.length - 1}
        onClick={() => move(1)}
        className={button}
      >
        <ArrowRight className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={remove}
        className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-lg bg-red-50 text-red-700 text-sm font-semibold hover:bg-red-100 cursor-pointer"
      >
        <Trash2 className="w-4 h-4" /> Delete
      </button>
    </div>
  );
}

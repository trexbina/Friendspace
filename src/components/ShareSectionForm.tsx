"use client";

import React, { useState } from "react";
import { ShareSpaceSection, shareSectionMenu } from "@/lib/sharespace";
import { ShareTextEditor } from "./ShareText";

/** The choices for where a section shows: in the bar, or in the list of another section. */
export function SectionMenuSelect({
  section,
  sections,
  onChange,
  className,
}: {
  section: { id: string; parentId?: string };
  sections: ShareSpaceSection[];
  onChange: (parentId: string | undefined) => void;
  className: string;
}) {
  const menu = shareSectionMenu(sections);
  const ownsList = menu.some((m) => m.section.id === section.id && m.children.length > 0);
  const parents = menu.map((m) => m.section).filter((s) => s.id !== section.id);
  return (
    <select
      aria-label="Where it shows in the menu"
      value={section.parentId ?? ""}
      disabled={ownsList || parents.length === 0}
      onChange={(e) => onChange(e.target.value || undefined)}
      className={className}
    >
      <option value="">{ownsList ? "Has its own drop-down list" : "In the menu bar"}</option>
      {parents.map((p) => (
        <option key={p.id} value={p.id}>
          In the list of: {p.title || "Untitled"}
        </option>
      ))}
    </select>
  );
}

/** Edits the overview (no title) or one section right on the page. */
export default function ShareSectionForm({
  section,
  sections,
  isOverview = false,
  dark,
  accentColor,
  onAccent,
  onSave,
  onCancel,
}: {
  section: ShareSpaceSection;
  sections: ShareSpaceSection[];
  isOverview?: boolean;
  dark: boolean;
  accentColor: string;
  onAccent: string;
  /** Returns an error message, or null when it was saved. */
  onSave: (section: ShareSpaceSection) => Promise<string | null>;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(section);
  const [saving, setSaving] = useState(false);
  const [addingImage, setAddingImage] = useState(false);
  const [error, setError] = useState("");
  const missing = isOverview ? !draft.content.trim() : !draft.title.trim();
  const field = dark
    ? "bg-slate-800 border-slate-700 text-slate-100"
    : "bg-white border-gray-300 text-gray-800";

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (missing || saving || addingImage) return;
        setSaving(true);
        setError("");
        const problem = await onSave({
          ...draft,
          title: draft.title.trim().slice(0, 60),
          content: draft.content.trim(),
        });
        if (problem === null) return;
        setError(problem);
        setSaving(false);
      }}
      className="space-y-3"
    >
      {!isOverview && (
        <div className="grid sm:grid-cols-[1fr_260px] gap-3">
          <input
            type="text"
            required
            autoFocus
            maxLength={60}
            aria-label="Section name"
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            placeholder="Section name, such as Roadmap"
            className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-bold outline-none ${field}`}
          />
          <SectionMenuSelect
            section={draft}
            sections={sections}
            onChange={(parentId) => setDraft({ ...draft, parentId })}
            className={`w-full px-3 py-2.5 rounded-xl border text-sm outline-none cursor-pointer disabled:opacity-60 ${field}`}
          />
        </div>
      )}
      <ShareTextEditor
        label="Text"
        autoFocus={isOverview}
        rows={12}
        sections={sections}
        value={draft.content}
        onChange={(content) => setDraft((prev) => ({ ...prev, content }))}
        onUploading={setAddingImage}
        placeholder={isOverview ? "Describe your idea..." : "Write this section..."}
        dark={dark}
        className={`w-full px-4 py-3 rounded-2xl border text-[0.95rem] leading-7 outline-none resize-y ${field}`}
      />
      {error && (
        <p role="alert" className="w-fit px-3 py-1.5 rounded-lg bg-red-50 text-sm font-medium text-red-700">
          {error}
        </p>
      )}
      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={saving || addingImage || missing}
          className="px-6 py-2.5 rounded-full text-sm font-bold cursor-pointer hover:opacity-90 disabled:opacity-50"
          style={{ backgroundColor: accentColor, color: onAccent }}
        >
          {saving ? "Saving..." : "Save"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className={`px-5 py-2.5 rounded-full text-sm font-semibold cursor-pointer ${
            dark
              ? "bg-slate-800 text-slate-300 hover:bg-slate-700"
              : "bg-gray-100 text-gray-700 hover:bg-gray-200"
          }`}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

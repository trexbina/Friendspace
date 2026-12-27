"use client";

import React from "react";
import { ChevronDown, Paperclip, Plus } from "lucide-react";
import { FILES_TAB, OVERVIEW_ID, ShareSpaceSection, shareSectionMenu } from "@/lib/sharespace";

/**
 * The page's sections while editing, one row for each layer: the menu bar, and
 * under it the drop-down list of the section that is open.
 */
export default function ShareEditNav({
  sections,
  activeId,
  filesCount,
  canAdd,
  accentColor,
  onAccent,
  dark,
  onSelect,
  onAdd,
}: {
  sections: ShareSpaceSection[];
  activeId: string;
  filesCount: number;
  canAdd: boolean;
  accentColor: string;
  onAccent: string;
  dark: boolean;
  onSelect: (id: string) => void;
  /** With a parent, the new section goes in its drop-down list. */
  onAdd: (parentId?: string) => void;
}) {
  const menu = shareSectionMenu(sections);
  const open = menu.find((m) => [m.section, ...m.children].some((s) => s.id === activeId));
  const name = (s: ShareSpaceSection) => s.title.trim() || "New section";
  const tab =
    "shrink-0 max-w-64 inline-flex items-center gap-1.5 h-10 px-4 rounded-lg text-sm font-bold whitespace-nowrap cursor-pointer";
  const add = `${tab} border-2 border-dashed border-current/50 hover:border-current`;
  const row = "flex sm:flex-wrap items-center gap-1.5 px-3 sm:px-7 py-2 overflow-x-auto";

  return (
    <nav aria-label="Sections">
      <div
        role="group"
        aria-label="Menu bar"
        className={row}
        style={{ backgroundColor: accentColor, color: onAccent }}
      >
        {[
          { id: OVERVIEW_ID, label: "Overview", list: false },
          ...menu.map((m) => ({
            id: m.section.id,
            label: name(m.section),
            list: m.children.length > 0,
          })),
        ].map(({ id, label, list }) => {
          const active = id === activeId || id === open?.section.id;
          return (
            <button
              key={id}
              type="button"
              aria-current={id === activeId ? "page" : undefined}
              onClick={() => onSelect(id)}
              className={`${tab} ${active ? "bg-white text-gray-900" : "hover:bg-current/15"}`}
            >
              <span className="truncate">{label}</span>
              {list && <ChevronDown className="w-4 h-4 shrink-0" />}
            </button>
          );
        })}
        <button
          type="button"
          aria-current={activeId === FILES_TAB ? "page" : undefined}
          onClick={() => onSelect(FILES_TAB)}
          className={`${tab} ${activeId === FILES_TAB ? "bg-white text-gray-900" : "hover:bg-current/15"}`}
        >
          <Paperclip className="w-3.5 h-3.5" /> Files ({filesCount})
        </button>
        {canAdd && (
          <button type="button" onClick={() => onAdd()} className={add}>
            <Plus className="w-4 h-4" /> Add section
          </button>
        )}
      </div>

      {open && (
        <div
          role="group"
          aria-label={`Drop-down list of ${name(open.section)}`}
          className={`${row} border-b ${
            dark ? "bg-slate-800 border-slate-700" : "bg-gray-100 border-gray-200"
          }`}
        >
          <span className="shrink-0 mr-1 text-sm font-semibold opacity-75">
            Drop-down list{open.children.length === 0 && " (empty)"}
          </span>
          {open.children.length > 0 &&
            [open.section, ...open.children].map((s) => (
              <button
                key={s.id}
                type="button"
                aria-current={s.id === activeId ? "page" : undefined}
                onClick={() => onSelect(s.id)}
                className={`${tab} ${
                  s.id === activeId
                    ? dark
                      ? "bg-white text-gray-900"
                      : "bg-gray-900 text-white"
                    : "hover:bg-current/10"
                }`}
              >
                <span className="truncate">{name(s)}</span>
              </button>
            ))}
          {canAdd && (
            <button type="button" onClick={() => onAdd(open.section.id)} className={add}>
              <Plus className="w-4 h-4" /> Add to list
            </button>
          )}
        </div>
      )}
    </nav>
  );
}

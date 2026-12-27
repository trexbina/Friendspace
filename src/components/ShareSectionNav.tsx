"use client";

import React from "react";
import { ChevronDown, Paperclip, Plus } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FILES_TAB, NEW_TAB, OVERVIEW_ID, ShareSpaceSection, shareSectionMenu } from "@/lib/sharespace";

/** The bar with the page's sections. Grouped sections open as a list. */
export default function ShareSectionNav({
  sections,
  activeId,
  filesCount,
  canAdd,
  accentColor,
  onAccent,
  onSelect,
  onAdd,
}: {
  sections: ShareSpaceSection[];
  activeId: string;
  filesCount: number;
  canAdd: boolean;
  accentColor: string;
  onAccent: string;
  onSelect: (id: string) => void;
  onAdd: () => void;
}) {
  // A see-through layer of the text color works on light and dark accents.
  const item = (active: boolean) =>
    `shrink-0 inline-flex items-center gap-1.5 h-10 px-4 rounded-md text-sm font-bold whitespace-nowrap cursor-pointer hover:bg-current/15 ${
      active ? "underline decoration-2 underline-offset-8" : ""
    }`;
  const tab = (id: string, label: React.ReactNode) => (
    <button
      key={id}
      type="button"
      aria-current={activeId === id ? "page" : undefined}
      onClick={() => onSelect(id)}
      className={item(activeId === id)}
    >
      {label}
    </button>
  );

  return (
    <nav
      aria-label="Sections"
      className="sticky top-0 z-20 flex sm:flex-wrap items-center gap-1 px-2 sm:px-6 py-1.5 overflow-x-auto"
      style={{ backgroundColor: accentColor, color: onAccent }}
    >
      {tab(OVERVIEW_ID, "Overview")}
      {shareSectionMenu(sections).map(({ section, children }) =>
        children.length === 0 ? (
          tab(section.id, section.title)
        ) : (
          <DropdownMenu key={section.id}>
            <DropdownMenuTrigger
              className={item([section, ...children].some((s) => s.id === activeId))}
            >
              {section.title}
              <ChevronDown className="w-4 h-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-auto min-w-52 max-w-[min(90vw,360px)] p-1.5">
              {[section, ...children].map((s) => (
                <DropdownMenuItem
                  key={s.id}
                  aria-current={activeId === s.id ? "page" : undefined}
                  onClick={() => onSelect(s.id)}
                  className={`px-3 py-2 text-sm cursor-pointer ${
                    activeId === s.id ? "font-bold bg-gray-100" : "font-medium"
                  }`}
                >
                  {s.title}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )
      )}
      {filesCount > 0 &&
        tab(
          FILES_TAB,
          <>
            <Paperclip className="w-3.5 h-3.5" /> Files ({filesCount})
          </>
        )}
      {activeId === NEW_TAB
        ? tab(NEW_TAB, "New section")
        : canAdd && (
            <button type="button" onClick={onAdd} className={`${item(false)} sm:ml-auto`}>
              <Plus className="w-4 h-4" /> Add section
            </button>
          )}
    </nav>
  );
}

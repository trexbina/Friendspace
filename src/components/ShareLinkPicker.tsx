"use client";

import React, { useEffect, useState } from "react";
import { FileText, Globe, Hash } from "lucide-react";
import { shareLinkTarget } from "@/lib/share-text";
import { OVERVIEW_ID } from "@/lib/sharespace";

const FIELD =
  "w-full h-10 px-3 rounded-lg border border-gray-300 bg-white text-sm text-gray-900 outline-none focus:border-[var(--theme-color)]";

/** Picks where a word goes: a section of this page, another Share Space, or a website. */
export default function ShareLinkPicker({
  word: initialWord,
  sections,
  onPick,
  onCancel,
}: {
  word: string;
  sections: ReadonlyArray<{ id: string; title: string }>;
  onPick: (word: string, target: string) => void;
  onCancel: () => void;
}) {
  const [word, setWord] = useState(initialWord);
  const [query, setQuery] = useState("");
  const [pages, setPages] = useState<Array<{ id: number; title: string }>>([]);
  const [error, setError] = useState("");

  const q = query.trim();
  const web = /^https?:\/\/|^[\w-]+(\.[\w-]+)+/i.test(q);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      if (!q || web) return setPages([]);
      try {
        const res = await fetch(`/api/sharespace?q=${encodeURIComponent(q)}`, { cache: "no-store" });
        const data = await res.json();
        if (active && data.success) setPages(data.items.slice(0, 6));
      } catch {
        // Sections and web addresses still work.
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [q, web]);

  const pick = (raw: string) => {
    const text = word.replace(/[[\]|\n]/g, "").trim();
    if (!text) return setError("Type the word to show first.");
    const target = shareLinkTarget(raw, window.location.origin);
    if (!target) return setError("This web address does not look right.");
    onPick(text, target);
  };

  const matches = [{ id: OVERVIEW_ID, title: "Overview" }, ...sections].filter(
    (s) => /^[\w-]{1,48}$/.test(s.id) && s.title.toLowerCase().includes(q.toLowerCase())
  );
  const option = (key: string, Icon: typeof Hash, title: string, hint: string, target: string) => (
    <li key={key}>
      <button
        type="button"
        onClick={() => pick(target)}
        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-sm hover:bg-gray-100 cursor-pointer"
      >
        <Icon className="w-4 h-4 shrink-0 text-gray-500" />
        <span className="flex-1 min-w-0 truncate font-semibold text-gray-900">{title}</span>
        <span className="text-xs text-gray-500">{hint}</span>
      </button>
    </li>
  );

  return (
    <div
      role="group"
      aria-label="Link word"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          // Closes only this box, not the dialog around it.
          e.stopPropagation();
          onCancel();
        } else if (e.key === "Enter" && e.target instanceof HTMLInputElement) {
          e.preventDefault();
          if (web) pick(q);
        }
      }}
      className="mb-2 p-3.5 rounded-xl border border-gray-300 bg-white text-gray-900 shadow-lg font-sans"
    >
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="text-xs font-semibold text-gray-700">
          Word to show
          <input
            autoFocus={!initialWord}
            maxLength={120}
            value={word}
            onChange={(e) => setWord(e.target.value)}
            className={`${FIELD} mt-1`}
          />
        </label>
        <label className="text-xs font-semibold text-gray-700">
          Goes to
          <input
            autoFocus={Boolean(initialWord)}
            placeholder="Search a section or page, or paste a web address"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className={`${FIELD} mt-1`}
          />
        </label>
      </div>
      <ul className="mt-2 max-h-56 overflow-y-auto">
        {web && option("web", Globe, q, "Website", q)}
        {!web && matches.map((s) => option(s.id, Hash, s.title || "Untitled", "This page", `#${s.id}`))}
        {pages.map((p) => option(`p${p.id}`, FileText, p.title, "Share Space", `/sharespace/${p.id}`))}
        {!web && matches.length === 0 && pages.length === 0 && (
          <li className="px-3 py-2 text-sm text-gray-500">Nothing found.</li>
        )}
      </ul>
      {error && (
        <p role="alert" className="mt-1 text-sm font-medium text-red-600">
          {error}
        </p>
      )}
      <div className="mt-1 text-right">
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-gray-700 hover:bg-gray-100 cursor-pointer"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

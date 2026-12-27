"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bot } from "lucide-react";
import type { AiStatus } from "@/lib/ai-draft";

const POLL_MS = 8000;

/** Tells the user that their AI app sent a draft, so they don't have to open the editor to find out. */
export default function AiDraftNotice({
  target = "page",
  pageId,
  paused,
  onOpen,
}: {
  target?: "page" | "thread";
  /** Set on a page: only drafts for that page show. */
  pageId?: number;
  /** True while the editor is open, which shows the draft itself. */
  paused: boolean;
  onOpen: () => void;
}) {
  const [status, setStatus] = useState<AiStatus | null>(null);
  const idle = status !== null && status.connections.length === 0;

  useEffect(() => {
    if (paused || idle) return;
    let active = true;
    const load = async () => {
      if (document.hidden) return;
      try {
        const data = await (await fetch("/api/ai-connections", { cache: "no-store" })).json();
        if (active && data.success) setStatus(data.status);
      } catch {
        // Tries again at the next turn.
      }
    };
    load();
    const timer = setInterval(load, POLL_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [paused, idle]);

  const draft = target === "thread" ? status?.threadDraft : status?.draft;
  if (paused || !draft) return null;
  const itemId =
    (target === "thread" ? status?.threadDraft?.content.threadId : status?.draft?.content.pageId) ??
    null;
  if (pageId !== undefined && itemId !== pageId) return null;
  const editLink = target === "thread" ? `/threads/${itemId}/edit?ai=1` : `/sharespace/${itemId}?edit=1`;

  const button =
    "px-5 py-2 rounded-full text-sm font-semibold text-white cursor-pointer hover:opacity-90";
  const style = { backgroundColor: "var(--theme-color)" };
  return (
    <div
      role="status"
      className="mt-5 flex flex-wrap items-center gap-3 px-5 py-4 rounded-2xl border border-green-200 bg-green-50 text-sm"
    >
      <Bot className="w-5 h-5 shrink-0 text-green-800" />
      <div className="flex-1 min-w-[180px]">
        <div className="font-bold text-gray-900">
          {draft.from} sent {itemId ? "changes" : "a draft"}
        </div>
        <div className="text-gray-700 break-words">{draft.content.title || "New design"}</div>
      </div>
      {itemId && pageId === undefined ? (
        <Link href={editLink} className={button} style={style}>
          Review
        </Link>
      ) : (
        <button type="button" onClick={onOpen} className={button} style={style}>
          Review
        </button>
      )}
    </div>
  );
}

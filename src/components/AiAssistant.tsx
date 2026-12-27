"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Bot, Check, Copy, Plus, X } from "lucide-react";
import { AI_CONNECT_STEPS, type AiApp } from "@/lib/ai-connect-steps";
import type { AiConnectionInfo, AiDraft, AiStatus, AiThreadDraft } from "@/lib/ai-draft";

const POLL_MS = 4000;
const EDIT_PROMPT =
  "Use Thinkspace to improve the [tab name] tab of my page \"[page name]\". Keep my pictures, then send me the changes.";
const THREAD_EDIT_PROMPT =
  "Use Thinkspace to improve my thread \"[thread title]\". Keep my pictures, then send me the changes.";
const THREAD_DESIGN_PROMPT =
  "Use Thinkspace to design my thread \"[thread title]\". Choose colors, a font, a background and a cover that fit it. Leave my text alone.";
const THREAD_PROMPT =
  "Use Thinkspace to write a thread about [your topic]. Give it a title, short headings and a fitting design, then send me the draft.";
const PROMPT =
  "Use Thinkspace to write a Share Space about [your idea]. Give it a title, a tagline and a few tabs, then send me the draft.";

function lastUsed(iso: string): string {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 2) return "Active now";
  if (minutes < 60) return `Last used ${minutes} min ago`;
  if (minutes < 60 * 24) return `Last used ${Math.floor(minutes / 60)} h ago`;
  return `Last used ${Math.floor(minutes / 1440)} days ago`;
}

function CopyRow({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard access can be blocked. The text can still be selected.
    }
  };
  return (
    <div className="flex items-center gap-2">
      <input
        readOnly
        aria-label={label}
        value={text}
        onFocus={(e) => e.target.select()}
        className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-gray-300 bg-white text-xs text-gray-800 outline-none"
      />
      <button
        type="button"
        onClick={copy}
        aria-label={`Copy ${label.toLowerCase()}`}
        className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-gray-900 text-white text-xs font-semibold cursor-pointer hover:bg-gray-700"
      >
        {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

/** Connects ChatGPT, Claude or another MCP app, and receives its drafts. */
export default function AiAssistant(
  props: {
    /** The page or thread being edited. Missing for a new one. */
    itemId?: number;
    /** True while a draft can't be used, such as during an upload. */
    disabled?: boolean;
  } & (
    | { target: "page"; onUse: (draft: AiDraft) => void }
    | { target: "thread"; onUse: (draft: AiThreadDraft) => void }
  )
) {
  const { itemId, disabled = false } = props;
  const isThread = props.target === "thread";
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState<{ id: number; url: string } | null>(null);
  const [app, setApp] = useState<AiApp>("Claude");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const call = useCallback(async (method: string, query = "") => {
    const res = await fetch(`/api/ai-connections${query}`, { method, cache: "no-store" });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || "Something went wrong.");
    setStatus(data.status);
    return data;
  }, []);

  const count = status?.connections.length ?? 0;
  useEffect(() => {
    call("GET").catch(() => {});
  }, [call]);
  useEffect(() => {
    if (count === 0) return;
    const timer = setInterval(() => {
      if (!document.hidden) call("GET").catch(() => {});
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [count, call]);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  const connect = () =>
    run(async () => {
      const data = await call("POST");
      setLink({ id: data.id, url: `${window.location.origin}${data.path}` });
      setOpen(true);
    });

  const remove = (c: AiConnectionInfo) =>
    run(async () => {
      await call("DELETE", `?id=${c.id}`);
      if (link?.id === c.id) setLink(null);
    });

  const draft = (isThread ? status?.threadDraft : status?.draft) ?? null;
  const draftItem =
    (isThread ? status?.threadDraft?.content.threadId : status?.draft?.content.pageId) ?? null;
  // A new thread must not replace the text of the one being edited.
  const otherItem = isThread
    ? draftItem !== (itemId ?? null)
    : draftItem !== null && draftItem !== itemId;
  const otherLink = !isThread
    ? `/sharespace/${draftItem}?edit=1`
    : draftItem
    ? `/threads/${draftItem}/edit?ai=1`
    : "/threads/new?ai=1";
  const clearDraft = (use: boolean) => {
    if (!draft) return;
    if (use) {
      if (props.target === "thread") {
        if (status?.threadDraft) props.onUse(status.threadDraft.content);
      } else if (status?.draft) props.onUse(status.draft.content);
    }
    run(() =>
      call(
        "DELETE",
        `?id=${draft.connectionId}&target=${props.target}&draftAt=${encodeURIComponent(draft.at)}`
      )
    );
  };

  const connected = status?.connections.filter((c) => c.lastUsedAt) ?? [];
  const linkConnected = connected.some((c) => c.id === link?.id);
  const summary =
    connected.length > 0
      ? `Connected: ${[...new Set(connected.map((c) => c.name ?? "AI app"))].join(", ")}`
      : count > 0
      ? "Waiting for your AI app"
      : "Not connected";
  const dot =
    connected.length > 0 ? "bg-green-600" : count > 0 ? "bg-amber-500" : "bg-gray-400";
  const isLocal =
    typeof window !== "undefined" && /^(localhost|127\.|192\.168\.)/.test(window.location.hostname);

  return (
    <section
      aria-label="Write with AI"
      className="mb-5 rounded-2xl border border-gray-200 bg-gray-50 text-sm"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
        <Bot className="w-5 h-5 shrink-0" style={{ color: "var(--theme-color)" }} />
        <div className="flex-1 min-w-[150px]">
          <div className="font-bold text-gray-900">Write with AI</div>
          <div role="status" className="flex items-center gap-1.5 text-xs text-gray-600">
            <span className={`w-2 h-2 rounded-full ${dot}`} />
            {summary}
          </div>
        </div>
        <button
          type="button"
          disabled={busy || !status}
          aria-expanded={open}
          onClick={() => (count === 0 && !open ? connect() : setOpen(!open))}
          className="px-4 py-2 rounded-full border border-gray-300 bg-white font-semibold text-gray-800 hover:border-gray-500 cursor-pointer disabled:opacity-60"
        >
          {open ? "Hide" : count === 0 ? "Connect AI" : "Manage"}
        </button>
      </div>

      {draft && (
        <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-t border-gray-200 bg-green-50">
          <div className="flex-1 min-w-[180px]">
            <div className="font-bold text-gray-900">{draft.from} sent {draftItem ? "changes" : isThread ? "a new thread" : "a draft"}
              {otherItem && draftItem !== null && ` for another ${props.target}`}</div>
            <div className="text-gray-700 break-words">{draft.content.title || "New design"}</div>
          </div>
          {otherItem ? (
            <a
              href={otherLink}
              className="px-4 py-2 rounded-full font-semibold text-white hover:opacity-90"
              style={{ backgroundColor: "var(--theme-color)" }}
            >
              {draftItem === null ? "Open it" : `Open that ${props.target}`}
            </a>
          ) : (
            <button
              type="button"
              disabled={busy || disabled}
              onClick={() => clearDraft(true)}
              className="px-4 py-2 rounded-full font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-60"
              style={{ backgroundColor: "var(--theme-color)" }}
            >
              Use this draft
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => clearDraft(false)}
            className="font-semibold text-gray-600 hover:underline cursor-pointer"
          >
            Discard
          </button>
        </div>
      )}

      {open && (
        <div className="px-4 py-4 border-t border-gray-200 space-y-4">
          {link && !linkConnected && (
            <div className="space-y-3">
              <CopyRow label="Your private link" text={link.url} />
              <p className="text-xs text-gray-600">
                Copy it now, it is shown only once. Keep it private: anyone with it can read your
                Share Spaces and threads and send you drafts.
              </p>
              <div role="group" aria-label="Your AI app" className="flex gap-1.5">
                {(Object.keys(AI_CONNECT_STEPS) as Array<AiApp>).map((name) => (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={app === name}
                    onClick={() => setApp(name)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                      app === name ? "bg-gray-900 text-white" : "bg-white border border-gray-300"
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </div>
              <ol className="list-decimal pl-5 space-y-1 text-gray-800">
                {AI_CONNECT_STEPS[app].map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
              {isLocal && (
                <p className="text-xs font-medium text-amber-800">
                  ChatGPT and claude.ai can&apos;t reach this computer. Make the link on your live
                  site instead.
                </p>
              )}
            </div>
          )}

          {connected.length > 0 && (
            <div className="space-y-2">
              <p className="text-gray-800">
                Now ask your AI. The draft appears here, and you choose when to publish it.
              </p>
              <CopyRow
                label="Example request"
                text={
                  isThread
                    ? itemId
                      ? THREAD_EDIT_PROMPT
                      : THREAD_PROMPT
                    : itemId
                    ? EDIT_PROMPT
                    : PROMPT
                }
              />
              {isThread && itemId && (
                <CopyRow label="Design request" text={THREAD_DESIGN_PROMPT} />
              )}
              {isThread && (
                <p className="text-xs text-gray-600">
                  Connected before threads were added? If your AI can&apos;t find them, open its
                  connector settings and refresh or add Thinkspace again.
                </p>
              )}
            </div>
          )}

          {count > 0 && (
            <ul className="space-y-1.5">
              {status!.connections.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-white border border-gray-200"
                >
                  <span
                    className={`w-2 h-2 rounded-full ${c.lastUsedAt ? "bg-green-600" : "bg-amber-500"}`}
                  />
                  <span className="font-semibold text-gray-900">{c.name ?? "New link"}</span>
                  <span className="flex-1 text-xs text-gray-500">
                    {c.lastUsedAt ? lastUsed(c.lastUsedAt) : "Waiting. Works for 24 hours"}
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => remove(c)}
                    aria-label={`Disconnect ${c.name ?? "new link"}`}
                    className="p-1 text-gray-400 hover:text-red-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={connect}
            className="inline-flex items-center gap-1 font-semibold text-gray-900 hover:underline cursor-pointer"
          >
            <Plus className="w-4 h-4" /> {count === 0 ? "Make a link" : "Connect another AI"}
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="px-4 pb-3 font-medium text-red-600">
          {error}
        </p>
      )}
    </section>
  );
}

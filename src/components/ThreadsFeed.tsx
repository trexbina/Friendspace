"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clock, Flame, MessageSquare, Newspaper, Plus, Search, Trophy, User } from "lucide-react";
import { formatRelativeTime } from "@/lib/constants";
import type { ContentGroup } from "@/lib/groups";
import { THREAD_SORTS, THREAD_TOPICS, ThreadSort, ThreadSummary } from "@/lib/threads";
import AiDraftNotice from "./AiDraftNotice";
import { groupPrivacy, LabelBadge, PageTitle, PrivacyBadge } from "./Badges";
import PersonLink from "./PersonLink";
import VoteButtons from "./VoteButtons";

export interface ThreadFilters {
  q: string;
  sort: ThreadSort;
  topic: string;
  mine: boolean;
}

const SORT_ICONS = { hot: Flame, new: Clock, top: Trophy } as const;

const NO_FILTERS: ThreadFilters = { q: "", sort: "hot", topic: "", mine: false };

/** The Threads page, or the threads of one group inside the group's page. */
export default function ThreadsFeed({
  initial = NO_FILTERS,
  group = null,
  signedIn,
}: {
  initial?: ThreadFilters;
  group?: ContentGroup | null;
  signedIn: boolean;
}) {
  const router = useRouter();
  const [filters, setFilters] = useState(initial);
  const [items, setItems] = useState<ThreadSummary[]>([]);
  const [more, setMore] = useState(false);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const latest = useRef(0);
  const groupId = group?.id;

  const load = useCallback(async (f: ThreadFilters, nextPage: number) => {
    const request = ++latest.current;
    setLoading(true);
    setError("");
    const params = new URLSearchParams({
      ...(f.q.trim() && { q: f.q.trim() }),
      ...(f.sort !== "hot" && { sort: f.sort }),
      ...(f.topic && { topic: f.topic }),
      ...(f.mine && { mine: "1" }),
    });
    // Keeps the search in the address, so Back from a thread returns to it.
    // Only when it changed: replacing it can cancel a page change that just began.
    const search = params.size ? `?${params}` : "";
    if (groupId !== undefined) params.set("group", String(groupId));
    else if (window.location.search !== search) {
      window.history.replaceState(null, "", `/threads${search}`);
    }
    if (nextPage > 0) params.set("page", String(nextPage));
    try {
      const res = await fetch(`/api/threads?${params}`, { cache: "no-store" });
      const data = await res.json();
      if (request !== latest.current) return;
      if (!data.success) throw new Error();
      const found: ThreadSummary[] = data.items;
      setItems((prev) =>
        nextPage === 0
          ? found
          : [...prev, ...found.filter((t) => !prev.some((p) => p.id === t.id))]
      );
      setMore(data.more);
      setPage(nextPage);
    } catch {
      if (request === latest.current) setError("Could not load threads. Please try again.");
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }, [groupId]);

  // The search in the top bar can open this page again with other words.
  useEffect(() => setFilters(initial), [initial]);

  useEffect(() => {
    const timer = setTimeout(() => load(filters, 0), 200);
    return () => clearTimeout(timer);
  }, [filters, load]);

  const set = (patch: Partial<ThreadFilters>) => setFilters((prev) => ({ ...prev, ...patch }));
  const filtered = Boolean(filters.q.trim() || filters.topic || filters.mine);
  const chip = (active: boolean) =>
    `shrink-0 inline-flex items-center gap-1.5 h-9 px-4 rounded-full border text-sm font-semibold cursor-pointer ${
      active
        ? "border-gray-900 bg-gray-900 text-white"
        : "border-gray-200 bg-white text-gray-700 hover:border-gray-400"
    }`;
  const newThread = group && signedIn && !group.can.includes("threads") ? null : (
    <Link
      href={!signedIn ? "/" : group ? `/threads/new?group=${group.id}` : "/threads/new"}
      className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full text-white font-bold text-sm shadow-md hover:opacity-90 shrink-0"
      style={{ backgroundColor: "var(--theme-color)" }}
    >
      {signedIn && <Plus className="w-4 h-4" />}
      {signedIn ? "New thread" : "Log in to post"}
    </Link>
  );

  return (
    <div className={group ? "" : "max-w-[2200px] mx-auto px-4 sm:px-6 lg:px-10 py-8 pb-16"}>
      {!group && <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-5">
        <PageTitle icon={Newspaper} title="Threads">
          Read, write and talk about anything. Upvote what you like.
        </PageTitle>
        {newThread}
      </header>}
      {!group && signedIn && (
        <AiDraftNotice
          target="thread"
          paused={false}
          onOpen={() => router.push("/threads/new?ai=1")}
        />
      )}

      <div className={`flex flex-wrap items-center gap-3 ${group ? "" : "mt-7"}`}>
      <div className="relative flex-1 min-w-[220px]">
        <Search className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          aria-label="Search threads"
          placeholder="Search threads, words or people"
          value={filters.q}
          onChange={(e) => set({ q: e.target.value })}
          className="w-full h-12 pl-12 pr-4 rounded-full border border-gray-200 bg-white text-base text-gray-900 shadow-sm outline-none focus:border-[var(--theme-color)]"
        />
      </div>
        {group && newThread}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {THREAD_SORTS.map((s) => {
          const Icon = SORT_ICONS[s.value];
          return (
          <button
            key={s.value}
            type="button"
            aria-pressed={filters.sort === s.value}
            onClick={() => set({ sort: s.value })}
            className={chip(filters.sort === s.value)}
          >
            <Icon className="w-4 h-4" />
            {s.label}
          </button>
          );
        })}
        <select
          aria-label="Topic"
          value={filters.topic}
          onChange={(e) => set({ topic: e.target.value })}
          className="ml-auto h-9 px-3 rounded-full border border-gray-200 bg-white text-sm font-semibold text-gray-700 cursor-pointer outline-none focus:border-[var(--theme-color)]"
        >
          <option value="">All topics</option>
          {THREAD_TOPICS.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        {signedIn && (
          <button
            type="button"
            aria-pressed={filters.mine}
            onClick={() => set({ mine: !filters.mine })}
            className={chip(filters.mine)}
          >
            <User className="w-4 h-4" />
            My threads
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-5 text-sm font-medium text-red-600">
          {error}
        </p>
      )}

      {loading && items.length === 0 ? (
        <div className="mt-5 space-y-3" aria-label="Loading">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-[136px] rounded-2xl bg-gray-200/70 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 && !error ? (
        <div className="mt-5 fs-card rounded-3xl px-6 py-14 text-center">
          <Newspaper className="w-10 h-10 mx-auto mb-3 text-[var(--theme-color)]" />
          <h2 className="text-xl font-bold text-gray-900">
            {filtered ? "No threads found" : "Start the first thread"}
          </h2>
          <p className="mt-2 mb-6 text-sm text-gray-600">
            {filtered
              ? "Try other words or another topic."
              : "Tell a story, ask a question or share your pictures."}
          </p>
          {filtered ? (
            <button
              type="button"
              onClick={() => set({ q: "", topic: "", mine: false })}
              className={chip(false)}
            >
              Show all threads
            </button>
          ) : (
            newThread
          )}
        </div>
      ) : (
        <ul className={`mt-5 space-y-3 transition-opacity ${loading ? "opacity-60" : ""}`}>
          {items.map((t) => (
            <li
              key={t.id}
              className="relative flex gap-3 sm:gap-4 p-3 sm:p-5 rounded-2xl border border-gray-200 bg-white shadow-sm hover:border-gray-300 hover:shadow-lg motion-safe:hover:-translate-y-0.5 transition duration-200"
            >
              <div className="self-start">
                <VoteButtons
                  // A new vote count from the server resets the buttons.
                  key={`${t.votes.up}:${t.votes.down}:${t.myVote}`}
                  url={`/api/threads/${t.id}/vote`}
                  votes={t.votes}
                  myVote={t.myVote}
                  signedIn={signedIn}
                  group={t.group}
                  vertical
                />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-500">
                  <PersonLink
                    person={t.author}
                    signedIn={signedIn}
                    size="w-7 h-7"
                    className="relative z-10 text-sm font-semibold text-gray-800"
                  />
                  <span>{formatRelativeTime(t.createdAt)}</span>
                  <LabelBadge label={t.topic} />
                  {!group && t.group && (
                    <PrivacyBadge privacy={groupPrivacy(t.group)}>{t.group.name}</PrivacyBadge>
                  )}
                </div>
                <h2 className="mt-2 text-lg sm:text-2xl font-bold leading-snug text-gray-900 line-clamp-2 break-words">
                  {/* Covers the card, so pressing anywhere opens the thread. */}
                  <Link href={`/threads/${t.id}`} className="after:absolute after:inset-0">
                    {t.title}
                  </Link>
                </h2>
                {t.excerpt && (
                  <p className="mt-1.5 text-sm sm:text-base sm:leading-7 text-gray-600 line-clamp-2 break-words">{t.excerpt}</p>
                )}
                <div className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-gray-600">
                  <MessageSquare className="w-4 h-4 text-[var(--theme-color)]" />
                  {t.commentsCount} {t.commentsCount === 1 ? "comment" : "comments"}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {more && (
        <div className="mt-6 text-center">
          <button type="button" disabled={loading} onClick={() => load(filters, page + 1)} className={chip(false)}>
            {loading ? "Loading..." : "Show more"}
          </button>
        </div>
      )}
    </div>
  );
}

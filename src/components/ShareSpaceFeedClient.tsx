"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LayoutGrid, MessageSquare, Paperclip, Plus, Search, Sparkles, User } from "lucide-react";
import {
  DEFAULT_SHARE_DESIGN,
  SHARE_SPACE_CATEGORIES,
  isDarkColor,
  shareFontClass,
  shareSurface,
} from "@/lib/sharespace";
import { type ContentGroup, talkBlock } from "@/lib/groups";
import { plainShareText } from "@/lib/share-text";
import type { SerializedShareSpace } from "@/lib/sharespace-server";
import { SHARE_SPACE_TEMPLATES } from "@/lib/sharespace-templates";
import { ShareBanner, ShareEmblem } from "./ShareEmblem";
import { LabelBadge, PageTitle, PRIVACY, PrivacyBadge, sharePrivacy } from "./Badges";
import AiDraftNotice from "./AiDraftNotice";
import { ArrowUp } from "@/components/animate-ui/icons/arrow-up";
import { formatRelativeTime } from "@/lib/constants";

interface ShareSpaceFeedClientProps {
  currentUserId: number | null;
  /** Shows only the pages of this group, inside the group's page. */
  group?: ContentGroup | null;
}

export default function ShareSpaceFeedClient({
  currentUserId,
  group = null,
}: ShareSpaceFeedClientProps) {
  const router = useRouter();
  const [items, setItems] = useState<SerializedShareSpace[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "public" | "friends" | "mine">("all");
  const [sort, setSort] = useState<"top" | "newest">("top");
  const [category, setCategory] = useState<string>("All");
  const [search, setSearch] = useState("");
  const [hoveredUpvote, setHoveredUpvote] = useState<number | null>(null);
  const groupId = group?.id;
  const canCreate = !group || group.can.includes("spaces");
  const newHref = group ? `/sharespace/new?group=${group.id}` : "/sharespace/new";

  const loadFeed = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        filter: currentUserId ? filter : "public",
        sort,
        category,
        ...(search.trim() ? { q: search.trim() } : {}),
        ...(groupId === undefined ? {} : { group: String(groupId) }),
      });
      const res = await fetch(`/api/sharespace?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (data.success) setItems(data.items || []);
    } finally {
      setLoading(false);
    }
  }, [currentUserId, filter, sort, category, search, groupId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadFeed();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadFeed]);

  const toggleUpvote = async ({ id, group: itemGroup }: SerializedShareSpace, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!currentUserId) {
      router.push("/");
      return;
    }
    if (itemGroup && talkBlock(itemGroup)) {
      if (!itemGroup.isMember) router.push(`/groups/${itemGroup.id}`);
      return;
    }
    const res = await fetch(`/api/sharespace/${id}/upvote`, { method: "POST" });
    const data = await res.json();
    if (data.success) {
      setItems((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                upvoted: data.upvoted,
                upvotesCount: data.upvotesCount,
              }
            : item
        )
      );
    }
  };

  const filters: Array<{ id: typeof filter; label: string; Icon: typeof User }> = [
    { id: "all", label: "All", Icon: LayoutGrid },
    { id: "public", label: "Public", Icon: PRIVACY.public.Icon },
    ...(currentUserId
      ? [
          { id: "friends" as const, label: "Friends", Icon: PRIVACY.friends.Icon },
          { id: "mine" as const, label: "Mine", Icon: User },
        ]
      : []),
  ];
  const isFiltered = Boolean(search.trim()) || category !== "All" || filter !== "all";
  const selectClass =
    "h-10 px-3 rounded-xl border border-gray-200 bg-white text-sm font-medium text-gray-700 outline-none focus:border-[var(--theme-color)]";

  return (
    <div className={group ? "" : "max-w-[1320px] mx-auto px-4 sm:px-8 py-8 pb-16"}>
      {!group && <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-5">
        <PageTitle icon={Sparkles} title="Share Space">
          Give your idea its own page. Add photos, videos and files, then choose who sees it.
        </PageTitle>
        {currentUserId ? (
          <Link
            href="/sharespace/new"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full text-white font-bold text-sm shadow-md hover:opacity-90 shrink-0"
            style={{ backgroundColor: "var(--theme-color)" }}
          >
            <Plus className="w-4 h-4" />
            Create Share Space
          </Link>
        ) : (
          <Link
            href="/"
            className="inline-flex items-center justify-center px-6 py-3 rounded-full text-white font-bold text-sm shadow-md hover:opacity-90 shrink-0"
            style={{ backgroundColor: "var(--theme-color)" }}
          >
            Log in to publish
          </Link>
        )}
      </header>}

      {!group && currentUserId && <AiDraftNotice paused={false} onOpen={() => router.push("/sharespace/new?ai=1")} />}

      <div className={`flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${group ? "" : "mt-7"}`}>
        {!group && <div className="inline-flex self-start p-1 rounded-xl bg-white border border-gray-200">
          {filters.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-4 h-8 rounded-lg text-sm font-semibold cursor-pointer transition ${
                filter === f.id
                  ? "text-white"
                  : f.id === "public"
                    ? PRIVACY.public.text
                    : "text-gray-600 hover:text-gray-900"
              }`}
              style={filter === f.id ? { backgroundColor: "var(--theme-color)" } : undefined}
            >
              <f.Icon className="w-4 h-4 max-sm:hidden" />
              {f.label}
            </button>
          ))}
        </div>}

        <div className={`flex flex-wrap items-center gap-2 ${group ? "flex-1" : ""}`}>
          <select
            aria-label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className={selectClass}
          >
            <option value="All">All categories</option>
            {SHARE_SPACE_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select
            aria-label="Sort"
            value={sort}
            onChange={(e) => setSort(e.target.value as "top" | "newest")}
            className={selectClass}
          >
            <option value="top">Most upvoted</option>
            <option value="newest">Newest</option>
          </select>
          <div className="relative flex-1 min-w-[200px] lg:w-[260px]">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Search Share Spaces"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ideas"
              className={`${selectClass} w-full pl-9`}
            />
          </div>
          {canCreate && group && (
            <Link
              href={newHref}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full text-white font-bold text-sm shadow-md hover:opacity-90 shrink-0"
              style={{ backgroundColor: "var(--theme-color)" }}
            >
              <Plus className="w-4 h-4" />
              Create Share Space
            </Link>
          )}
        </div>
      </div>

      {loading && items.length === 0 ? (
        <div className="mt-6 grid sm:grid-cols-2 xl:grid-cols-3 gap-6" aria-label="Loading">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-[360px] rounded-3xl bg-gray-200/70 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="mt-6 fs-card rounded-3xl px-6 py-14 text-center">
          <Sparkles className="w-10 h-10 mx-auto mb-3 text-[var(--theme-color)]" />
          <h2 className="text-xl font-bold text-gray-900">
            {isFiltered
              ? "Nothing matches this filter"
              : !canCreate
              ? "No Share Spaces yet"
              : "Be the first to share an idea"}
          </h2>
          <p className="mt-2 text-sm text-gray-600">
            {isFiltered
              ? "Try another category or clear the search."
              : !canCreate
              ? "Pages that members add will show up here."
              : "Start from a template, then change anything you like."}
          </p>
          {isFiltered ? (
            <button
              type="button"
              onClick={() => {
                setFilter("all");
                setCategory("All");
                setSearch("");
              }}
              className="mt-5 px-5 py-2.5 rounded-full border border-gray-300 text-sm font-semibold text-gray-800 hover:bg-gray-50 cursor-pointer"
            >
              Show everything
            </button>
          ) : (
            currentUserId && canCreate && (
              <div className="mt-7 max-w-[900px] mx-auto grid grid-cols-2 lg:grid-cols-4 gap-4">
                {SHARE_SPACE_TEMPLATES.map((t) => (
                  <Link
                    key={t.id}
                    href={`${newHref}${group ? "&" : "?"}template=${t.id}`}
                    className="rounded-2xl border border-gray-200 overflow-hidden text-left hover:border-gray-400 hover:shadow-md transition"
                  >
                    <div className="h-20">
                      <ShareBanner
                        image={null}
                        design={{ ...DEFAULT_SHARE_DESIGN, ...t.design }}
                      />
                    </div>
                    <div className="p-3.5">
                      <div className="text-sm font-bold text-gray-900">{t.label}</div>
                      <div className="text-xs text-gray-500 mt-0.5">{t.hint}</div>
                    </div>
                  </Link>
                ))}
              </div>
            )
          )}
        </div>
      ) : (
        <div
          className={`mt-6 grid sm:grid-cols-2 xl:grid-cols-3 gap-6 transition-opacity ${
            loading ? "opacity-60" : ""
          }`}
        >
          {items.map((item) => {
            const { design } = item;
            const surface = shareSurface(design);
            const muted = surface.dark ? "text-slate-400" : "text-gray-500";
            const firstImage = item.attachments.find((a) => a.kind === "image");
            const privacy = sharePrivacy(item);

            return (
              <article
                key={item.id}
                className={`relative flex flex-col overflow-hidden border shadow-sm hover:shadow-xl motion-safe:hover:-translate-y-0.5 transition duration-200 ${
                  design.corners === "square" ? "rounded-md" : "rounded-3xl"
                } ${
                  surface.dark
                    ? "text-slate-100 border-slate-700"
                    : "text-gray-900 border-gray-200"
                }`}
                style={surface.style}
              >
                <div className="relative h-40 shrink-0">
                  <ShareBanner
                    image={item.bannerImage ?? firstImage?.filePath ?? null}
                    design={design}
                  />
                  <span className="absolute top-3 inset-x-3 flex justify-between gap-2">
                    <PrivacyBadge privacy={privacy}>
                      {!group && item.group
                        ? item.group.name
                        : { public: "Public", friends: "Friends", private: "Private" }[privacy]}
                    </PrivacyBadge>
                    <span className="shrink-0">
                      <LabelBadge label={item.category} />
                    </span>
                  </span>
                </div>

                <div className="flex-1 flex flex-col px-5 pb-5">
                  <div className="relative z-10 -mt-7">
                    <ShareEmblem
                      emblemImage={item.emblemImage}
                      emblemIcon={design.emblemIcon}
                      accentColor={design.accentColor}
                      title={item.title}
                      size="md"
                    />
                  </div>

                  <h2
                    className={`mt-3 text-lg font-bold leading-snug line-clamp-2 break-words ${shareFontClass(
                      design.fontStyle
                    )}`}
                  >
                    {/* Covers the card, so clicking anywhere opens the page. */}
                    <Link
                      href={`/sharespace/${item.id}`}
                      className="after:absolute after:inset-0 hover:underline"
                    >
                      {item.title}
                    </Link>
                  </h2>
                  {item.tagline && (
                    <p
                      className="mt-1 text-sm font-semibold line-clamp-1"
                      style={{ color: design.accentColor }}
                    >
                      {item.tagline}
                    </p>
                  )}
                  <p
                    className={`mt-2 mb-5 text-sm leading-6 line-clamp-3 ${
                      surface.dark ? "text-slate-300" : "text-gray-600"
                    }`}
                  >
                    {plainShareText(item.description)}
                  </p>

                  <div className="mt-auto flex items-center justify-between gap-3">
                    <Link
                      href={currentUserId === null ? "/" : `/profile/${item.author.id}`}
                      className="relative z-10 flex items-center gap-2.5 min-w-0 group"
                    >
                      <img
                        src={item.author.avatarUrl}
                        alt=""
                        className="w-8 h-8 rounded-full object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate group-hover:underline">
                          {item.author.fullName}
                        </div>
                        <div className={`text-xs truncate ${muted}`}>
                          {formatRelativeTime(item.createdAt)}
                        </div>
                      </div>
                    </Link>

                    <div className={`flex items-center gap-3 text-xs font-medium shrink-0 ${muted}`}>
                      {item.attachments.length > 0 && (
                        <span className="inline-flex items-center gap-1" title="Files">
                          <Paperclip className="w-3.5 h-3.5" />
                          {item.attachments.length}
                        </span>
                      )}
                      {item.allowComments && (
                        <span className="inline-flex items-center gap-1" title="Comments">
                          <MessageSquare className="w-3.5 h-3.5" />
                          {item.commentsCount}
                        </span>
                      )}
                      <button
                        type="button"
                        aria-label={item.upvoted ? "Remove upvote" : "Upvote"}
                        aria-pressed={item.upvoted}
                        onClick={(e) => toggleUpvote(item, e)}
                        onMouseEnter={() => setHoveredUpvote(item.id)}
                        onMouseLeave={() => setHoveredUpvote(null)}
                        className="relative z-10 inline-flex items-center gap-1 px-3 h-8 rounded-full border text-xs font-bold cursor-pointer"
                        style={
                          item.upvoted
                            ? {
                                backgroundColor: design.accentColor,
                                borderColor: design.accentColor,
                                color: isDarkColor(design.accentColor) ? "#fff" : "#111827",
                              }
                            : { borderColor: "currentColor" }
                        }
                      >
                        <ArrowUp size={14} animate={hoveredUpvote === item.id} />
                        {item.upvotesCount}
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

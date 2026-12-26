"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FileSpreadsheet,
  FileText,
  Film,
  Globe,
  Image as ImageIcon,
  Lock,
  MessageSquare,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import {
  DEFAULT_SHARE_DESIGN,
  SHARE_BANNER_PRESETS,
  SHARE_SPACE_CATEGORIES,
  SHARE_SPACE_MAX_BYTES,
  ShareEmblemIcon,
  ShareFontStyle,
  ShareLayoutStyle,
  ShareSpaceDesign,
  ShareSpaceSection,
  ShareSurfaceStyle,
  ShareVisibility,
  formatBytes,
  getBannerGradientCss,
} from "@/lib/sharespace";
import type { SerializedShareSpace } from "@/lib/sharespace-server";
import { ShareEmblem } from "./ShareEmblem";
import { ArrowUp } from "@/components/animate-ui/icons/arrow-up";
import { Sparkles } from "@/components/animate-ui/icons/sparkles";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { formatRelativeTime } from "@/lib/constants";
import { sendForm } from "@/lib/upload-client";

interface ShareSpaceFeedClientProps {
  currentUserId: number | null;
}

export default function ShareSpaceFeedClient({
  currentUserId,
}: ShareSpaceFeedClientProps) {
  const router = useRouter();
  const [items, setItems] = useState<SerializedShareSpace[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "public" | "friends" | "mine">("all");
  const [sort, setSort] = useState<"top" | "newest">("top");
  const [category, setCategory] = useState<string>("All");
  const [search, setSearch] = useState("");
  const [hoveredUpvote, setHoveredUpvote] = useState<number | null>(null);

  // Create Share Space Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [tagline, setTagline] = useState("");
  const [newCategory, setNewCategory] = useState<string>("Idea");
  const [description, setDescription] = useState("");
  const [sections, setSections] = useState<ShareSpaceSection[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [emblemFile, setEmblemFile] = useState<File | null>(null);
  const [emblemPreview, setEmblemPreview] = useState<string | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);
  const [design, setDesign] = useState<ShareSpaceDesign>(DEFAULT_SHARE_DESIGN);
  const [visibility, setVisibility] = useState<ShareVisibility>("public");
  const [allowComments, setAllowComments] = useState(true);
  const [allowDownloads, setAllowDownloads] = useState(true);
  const [showAuthor, setShowAuthor] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const loadFeed = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        filter: currentUserId ? filter : "public",
        sort,
        category,
        ...(search.trim() ? { q: search.trim() } : {}),
      });
      const res = await fetch(`/api/sharespace?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (data.success) setItems(data.items || []);
    } finally {
      setLoading(false);
    }
  }, [currentUserId, filter, sort, category, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadFeed();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadFeed]);

  const totalPendingBytes =
    files.reduce((sum, f) => sum + f.size, 0) +
    (emblemFile?.size || 0) +
    (bannerFile?.size || 0);
  const usagePct = Math.min(100, (totalPendingBytes / SHARE_SPACE_MAX_BYTES) * 100);
  const overLimit = totalPendingBytes > SHARE_SPACE_MAX_BYTES;

  const handleAddFiles = (incoming: FileList | null) => {
    if (!incoming) return;
    setFormError("");
    const nextList = [...files, ...Array.from(incoming)];
    const nextTotal =
      nextList.reduce((sum, f) => sum + f.size, 0) +
      (emblemFile?.size || 0) +
      (bannerFile?.size || 0);
    if (nextTotal > SHARE_SPACE_MAX_BYTES) {
      setFormError(
        `Those files bring the thread to ${formatBytes(
          nextTotal
        )}, exceeding the 100 MB limit.`
      );
      return;
    }
    setFiles(nextList);
  };

  const handleSelectEmblem = (file: File | null) => {
    if (emblemPreview) URL.revokeObjectURL(emblemPreview);
    if (!file) {
      setEmblemFile(null);
      setEmblemPreview(null);
      return;
    }
    setEmblemFile(file);
    setEmblemPreview(URL.createObjectURL(file));
  };

  const handleSelectBanner = (file: File | null) => {
    if (bannerPreview) URL.revokeObjectURL(bannerPreview);
    if (!file) {
      setBannerFile(null);
      setBannerPreview(null);
      return;
    }
    setBannerFile(file);
    setBannerPreview(URL.createObjectURL(file));
  };

  const resetForm = () => {
    setTitle("");
    setTagline("");
    setNewCategory("Idea");
    setDescription("");
    setSections([]);
    setFiles([]);
    handleSelectEmblem(null);
    handleSelectBanner(null);
    setDesign(DEFAULT_SHARE_DESIGN);
    setVisibility("public");
    setAllowComments(true);
    setAllowDownloads(true);
    setShowAuthor(true);
    setFormError("");
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    if (overLimit) {
      setFormError("Total files exceed the 100 MB thread limit.");
      return;
    }
    if (!title.trim() || !description.trim()) {
      setFormError("Title and description are required.");
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("title", title.trim());
      fd.append("tagline", tagline.trim());
      fd.append("category", newCategory);
      fd.append("description", description.trim());
      if (sections.length > 0) {
        fd.append("sections", JSON.stringify(sections));
      }
      fd.append("visibility", visibility);
      fd.append("allowComments", String(allowComments));
      fd.append("allowDownloads", String(allowDownloads));
      fd.append("showAuthor", String(showAuthor));
      fd.append("design", JSON.stringify(design));
      if (emblemFile) fd.append("emblemImage", emblemFile);
      if (bannerFile) fd.append("bannerImage", bannerFile);
      for (const f of files) {
        fd.append("files", f);
      }

      const res = await sendForm("/api/sharespace", fd, {
        emblemImage: "sharespace-design",
        bannerImage: "sharespace-design",
        files: "sharespace-files",
      });
      const data = await res.json();
      if (data.success && data.item) {
        setCreateOpen(false);
        resetForm();
        router.push(`/sharespace/${data.item.id}`);
      } else {
        setFormError(data.error || "Could not publish Share Space.");
      }
    } catch {
      setFormError("Network error while publishing.");
    } finally {
      setSubmitting(false);
    }
  };

  const toggleUpvote = async (id: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!currentUserId) {
      router.push("/");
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

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-8 py-8 space-y-8">
      {/* Header Banner */}
      <section className="fs-card rounded-[28px] overflow-hidden">
        <div
          className="px-7 py-8 sm:px-10 flex flex-col md:flex-row md:items-center justify-between gap-6 text-white"
          style={{
            background: `linear-gradient(120deg, color-mix(in srgb, var(--theme-color) 75%, #90fff9), var(--theme-color))`,
          }}
        >
          <div className="space-y-2 max-w-[680px]">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur text-xs font-semibold">
              <Sparkles size={14} animateOnHover />
              Public Ideas &amp; Mini-Sites · Max 100 MB per Thread
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              Share Space
            </h1>
            <p className="text-white/90 text-sm sm:text-base leading-relaxed">
              Publish ideas with descriptions, images, videos, PDFs, and spreadsheets.
              Customize each thread&apos;s own emblem, banner, and layout like a personal
              website, choose who sees it, and collect community upvotes.
            </p>
          </div>

          {currentUserId ? (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-white font-bold text-sm shadow-lg hover:scale-[1.02] transition cursor-pointer shrink-0"
              style={{ color: "var(--theme-color)" }}
            >
              <Plus className="w-4 h-4" />
              Create Share Idea
            </button>
          ) : (
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-white font-bold text-sm shadow-lg hover:scale-[1.02] transition shrink-0 text-[#2b7ddb]"
            >
              Login to Publish
            </Link>
          )}
        </div>

        {/* Filter & Search Bar */}
        <div className="p-5 sm:px-8 bg-white flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-t border-gray-100">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "all", label: "All Feed" },
                { id: "public", label: "Public" },
                ...(currentUserId
                  ? [
                      { id: "friends", label: "Only Friends" },
                      { id: "mine", label: "My Spaces" },
                    ]
                  : []),
              ] as Array<{ id: typeof filter; label: string }>
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                  filter === f.id
                    ? "text-white shadow-sm"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
                style={
                  filter === f.id
                    ? { backgroundColor: "var(--theme-color)" }
                    : undefined
                }
              >
                {f.label}
              </button>
            ))}

            <span className="mx-1 text-gray-300 hidden sm:inline">|</span>

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-1.5 rounded-full border border-gray-200 text-xs font-semibold text-gray-700 bg-white outline-none"
            >
              <option value="All">All Categories</option>
              {SHARE_SPACE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as "top" | "newest")}
              className="px-3 py-1.5 rounded-full border border-gray-200 text-xs font-semibold text-gray-700 bg-white outline-none"
            >
              <option value="top">Top Upvoted</option>
              <option value="newest">Newest</option>
            </select>
          </div>

          <div className="relative w-full lg:w-[260px]">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Share Spaces..."
              className="w-full pl-9 pr-3 py-1.5 rounded-full border border-gray-200 text-sm outline-none focus:border-[var(--theme-color)]"
            />
          </div>
        </div>
      </section>

      {/* Feed Grid */}
      {loading ? (
        <div className="fs-card rounded-[24px] p-16 text-center text-gray-500">
          Loading Share Spaces...
        </div>
      ) : items.length === 0 ? (
        <div className="fs-card rounded-[24px] p-16 text-center space-y-3">
          <p className="text-lg font-semibold text-gray-700">
            No Share Spaces match your filter yet.
          </p>
          <p className="text-sm text-gray-500">
            Create a Share Idea with your own custom website look, media, PDFs, or sheets!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-12">
          {items.map((item) => {
            const imgCount = item.attachments.filter((a) => a.kind === "image").length;
            const vidCount = item.attachments.filter((a) => a.kind === "video").length;
            const pdfCount = item.attachments.filter((a) => a.kind === "pdf").length;
            const sheetCount = item.attachments.filter((a) => a.kind === "sheet").length;
            const firstImage = item.attachments.find((a) => a.kind === "image");

            const isDark = item.design.surfaceStyle === "dark-studio";

            return (
              <article
                key={item.id}
                className={`rounded-[26px] overflow-hidden border shadow-md hover:shadow-xl transition flex flex-col ${
                  isDark
                    ? "bg-slate-900 text-slate-100 border-slate-700"
                    : "bg-white text-gray-900 border-gray-200/80"
                }`}
                style={
                  !isDark && item.design.surfaceStyle === "soft-tint"
                    ? { backgroundColor: item.design.backgroundColor || "#f8fafc" }
                    : undefined
                }
              >
                {/* Thread Mini-Website Banner */}
                <Link href={`/sharespace/${item.id}`} className="block relative h-32">
                  {item.bannerImage ? (
                    <img
                      src={item.bannerImage}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div
                      className="w-full h-full"
                      style={{
                        background: getBannerGradientCss(item.design.bannerPreset),
                      }}
                    />
                  )}
                  <div className="absolute top-3 right-3 flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur text-white text-[11px] font-semibold capitalize">
                      {item.visibility === "public" ? (
                        <Globe className="w-3 h-3" />
                      ) : item.visibility === "friends" ? (
                        <Users className="w-3 h-3" />
                      ) : (
                        <Lock className="w-3 h-3" />
                      )}
                      {item.visibility === "friends" ? "Friends Only" : item.visibility}
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-white/90 text-gray-800 text-[11px] font-bold">
                      {item.category}
                    </span>
                  </div>
                </Link>

                {/* Body */}
                <div className="p-6 pt-0 flex-1 flex flex-col">
                  <div className="-mt-7 flex items-end justify-between gap-3 mb-3 relative z-10">
                    <Link href={`/sharespace/${item.id}`}>
                      <ShareEmblem
                        emblemImage={item.emblemImage}
                        emblemIcon={item.design.emblemIcon}
                        accentColor={item.design.accentColor}
                        title={item.title}
                        size="md"
                      />
                    </Link>

                    <button
                      type="button"
                      onClick={(e) => toggleUpvote(item.id, e)}
                      onMouseEnter={() => setHoveredUpvote(item.id)}
                      onMouseLeave={() => setHoveredUpvote(null)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer shadow-sm"
                      style={
                        item.upvoted
                          ? {
                              backgroundColor: item.design.accentColor,
                              borderColor: item.design.accentColor,
                              color: "#fff",
                            }
                          : {
                              backgroundColor: isDark ? "#1e293b" : "#fff",
                              borderColor: isDark ? "#334155" : "#e2e8f0",
                              color: item.design.accentColor,
                            }
                      }
                    >
                      <ArrowUp size={15} animate={hoveredUpvote === item.id} />
                      <span>{item.upvotesCount}</span>
                    </button>
                  </div>

                  <Link href={`/sharespace/${item.id}`} className="group space-y-1.5">
                    <h2
                      className={`text-xl font-bold leading-snug group-hover:underline ${
                        item.design.fontStyle === "serif"
                          ? "font-serif"
                          : item.design.fontStyle === "mono"
                          ? "font-mono"
                          : ""
                      }`}
                    >
                      {item.title}
                    </h2>
                    {item.tagline && (
                      <p
                        className="text-xs font-semibold"
                        style={{ color: item.design.accentColor }}
                      >
                        {item.tagline}
                      </p>
                    )}
                  </Link>

                  <p
                    className={`mt-2.5 text-sm line-clamp-3 leading-relaxed whitespace-pre-line ${
                      isDark ? "text-slate-300" : "text-gray-600"
                    }`}
                  >
                    {item.description}
                  </p>

                  {firstImage && (
                    <Link
                      href={`/sharespace/${item.id}`}
                      className="mt-3 block overflow-hidden rounded-xl border border-black/10"
                    >
                      <img
                        src={firstImage.filePath}
                        alt={firstImage.originalName}
                        className="w-full h-40 object-cover hover:scale-[1.02] transition"
                      />
                    </Link>
                  )}

                  {/* Attachment & Sections Summary Badges */}
                  {(item.attachments.length > 0 || item.sections.length > 0) && (
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      {item.sections.length > 0 && (
                        <Badge variant="secondary" className="gap-1">
                          {1 + item.sections.length} Sections
                        </Badge>
                      )}
                      {imgCount > 0 && (
                        <Badge variant="secondary" className="gap-1">
                          <ImageIcon className="w-3 h-3" /> {imgCount} Image{imgCount > 1 ? "s" : ""}
                        </Badge>
                      )}
                      {vidCount > 0 && (
                        <Badge variant="secondary" className="gap-1">
                          <Film className="w-3 h-3" /> {vidCount} Video{vidCount > 1 ? "s" : ""}
                        </Badge>
                      )}
                      {pdfCount > 0 && (
                        <Badge variant="secondary" className="gap-1 text-red-700 bg-red-50">
                          <FileText className="w-3 h-3" /> {pdfCount} PDF
                        </Badge>
                      )}
                      {sheetCount > 0 && (
                        <Badge variant="secondary" className="gap-1 text-emerald-700 bg-emerald-50">
                          <FileSpreadsheet className="w-3 h-3" /> {sheetCount} Sheet
                        </Badge>
                      )}
                      <span className="text-[11px] text-gray-400 ml-auto">
                        {formatBytes(item.totalBytes)} / 100 MB
                      </span>
                    </div>
                  )}

                  {/* Footer */}
                  <div
                    className={`mt-auto pt-4 mt-4 border-t flex items-center justify-between gap-3 ${
                      isDark ? "border-slate-800" : "border-gray-100"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <img
                        src={item.author.avatarUrl}
                        alt={item.author.fullName}
                        className="w-7 h-7 rounded-full object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">
                          {item.author.fullName}
                        </div>
                        <div className="text-[11px] text-gray-400">
                          {formatRelativeTime(item.createdAt)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {item.allowComments && (
                        <span className="inline-flex items-center gap-1 text-xs text-gray-400">
                          <MessageSquare className="w-3.5 h-3.5" />
                          {item.commentsCount}
                        </span>
                      )}
                      <Link
                        href={`/sharespace/${item.id}`}
                        className="px-4 py-1.5 rounded-full text-xs font-bold text-white hover:opacity-90 transition"
                        style={{ backgroundColor: item.design.accentColor }}
                      >
                        Open Space →
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create Share Idea Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-[740px] max-h-[90vh] overflow-y-auto p-6 rounded-[24px]">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Sparkles size={20} animateOnHover />
              Create New Share Space
            </DialogTitle>
            <DialogDescription>
              Build a public or friends-only idea page with custom design, media, PDFs,
              and spreadsheets (up to 100 MB per thread).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreate} className="space-y-4 mt-2">
            {/* 100 MB Storage Meter */}
            <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-gray-600">Thread Storage Limit (100 MB max)</span>
                <span className={overLimit ? "text-red-600" : "text-gray-800"}>
                  {formatBytes(totalPendingBytes)} / 100 MB
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-gray-200 overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    overLimit ? "bg-red-500" : ""
                  }`}
                  style={{
                    width: `${usagePct}%`,
                    backgroundColor: overLimit ? undefined : design.accentColor,
                  }}
                />
              </div>
            </div>

            <Tabs defaultValue="content">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="content">1. Idea &amp; Files</TabsTrigger>
                <TabsTrigger value="design">2. Page Design</TabsTrigger>
                <TabsTrigger value="settings">3. Settings</TabsTrigger>
              </TabsList>

              {/* Tab 1: Content & Files */}
              <TabsContent value="content" className="space-y-3 pt-3">
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_150px] gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Title *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={140}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., Campus Carpool App Idea"
                      className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-sm outline-none focus:border-[var(--theme-color)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Category
                    </label>
                    <select
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm bg-white outline-none"
                    >
                      {SHARE_SPACE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Tagline / Website Subtitle
                  </label>
                  <input
                    type="text"
                    maxLength={160}
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    placeholder="Short one-line pitch for your Share Space"
                    className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-sm outline-none focus:border-[var(--theme-color)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Description *
                  </label>
                  <textarea
                    required
                    rows={5}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe your idea, architecture, goals, or notes..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm outline-none resize-y focus:border-[var(--theme-color)]"
                  />
                </div>

                {/* Optional Extra Idea Section Tabs */}
                <div className="space-y-2 p-3 rounded-xl bg-gray-50 border border-gray-200">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-gray-700">
                      Extra Idea Section Tabs ({sections.length})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setSections((prev) => [
                          ...prev,
                          {
                            id: `sec_${Date.now()}_${prev.length}`,
                            title: `Section ${prev.length + 2}`,
                            content: "",
                          },
                        ])
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold text-white cursor-pointer hover:opacity-90"
                      style={{ backgroundColor: design.accentColor }}
                    >
                      <Plus className="w-3 h-3" />
                      Add Tab
                    </button>
                  </div>
                  {sections.map((sec, idx) => (
                    <div
                      key={sec.id}
                      className="p-2.5 rounded-lg bg-white border border-gray-200 space-y-2"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          maxLength={60}
                          value={sec.title}
                          onChange={(e) => {
                            const copy = [...sections];
                            copy[idx] = { ...copy[idx], title: e.target.value };
                            setSections(copy);
                          }}
                          placeholder="Tab title (e.g., Roadmap, Pricing)"
                          className="flex-1 px-2.5 py-1 rounded border border-gray-300 text-xs font-semibold"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setSections((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-red-500 hover:text-red-700 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        value={sec.content}
                        onChange={(e) => {
                          const copy = [...sections];
                          copy[idx] = { ...copy[idx], content: e.target.value };
                          setSections(copy);
                        }}
                        placeholder="Details for this section tab..."
                        className="w-full px-2.5 py-1.5 rounded border border-gray-300 text-xs"
                      />
                    </div>
                  ))}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Attach Images, Videos, PDFs &amp; Sheets (.xlsx, .xls, .csv, .pdf, .mp4, etc.)
                  </label>
                  <label className="flex flex-col items-center justify-center p-4 rounded-xl border-2 border-dashed border-gray-300 hover:border-[var(--theme-color)] bg-gray-50/70 cursor-pointer transition">
                    <Upload className="w-5 h-5 text-gray-500 mb-1" />
                    <span className="text-xs font-semibold text-gray-700">
                      Click to add files (100 MB thread limit)
                    </span>
                    <input
                      type="file"
                      multiple
                      accept="image/*,video/*,.pdf,.csv,.xls,.xlsx,.ods,.doc,.docx,.ppt,.pptx,.txt,.md"
                      className="hidden"
                      onChange={(e) => {
                        handleAddFiles(e.target.files);
                        e.target.value = "";
                      }}
                    />
                  </label>

                  {files.length > 0 && (
                    <div className="mt-2.5 space-y-1.5 max-h-[160px] overflow-y-auto">
                      {files.map((f, idx) => (
                        <div
                          key={`${f.name}-${idx}`}
                          className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-gray-100 text-xs"
                        >
                          <span className="truncate font-medium text-gray-800">
                            {f.name}
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-gray-500">{formatBytes(f.size)}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setFiles((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="text-gray-500 hover:text-red-600 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </TabsContent>

              {/* Tab 2: Page Design */}
              <TabsContent value="design" className="space-y-4 pt-3">
                {/* Mini Live Preview */}
                <div className="rounded-2xl overflow-hidden border border-gray-200 shadow-sm">
                  <div
                    className="h-20 relative bg-cover bg-center"
                    style={{
                      backgroundImage: bannerPreview
                        ? `url("${bannerPreview}")`
                        : getBannerGradientCss(design.bannerPreset),
                    }}
                  />
                  <div
                    className={`p-4 pt-0 flex items-center gap-3 ${
                      design.surfaceStyle === "dark-studio"
                        ? "bg-slate-900 text-white"
                        : "bg-white text-gray-900"
                    }`}
                  >
                    <div className="-mt-6">
                      <ShareEmblem
                        emblemImage={emblemPreview}
                        emblemIcon={design.emblemIcon}
                        accentColor={design.accentColor}
                        title="Preview"
                        size="md"
                      />
                    </div>
                    <div className="pt-2 min-w-0">
                      <div className="font-bold text-sm truncate">
                        {title || "Your Share Space Title"}
                      </div>
                      <div
                        className="text-xs truncate"
                        style={{ color: design.accentColor }}
                      >
                        {tagline || "Custom mini-website appearance"}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Custom Icon / Emblem */}
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-gray-600">
                      Share Space Icon / Emblem
                    </label>
                    <div className="flex items-center gap-2">
                      <label className="px-3 py-1.5 rounded-full bg-gray-100 hover:bg-gray-200 text-xs font-semibold cursor-pointer">
                        Upload Icon Image
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            handleSelectEmblem(e.target.files?.[0] || null)
                          }
                        />
                      </label>
                      {emblemFile && (
                        <button
                          type="button"
                          onClick={() => handleSelectEmblem(null)}
                          className="text-xs text-red-600 hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          "sparkles",
                          "rocket",
                          "compass",
                          "layers",
                          "code",
                          "file",
                        ] as ShareEmblemIcon[]
                      ).map((ic) => (
                        <button
                          key={ic}
                          type="button"
                          onClick={() =>
                            setDesign((p) => ({ ...p, emblemIcon: ic }))
                          }
                          className={`px-2.5 py-1 rounded-full text-xs capitalize border cursor-pointer ${
                            design.emblemIcon === ic
                              ? "border-gray-900 bg-gray-900 text-white"
                              : "border-gray-200 text-gray-700"
                          }`}
                        >
                          {ic}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Custom Banner */}
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-gray-600">
                      Banner Cover
                    </label>
                    <div className="flex items-center gap-2">
                      <label className="px-3 py-1.5 rounded-full bg-gray-100 hover:bg-gray-200 text-xs font-semibold cursor-pointer">
                        Upload Banner
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            handleSelectBanner(e.target.files?.[0] || null)
                          }
                        />
                      </label>
                      {bannerFile && (
                        <button
                          type="button"
                          onClick={() => handleSelectBanner(null)}
                          className="text-xs text-red-600 hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {SHARE_BANNER_PRESETS.map((bp) => (
                        <button
                          key={bp.id}
                          type="button"
                          onClick={() =>
                            setDesign((p) => ({ ...p, bannerPreset: bp.id }))
                          }
                          className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                            design.bannerPreset === bp.id
                              ? "border-gray-900 scale-110"
                              : "border-white shadow"
                          }`}
                          style={{ background: bp.css }}
                          title={bp.label}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Accent Color
                    </label>
                    <input
                      type="color"
                      value={design.accentColor}
                      onChange={(e) =>
                        setDesign((p) => ({ ...p, accentColor: e.target.value }))
                      }
                      className="w-full h-9 rounded-lg border border-gray-300 cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Surface
                    </label>
                    <select
                      value={design.surfaceStyle}
                      onChange={(e) =>
                        setDesign((p) => ({
                          ...p,
                          surfaceStyle: e.target.value as ShareSurfaceStyle,
                        }))
                      }
                      className="w-full h-9 px-2 rounded-lg border border-gray-300 text-xs bg-white"
                    >
                      <option value="clean-light">Clean Light</option>
                      <option value="soft-tint">Soft Tint</option>
                      <option value="grid-paper">Grid Paper</option>
                      <option value="dark-studio">Dark Studio</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Layout
                    </label>
                    <select
                      value={design.layoutStyle}
                      onChange={(e) =>
                        setDesign((p) => ({
                          ...p,
                          layoutStyle: e.target.value as ShareLayoutStyle,
                        }))
                      }
                      className="w-full h-9 px-2 rounded-lg border border-gray-300 text-xs bg-white"
                    >
                      <option value="showcase">Showcase Website</option>
                      <option value="editorial">Editorial Article</option>
                      <option value="compact">Compact Thread</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Typography
                    </label>
                    <select
                      value={design.fontStyle}
                      onChange={(e) =>
                        setDesign((p) => ({
                          ...p,
                          fontStyle: e.target.value as ShareFontStyle,
                        }))
                      }
                      className="w-full h-9 px-2 rounded-lg border border-gray-300 text-xs bg-white"
                    >
                      <option value="modern">Modern Sans</option>
                      <option value="serif">Editorial Serif</option>
                      <option value="mono">Tech Mono</option>
                    </select>
                  </div>
                </div>
              </TabsContent>

              {/* Tab 3: Visibility & Settings */}
              <TabsContent value="settings" className="space-y-4 pt-3">
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-gray-600">
                    Who can see this Share Space?
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {(
                      [
                        {
                          value: "public",
                          title: "Public",
                          desc: "Anyone can view & upvote",
                          icon: <Globe className="w-4 h-4" />,
                        },
                        {
                          value: "friends",
                          title: "Only Friends",
                          desc: "Confirmed friends only",
                          icon: <Users className="w-4 h-4" />,
                        },
                        {
                          value: "private",
                          title: "Private Draft",
                          desc: "Visible only to you",
                          icon: <Lock className="w-4 h-4" />,
                        },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setVisibility(opt.value)}
                        className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                          visibility === opt.value
                            ? "border-[var(--theme-color)] bg-blue-50/60"
                            : "border-gray-200 hover:bg-gray-50"
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-bold text-xs text-gray-900">
                          {opt.icon}
                          {opt.title}
                        </div>
                        <div className="text-[11px] text-gray-500 mt-0.5">
                          {opt.desc}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between p-3 rounded-xl border border-gray-200">
                    <div>
                      <div className="text-sm font-semibold text-gray-900">
                        Enable Comments
                      </div>
                      <div className="text-xs text-gray-500">
                        Allow viewers to discuss and leave feedback
                      </div>
                    </div>
                    <Switch
                      checked={allowComments}
                      onCheckedChange={setAllowComments}
                    />
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl border border-gray-200">
                    <div>
                      <div className="text-sm font-semibold text-gray-900">
                        Allow File Downloads
                      </div>
                      <div className="text-xs text-gray-500">
                        Show download buttons on PDFs, sheets, and attachments
                      </div>
                    </div>
                    <Switch
                      checked={allowDownloads}
                      onCheckedChange={setAllowDownloads}
                    />
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl border border-gray-200">
                    <div>
                      <div className="text-sm font-semibold text-gray-900">
                        Show Author Profile
                      </div>
                      <div className="text-xs text-gray-500">
                        Display your name &amp; avatar on the Share Space page
                      </div>
                    </div>
                    <Switch checked={showAuthor} onCheckedChange={setShowAuthor} />
                  </div>
                </div>
              </TabsContent>
            </Tabs>

            {formError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center gap-2">
                <Trash2 className="w-4 h-4 shrink-0" />
                {formError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-4 py-2 rounded-full text-sm font-semibold text-gray-600 hover:bg-gray-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || overLimit}
                className="px-6 py-2 rounded-full text-sm font-bold text-white cursor-pointer hover:opacity-90 disabled:opacity-50"
                style={{ backgroundColor: design.accentColor }}
              >
                {submitting ? "Publishing..." : "Publish Share Space"}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

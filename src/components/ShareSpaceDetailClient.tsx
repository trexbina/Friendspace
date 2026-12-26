"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Camera,
  Check,
  Download,
  ExternalLink,
  Eye,
  Globe,
  HardDrive,
  Lock,
  MessageSquare,
  Paintbrush,
  Paperclip,
  Pencil,
  Plus,
  Share2,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  ShareSpaceSection,
  formatBytes,
  isDarkColor,
  shareFontClass,
  shareSurface,
} from "@/lib/sharespace";
import type { SerializedShareSpace } from "@/lib/sharespace-server";
import { AttachmentKindIcon, ShareBanner, ShareEmblem } from "./ShareEmblem";
import AiDraftNotice from "./AiDraftNotice";
import ShareSpaceEditor from "./ShareSpaceEditor";
import { ShareText, ShareTextEditor } from "./ShareText";
import { ArrowUp } from "@/components/animate-ui/icons/arrow-up";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { formatRelativeTime } from "@/lib/constants";
import { sendForm } from "@/lib/upload-client";

interface ShareComment {
  id: number;
  shareSpaceId: number;
  userId: number;
  userName: string;
  userAvatar: string;
  commentText: string;
  createdAt: string;
}

interface ShareSpaceDetailClientProps {
  initialItem: SerializedShareSpace;
  currentUserId: number | null;
  currentUserRole: string | null;
}

/** Not a section id, so it can never clash with one. */
const FILES_TAB = "__files__";

export default function ShareSpaceDetailClient({
  initialItem,
  currentUserId,
  currentUserRole,
}: ShareSpaceDetailClientProps) {
  const router = useRouter();
  const [item, setItem] = useState<SerializedShareSpace>(initialItem);
  const [comments, setComments] = useState<ShareComment[]>([]);
  const [commentText, setCommentText] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [hoveredUpvote, setHoveredUpvote] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [previewPdfUrl, setPreviewPdfUrl] = useState<string | null>(null);
  const [chosenTab, setActiveSectionId] = useState<string>("overview");
  const [inlineEditingId, setInlineEditingId] = useState<string | null>(null);
  const [sectionTitleDraft, setSectionTitleDraft] = useState("");
  const [sectionContentDraft, setSectionContentDraft] = useState("");
  const [savingSection, setSavingSection] = useState(false);
  const [addingImage, setAddingImage] = useState(false);

  const bannerInputRef = useRef<HTMLInputElement>(null);
  const [savingBanner, setSavingBanner] = useState(false);
  const [removingId, setRemovingId] = useState<number | null>(null);
  const [bannerError, setBannerError] = useState("");

  const [editor, setEditor] = useState({ key: 0, open: false });
  const openEditor = () => setEditor((prev) => ({ key: prev.key + 1, open: true }));

  const isOwner =
    currentUserId !== null &&
    (currentUserId === item.userId || currentUserRole === "admin");

  // Links from an AI app and from the draft notice open the editor.
  useEffect(() => {
    if (!isOwner || new URLSearchParams(window.location.search).get("edit") !== "1") return;
    window.history.replaceState(null, "", window.location.pathname);
    setEditor((prev) => ({ key: prev.key + 1, open: true }));
  }, [isOwner]);

  useEffect(() => {
    fetch(`/api/sharespace/${item.id}/comments`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setComments(d.comments || []);
      })
      .catch(() => {});
  }, [item.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxSrc(null);
        setPreviewPdfUrl(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /** Saves right away. No file means going back to the plain banner. */
  const saveBanner = async (file: File | null) => {
    setSavingBanner(true);
    setBannerError("");
    try {
      const fd = new FormData();
      if (file) fd.append("bannerImage", file);
      else fd.append("removeBanner", "true");
      const res = await sendForm(
        `/api/sharespace/${item.id}`,
        fd,
        { bannerImage: "sharespace-design" },
        "PATCH"
      );
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      setItem(data.item);
    } catch (err) {
      setBannerError((err instanceof Error && err.message) || "Could not save the banner.");
    } finally {
      setSavingBanner(false);
    }
  };

  const toggleUpvote = async () => {
    if (!currentUserId) {
      router.push("/");
      return;
    }
    const res = await fetch(`/api/sharespace/${item.id}/upvote`, { method: "POST" });
    const data = await res.json();
    if (data.success) {
      setItem((prev) => ({
        ...prev,
        upvoted: data.upvoted,
        upvotesCount: data.upvotesCount,
      }));
    }
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || postingComment) return;
    setPostingComment(true);
    try {
      const res = await fetch(`/api/sharespace/${item.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ commentText: commentText.trim() }),
      });
      const data = await res.json();
      if (data.success && data.comment) {
        setComments((prev) => [data.comment, ...prev]);
        setCommentText("");
        setItem((prev) => ({ ...prev, commentsCount: prev.commentsCount + 1 }));
      } else {
        alert(data.error || "Could not post comment.");
      }
    } finally {
      setPostingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: number) => {
    const res = await fetch(
      `/api/sharespace/${item.id}/comments?commentId=${commentId}`,
      { method: "DELETE" }
    );
    const data = await res.json();
    if (data.success) {
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      setItem((prev) => ({
        ...prev,
        commentsCount: Math.max(0, prev.commentsCount - 1),
      }));
    }
  };

  const handleDeleteShareSpace = async () => {
    if (!confirm("Permanently delete this Share Space and all its files?")) return;
    const res = await fetch(`/api/sharespace/${item.id}`, { method: "DELETE" });
    const data = await res.json();
    if (data.success) {
      router.push("/sharespace");
    } else {
      alert(data.error || "Could not delete.");
    }
  };

  const startAddSectionInline = () => {
    setInlineEditingId("__new__");
    setActiveSectionId("__new__");
    setSectionTitleDraft("");
    setSectionContentDraft("");
  };

  const startEditSectionInline = (id: string, title: string, content: string) => {
    setInlineEditingId(id);
    setActiveSectionId(id);
    setSectionTitleDraft(title);
    setSectionContentDraft(content);
  };

  const cancelInlineSection = () => {
    if (inlineEditingId === "__new__") {
      setActiveSectionId("overview");
    }
    setInlineEditingId(null);
    setSectionTitleDraft("");
    setSectionContentDraft("");
  };

  const handleSaveSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inlineEditingId === "overview" && !sectionContentDraft.trim()) return;
    if (inlineEditingId !== "overview" && !sectionTitleDraft.trim()) return;

    setSavingSection(true);
    try {
      if (inlineEditingId === "overview") {
        const res = await fetch(`/api/sharespace/${item.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ description: sectionContentDraft.trim() }),
        });
        const data = await res.json();
        if (data.success && data.item) {
          setItem(data.item);
          setInlineEditingId(null);
        } else {
          alert(data.error || "Could not update overview.");
        }
        return;
      }

      let nextSections: ShareSpaceSection[];
      let targetTabId = inlineEditingId;

      if (inlineEditingId === "__new__") {
        const newId = `sec_${Date.now()}`;
        targetTabId = newId;
        nextSections = [
          ...item.sections,
          {
            id: newId,
            title: sectionTitleDraft.trim().slice(0, 60),
            content: sectionContentDraft.trim(),
          },
        ];
      } else {
        nextSections = item.sections.map((s) =>
          s.id === inlineEditingId
            ? {
                ...s,
                title: sectionTitleDraft.trim().slice(0, 60),
                content: sectionContentDraft.trim(),
              }
            : s
        );
      }

      const res = await fetch(`/api/sharespace/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sections: nextSections }),
      });
      const data = await res.json();
      if (data.success && data.item) {
        setItem(data.item);
        if (targetTabId) setActiveSectionId(targetTabId);
        setInlineEditingId(null);
      } else {
        alert(data.error || "Could not save section.");
      }
    } finally {
      setSavingSection(false);
    }
  };

  const removeFile = async (file: { id: number; originalName: string }) => {
    if (!confirm(`Remove "${file.originalName}" from this page? This cannot be undone.`)) return;
    setRemovingId(file.id);
    try {
      const res = await fetch(
        `/api/sharespace/${item.id}/attachments?attachmentId=${file.id}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      setItem(data.item);
    } catch (err) {
      alert((err instanceof Error && err.message) || "Could not remove the file.");
    } finally {
      setRemovingId(null);
    }
  };

  const handleDeleteSection = async (sectionId: string) => {
    if (!confirm("Delete this idea section tab?")) return;
    const nextSections = item.sections.filter((s) => s.id !== sectionId);
    const res = await fetch(`/api/sharespace/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sections: nextSections }),
    });
    const data = await res.json();
    if (data.success && data.item) {
      setItem(data.item);
      if (activeSectionId === sectionId) setActiveSectionId("overview");
    }
  };

  const images = item.attachments.filter((a) => a.kind === "image");
  const videos = item.attachments.filter((a) => a.kind === "video");
  const docs = item.attachments.filter(
    (a) => a.kind === "pdf" || a.kind === "sheet" || a.kind === "file"
  );

  // The Files tab goes away when the last file is removed.
  const activeSectionId =
    chosenTab === FILES_TAB && docs.length === 0 ? "overview" : chosenTab;

  const surface = shareSurface(item.design);
  const isDark = surface.dark;
  const centered = item.design.headerAlign === "center";
  const square = item.design.corners === "square";
  const fontClass = shareFontClass(item.design.fontStyle);
  const onAccent = isDarkColor(item.design.accentColor) ? "#ffffff" : "#111827";
  const containerMaxW =
    item.design.layoutStyle === "editorial"
      ? "max-w-[920px]"
      : item.design.layoutStyle === "compact"
      ? "max-w-[820px]"
      : "max-w-[1220px]";

  return (
    <div className={`${containerMaxW} mx-auto px-4 sm:px-8 py-6 pb-16 space-y-6`}>
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/sharespace"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 shadow-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Share Space
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-gray-200 text-xs font-semibold text-gray-600 shadow-sm">
            <HardDrive className="w-3.5 h-3.5" />
            {formatBytes(item.totalBytes)} / 100 MB
          </span>

          <button
            type="button"
            onClick={handleCopyShareLink}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer shadow-sm"
          >
            {copiedLink ? (
              <>
                <Check className="w-3.5 h-3.5 text-green-600" />
                Link Copied
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5" />
                Share Link
              </>
            )}
          </button>

          {isOwner && (
            <>
              <button
                type="button"
                onClick={openEditor}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer hover:opacity-90 shadow-sm"
                style={{ backgroundColor: item.design.accentColor, color: onAccent }}
              >
                <Paintbrush className="w-3.5 h-3.5" />
                Edit page
              </button>
              <button
                type="button"
                onClick={handleDeleteShareSpace}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-red-50 text-red-600 border border-red-200 text-xs font-semibold hover:bg-red-100 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            </>
          )}
        </div>
      </div>

      {isOwner && editor.key > 0 && (
        <ShareSpaceEditor
          key={editor.key}
          open={editor.open}
          item={item}
          onOpenChange={(open) => setEditor((prev) => ({ ...prev, open }))}
          onFilesChanged={setItem}
          onSaved={(saved) => {
            setItem(saved);
            setActiveSectionId("overview");
            setInlineEditingId(null);
            setEditor((prev) => ({ ...prev, open: false }));
          }}
        />
      )}

      {currentUserId === item.userId && (
        <AiDraftNotice pageId={item.id} paused={editor.open} onOpen={openEditor} />
      )}

      {/* Main Mini-Website Card */}
      <article
        className={`overflow-hidden border shadow-xl ${square ? "rounded-lg" : "rounded-[30px]"} ${
          isDark ? "text-slate-100 border-slate-700" : "text-gray-900 border-gray-200"
        }`}
        style={surface.style}
      >
        {/* Banner Hero */}
        <div
          className={`relative ${
            item.design.bannerHeight === "short"
              ? "h-[140px] sm:h-[180px]"
              : item.design.bannerHeight === "tall"
              ? "h-[280px] sm:h-[420px]"
              : "h-[200px] sm:h-[290px]"
          }`}
        >
          <ShareBanner image={item.bannerImage} design={item.design} />

          <div className="absolute top-4 right-4 flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/55 backdrop-blur text-white text-xs font-semibold capitalize">
              {item.visibility === "public" ? (
                <Globe className="w-3.5 h-3.5" />
              ) : item.visibility === "friends" ? (
                <Users className="w-3.5 h-3.5" />
              ) : (
                <Lock className="w-3.5 h-3.5" />
              )}
              {item.visibility === "friends" ? "Only Friends" : item.visibility}
            </span>
            <Badge className="bg-white/95 text-gray-900 font-bold">
              {item.category}
            </Badge>
          </div>

          {isOwner && (
            <div className="absolute bottom-14 sm:bottom-4 right-4 flex flex-col items-end gap-2">
              {bannerError && (
                <p
                  role="alert"
                  className="px-3 py-1.5 rounded-lg bg-white text-sm font-medium text-red-600 shadow"
                >
                  {bannerError}
                </p>
              )}
              <div className="flex items-center gap-2">
                {item.bannerImage && (
                  <button
                    type="button"
                    disabled={savingBanner}
                    onClick={() => confirm("Remove the banner photo?") && saveBanner(null)}
                    aria-label="Remove banner photo"
                    className="p-2.5 rounded-full bg-black/60 text-white cursor-pointer hover:bg-black/75 disabled:opacity-60"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  disabled={savingBanner}
                  onClick={() => bannerInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-black/60 text-white text-sm font-semibold cursor-pointer hover:bg-black/75 disabled:opacity-60"
                >
                  <Camera className="w-4 h-4" />
                  {savingBanner ? "Saving..." : item.bannerImage ? "Change banner" : "Add banner"}
                </button>
              </div>
              <input
                ref={bannerInputRef}
                type="file"
                hidden
                aria-label="Banner photo"
                accept="image/jpeg,image/png,image/gif,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) saveBanner(file);
                  e.target.value = "";
                }}
              />
            </div>
          )}
        </div>

        {/* Identity & Header */}
        <div className="px-6 sm:px-10 pb-8">
          {/* This row covers the bottom of the banner, so it must let clicks through */}
          <div className={`pointer-events-none relative z-10 -mt-12 flex ${centered ? "justify-center" : ""}`}>
            <ShareEmblem
              emblemImage={item.emblemImage}
              emblemIcon={item.design.emblemIcon}
              accentColor={item.design.accentColor}
              title={item.title}
              size="lg"
            />
          </div>
          <div
            className={`mt-4 flex flex-col gap-5 ${
              centered
                ? "items-center text-center"
                : "sm:flex-row sm:items-start justify-between"
            }`}
          >
            <div className="min-w-0">
              <h1
                className={`text-3xl sm:text-4xl font-extrabold tracking-tight break-words ${fontClass}`}
              >
                {item.title}
              </h1>
              {item.tagline && (
                <p
                  className={`text-base sm:text-lg font-semibold mt-1.5 ${fontClass}`}
                  style={{ color: item.design.accentColor }}
                >
                  {item.tagline}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={toggleUpvote}
              onMouseEnter={() => setHoveredUpvote(true)}
              onMouseLeave={() => setHoveredUpvote(false)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full font-bold text-sm border-2 transition cursor-pointer shadow-md shrink-0"
              style={
                item.upvoted
                  ? {
                      backgroundColor: item.design.accentColor,
                      borderColor: item.design.accentColor,
                      color: onAccent,
                    }
                  : {
                      backgroundColor: isDark ? "#1e293b" : "#fff",
                      borderColor: item.design.accentColor,
                      color: item.design.accentColor,
                    }
              }
            >
              <ArrowUp size={18} animate={hoveredUpvote} />
              <span>{item.upvoted ? "Upvoted" : "Upvote"}</span>
              <span className="px-2 py-0.5 rounded-full text-xs bg-black/10">
                {item.upvotesCount}
              </span>
            </button>
          </div>

          {/* Author Strip */}
          <div
            className={`mt-6 py-3.5 px-4 rounded-2xl flex flex-wrap items-center justify-between gap-3 ${
              isDark ? "bg-slate-800/80" : "bg-black/[0.03]"
            }`}
          >
            <div className="flex items-center gap-3">
              <img
                src={item.author.avatarUrl}
                alt={item.author.fullName}
                className="w-9 h-9 rounded-full object-cover border border-white shadow"
              />
              <div>
                {item.author.id > 0 ? (
                  <Link
                    href={`/profile/${item.author.id}`}
                    className="text-sm font-bold hover:underline"
                  >
                    {item.author.fullName}
                  </Link>
                ) : (
                  <span className="text-sm font-bold">{item.author.fullName}</span>
                )}
                <div className="text-xs text-gray-400">
                  Published {formatRelativeTime(item.createdAt)}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs font-medium text-gray-400">
              <span>
                {item.attachments.length} {item.attachments.length === 1 ? "file" : "files"}
              </span>
              <span>·</span>
              <span>
                {item.commentsCount} {item.commentsCount === 1 ? "comment" : "comments"}
              </span>
            </div>
          </div>

          {/* Idea Body + Showcase Split */}
          <div
            className={`mt-8 ${
              item.design.layoutStyle === "showcase" && images.length > 0
                ? "grid grid-cols-1 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-10 items-start"
                : "space-y-8"
            }`}
          >
            {/* Multi-Section Idea Tabs + Inline Editing */}
            <div className="space-y-6">
              <Tabs
                value={activeSectionId}
                onValueChange={(val) => {
                  if (inlineEditingId === "__new__" && val !== "__new__") {
                    setInlineEditingId(null);
                  }
                  setActiveSectionId(val);
                }}
                className="w-full"
              >
                {/* Section Tabs Bar ABOVE About This Idea */}
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b ${
                    isDark ? "border-slate-800" : "border-gray-200"
                  }`}
                >
                  <TabsList
                    className={`h-auto! flex-wrap justify-start gap-1.5 p-1 rounded-2xl ${
                      isDark ? "bg-slate-800 text-slate-300" : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    <TabsTrigger
                      value="overview"
                      className="h-auto flex-none rounded-xl px-4 py-1.5 text-sm font-bold cursor-pointer text-inherit hover:text-inherit data-active:shadow-sm"
                      style={
                        activeSectionId === "overview"
                          ? {
                              backgroundColor: item.design.accentColor,
                              color: onAccent,
                            }
                          : undefined
                      }
                    >
                      Overview
                    </TabsTrigger>
                    {item.sections.map((sec) => (
                      <TabsTrigger
                        key={sec.id}
                        value={sec.id}
                        className="h-auto flex-none rounded-xl px-4 py-1.5 text-sm font-bold cursor-pointer text-inherit hover:text-inherit data-active:shadow-sm"
                        style={
                          activeSectionId === sec.id
                            ? {
                                backgroundColor: item.design.accentColor,
                                color: onAccent,
                              }
                            : undefined
                        }
                      >
                        {sec.title}
                      </TabsTrigger>
                    ))}
                    {docs.length > 0 && (
                      <TabsTrigger
                        value={FILES_TAB}
                        className="h-auto flex-none rounded-xl px-4 py-1.5 text-sm font-bold cursor-pointer text-inherit hover:text-inherit data-active:shadow-sm"
                        style={
                          activeSectionId === FILES_TAB
                            ? {
                                backgroundColor: item.design.accentColor,
                                color: onAccent,
                              }
                            : undefined
                        }
                      >
                        <Paperclip className="w-3.5 h-3.5" />
                        Files ({docs.length})
                      </TabsTrigger>
                    )}
                    {inlineEditingId === "__new__" && (
                      <TabsTrigger
                        value="__new__"
                        className="h-auto flex-none rounded-xl px-4 py-1.5 text-sm font-bold cursor-pointer text-inherit hover:text-inherit data-active:shadow-sm"
                        style={{
                          backgroundColor: item.design.accentColor,
                          color: onAccent,
                        }}
                      >
                        {sectionTitleDraft.trim() || "New Section"}
                      </TabsTrigger>
                    )}
                  </TabsList>

                  {isOwner && item.sections.length < 20 && inlineEditingId !== "__new__" && (
                    <button
                      type="button"
                      onClick={startAddSectionInline}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer hover:opacity-90 shadow-sm shrink-0"
                      style={{ backgroundColor: item.design.accentColor, color: onAccent }}
                      title="Add a new section tab to your idea"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Section
                    </button>
                  )}
                </div>

                {/* Primary Overview Tab ("About This Idea") */}
                <TabsContent value="overview" className="mt-0">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h2
                      className={`text-sm font-bold uppercase tracking-wider ${fontClass}`}
                      style={{ color: item.design.accentColor }}
                    >
                      About This Idea
                    </h2>
                    {isOwner && inlineEditingId !== "overview" && (
                      <button
                        type="button"
                        onClick={() =>
                          startEditSectionInline("overview", "Overview", item.description)
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                          isDark
                            ? "bg-slate-800 text-slate-300 hover:bg-slate-700"
                            : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                        }`}
                      >
                        <Pencil className="w-3 h-3" />
                        Edit
                      </button>
                    )}
                  </div>

                  {inlineEditingId === "overview" ? (
                    <form onSubmit={handleSaveSection} className="space-y-3">
                      <ShareTextEditor
                        label="Text"
                        autoFocus
                        value={sectionContentDraft}
                        onChange={setSectionContentDraft}
                        onUploading={setAddingImage}
                        placeholder="Describe your idea..."
                        dark={isDark}
                        className={`w-full px-4 py-3 rounded-2xl border text-[0.95rem] leading-7 outline-none resize-y ${
                          isDark
                            ? "bg-slate-800 border-slate-700 text-slate-100"
                            : "bg-white border-gray-300 text-gray-800"
                        }`}
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={savingSection || addingImage || !sectionContentDraft.trim()}
                          className="px-5 py-2 rounded-full text-xs font-bold cursor-pointer hover:opacity-90 disabled:opacity-50"
                          style={{ backgroundColor: item.design.accentColor, color: onAccent }}
                        >
                          {savingSection ? "Saving..." : "Save"}
                        </button>
                        <button
                          type="button"
                          onClick={cancelInlineSection}
                          className={`px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
                            isDark
                              ? "bg-slate-800 text-slate-300 hover:bg-slate-700"
                              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                          }`}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div
                      className={`text-[1rem] leading-7 ${fontClass} ${
                        isDark ? "text-slate-200" : "text-gray-800"
                      }`}
                    >
                      <ShareText value={item.description} />
                    </div>
                  )}
                </TabsContent>

                {/* Additional Idea Section Tabs */}
                {item.sections.map((sec) => (
                  <TabsContent key={sec.id} value={sec.id} className="mt-0">
                    {inlineEditingId === sec.id ? (
                      <form onSubmit={handleSaveSection} className="space-y-3">
                        <input
                          type="text"
                          required
                          autoFocus
                          maxLength={60}
                          value={sectionTitleDraft}
                          onChange={(e) => setSectionTitleDraft(e.target.value)}
                          placeholder="Section tab title"
                          className={`w-full px-3.5 py-2 rounded-xl border text-sm font-bold outline-none ${
                            isDark
                              ? "bg-slate-800 border-slate-700 text-slate-100"
                              : "bg-white border-gray-300 text-gray-800"
                          }`}
                        />
                        <ShareTextEditor
                          label="Text"
                          value={sectionContentDraft}
                          onChange={setSectionContentDraft}
                          onUploading={setAddingImage}
                          placeholder="Write details for this section..."
                          dark={isDark}
                          className={`w-full px-4 py-3 rounded-2xl border text-[0.95rem] leading-7 outline-none resize-y ${
                            isDark
                              ? "bg-slate-800 border-slate-700 text-slate-100"
                              : "bg-white border-gray-300 text-gray-800"
                          }`}
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="submit"
                            disabled={savingSection || addingImage || !sectionTitleDraft.trim()}
                            className="px-5 py-2 rounded-full text-xs font-bold cursor-pointer hover:opacity-90 disabled:opacity-50"
                            style={{ backgroundColor: item.design.accentColor, color: onAccent }}
                          >
                            {savingSection ? "Saving..." : "Save"}
                          </button>
                          <button
                            type="button"
                            onClick={cancelInlineSection}
                            className={`px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
                              isDark
                                ? "bg-slate-800 text-slate-300 hover:bg-slate-700"
                                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                            }`}
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <h2
                            className={`text-sm font-bold uppercase tracking-wider ${fontClass}`}
                            style={{ color: item.design.accentColor }}
                          >
                            {sec.title}
                          </h2>
                          {isOwner && (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  startEditSectionInline(sec.id, sec.title, sec.content)
                                }
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                                  isDark
                                    ? "bg-slate-800 text-slate-300 hover:bg-slate-700"
                                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                                }`}
                              >
                                <Pencil className="w-3 h-3" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteSection(sec.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                                Remove
                              </button>
                            </div>
                          )}
                        </div>
                        <div
                          className={`text-[1rem] leading-7 ${fontClass} ${
                            isDark ? "text-slate-200" : "text-gray-800"
                          }`}
                        >
                          {sec.content ? (
                            <ShareText value={sec.content} />
                          ) : (
                            <span className="text-gray-400 italic">
                              No details added for this section yet.
                            </span>
                          )}
                        </div>
                      </>
                    )}
                  </TabsContent>
                ))}

                {/* Files have their own tab, so the text can use the full width */}
                {docs.length > 0 && (
                  <TabsContent value={FILES_TAB} className="mt-0 space-y-3">
                    <h3
                      className="text-sm font-bold uppercase tracking-wider"
                      style={{ color: item.design.accentColor }}
                    >
                      Documents &amp; Sheets ({docs.length})
                    </h3>
                    <div className={`grid grid-cols-1 gap-2.5 ${images.length > 0 ? "" : "lg:grid-cols-2"}`}>
                      {docs.map((doc) => (
                        <div
                          key={doc.id}
                          className={`p-3.5 rounded-2xl border flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 ${
                            isDark
                              ? "bg-slate-800 border-slate-700"
                              : "bg-gray-50 border-gray-200"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-white border border-gray-200 flex items-center justify-center shrink-0">
                              <AttachmentKindIcon kind={doc.kind} />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-bold truncate">
                                {doc.originalName}
                              </div>
                              <div className="text-xs text-gray-400 uppercase">
                                {doc.kind} · {formatBytes(doc.fileSize)}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                            {doc.kind === "pdf" && (
                              <button
                                type="button"
                                onClick={() => setPreviewPdfUrl(doc.filePath)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-white text-gray-700 border border-gray-200 hover:bg-gray-100 cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                Preview
                              </button>
                            )}
                            {item.allowDownloads && (
                              <a
                                href={
                                  // "download" is ignored across domains; Blob uses ?download=1
                                  doc.filePath.startsWith("http")
                                    ? `${doc.filePath}?download=1`
                                    : doc.filePath
                                }
                                download={doc.originalName}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold hover:opacity-90"
                                style={{ backgroundColor: item.design.accentColor, color: onAccent }}
                              >
                                <Download className="w-3.5 h-3.5" />
                                Download
                              </a>
                            )}
                            {isOwner && (
                              <button
                                type="button"
                                disabled={removingId !== null}
                                onClick={() => removeFile(doc)}
                                aria-label={`Remove ${doc.originalName}`}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer disabled:opacity-60"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                {removingId === doc.id ? "Removing..." : "Remove"}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </TabsContent>
                )}

                {/* Inline New Section Tab */}
                {inlineEditingId === "__new__" && (
                  <TabsContent value="__new__" className="mt-0">
                    <form onSubmit={handleSaveSection} className="space-y-3">
                      <input
                        type="text"
                        required
                        autoFocus
                        maxLength={60}
                        value={sectionTitleDraft}
                        onChange={(e) => setSectionTitleDraft(e.target.value)}
                        placeholder="Tab title (e.g., Architecture, Roadmap, Pricing, Notes)"
                        className={`w-full px-3.5 py-2 rounded-xl border text-sm font-bold outline-none ${
                          isDark
                            ? "bg-slate-800 border-slate-700 text-slate-100"
                            : "bg-white border-gray-300 text-gray-800"
                        }`}
                      />
                      <ShareTextEditor
                        label="Text"
                        value={sectionContentDraft}
                        onChange={setSectionContentDraft}
                        onUploading={setAddingImage}
                        placeholder="Write the content for this new section..."
                        dark={isDark}
                        className={`w-full px-4 py-3 rounded-2xl border text-[0.95rem] leading-7 outline-none resize-y ${
                          isDark
                            ? "bg-slate-800 border-slate-700 text-slate-100"
                            : "bg-white border-gray-300 text-gray-800"
                        }`}
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={savingSection || addingImage || !sectionTitleDraft.trim()}
                          className="px-5 py-2 rounded-full text-xs font-bold cursor-pointer hover:opacity-90 disabled:opacity-50"
                          style={{ backgroundColor: item.design.accentColor, color: onAccent }}
                        >
                          {savingSection ? "Saving..." : "Save Section"}
                        </button>
                        <button
                          type="button"
                          onClick={cancelInlineSection}
                          className={`px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
                            isDark
                              ? "bg-slate-800 text-slate-300 hover:bg-slate-700"
                              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                          }`}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  </TabsContent>
                )}
              </Tabs>

              {/* Videos */}
              {videos.length > 0 && (
                <div className="space-y-3">
                  <h3
                    className="text-sm font-bold uppercase tracking-wider"
                    style={{ color: item.design.accentColor }}
                  >
                    Videos
                  </h3>
                  <div className="space-y-4">
                    {videos.map((v) => (
                      <div
                        key={v.id}
                        className="rounded-2xl overflow-hidden border border-black/10 bg-black"
                      >
                        <video
                          controls
                          playsInline
                          src={v.filePath}
                          className="w-full max-h-[440px]"
                        />
                        <div className="px-4 py-2 bg-black/80 text-white text-xs flex items-center justify-between">
                          <span className="truncate">{v.originalName}</span>
                          <span className="flex items-center gap-3 shrink-0">
                            {formatBytes(v.fileSize)}
                            {isOwner && (
                              <button
                                type="button"
                                disabled={removingId !== null}
                                onClick={() => removeFile(v)}
                                aria-label={`Remove ${v.originalName}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-semibold bg-white/15 hover:bg-white/25 cursor-pointer disabled:opacity-60"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                {removingId === v.id ? "Removing..." : "Remove"}
                              </button>
                            )}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right / Bottom: Images */}
            {images.length > 0 && (
              <div className="space-y-3">
                <h3
                  className="text-sm font-bold uppercase tracking-wider"
                  style={{ color: item.design.accentColor }}
                >
                  Images ({images.length})
                </h3>
                <div className={`grid grid-cols-1 gap-3 ${images.length > 1 ? "sm:grid-cols-2" : ""}`}>
                  {images.map((img) => (
                    <div key={img.id} className="relative">
                      <button
                        type="button"
                        onClick={() => setLightboxSrc(img.filePath)}
                        className="group block w-full rounded-2xl overflow-hidden border border-black/10 cursor-pointer text-left"
                      >
                        <img
                          src={img.filePath}
                          alt={img.originalName}
                          className="w-full h-44 object-cover group-hover:scale-105 transition"
                        />
                      </button>
                      {isOwner && (
                        <button
                          type="button"
                          disabled={removingId !== null}
                          onClick={() => removeFile(img)}
                          aria-label={`Remove ${img.originalName}`}
                          className="absolute top-2 right-2 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold bg-black/60 text-white hover:bg-black/75 cursor-pointer disabled:opacity-60"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          {removingId === img.id ? "Removing..." : "Remove"}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Comments Section */}
          <section
            className={`mt-10 pt-8 border-t ${
              isDark ? "border-slate-800" : "border-gray-200"
            }`}
          >
            <div className="flex items-center gap-2 mb-4">
              <MessageSquare
                className="w-5 h-5"
                style={{ color: item.design.accentColor }}
              />
              <h3 className="text-lg font-bold">
                Discussion ({comments.length})
              </h3>
            </div>

            {!item.allowComments ? (
              <div
                className={`p-4 rounded-2xl text-sm ${
                  isDark ? "bg-slate-800 text-slate-400" : "bg-gray-100 text-gray-500"
                }`}
              >
                Comments are turned off for this Share Space.
              </div>
            ) : (
              <>
                {currentUserId ? (
                  <form onSubmit={handleAddComment} className="flex gap-2.5 mb-6">
                    <input
                      type="text"
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="Share feedback or ask a question..."
                      className={`flex-1 min-w-0 px-4 py-2.5 rounded-full border text-sm outline-none ${
                        isDark
                          ? "bg-slate-800 border-slate-700 text-white"
                          : "bg-white border-gray-300 text-gray-800"
                      }`}
                    />
                    <button
                      type="submit"
                      disabled={postingComment || !commentText.trim()}
                      className="px-5 py-2.5 rounded-full text-sm font-bold cursor-pointer hover:opacity-90 disabled:opacity-50"
                      style={{ backgroundColor: item.design.accentColor, color: onAccent }}
                    >
                      {postingComment ? "Posting..." : "Comment"}
                    </button>
                  </form>
                ) : (
                  <p className="text-sm text-gray-500 mb-5">
                    <Link href="/" className="font-semibold underline">
                      Log in
                    </Link>{" "}
                    to upvote or leave a comment.
                  </p>
                )}

                <div className="space-y-3">
                  {comments.length === 0 ? (
                    <p className="text-sm text-gray-400">
                      No comments yet. Start the conversation!
                    </p>
                  ) : (
                    comments.map((c) => {
                      const canDel =
                        currentUserId !== null &&
                        (currentUserId === c.userId ||
                          currentUserId === item.userId ||
                          currentUserRole === "admin");
                      return (
                        <div key={c.id} className="flex items-start gap-3">
                          <img
                            src={c.userAvatar}
                            alt={c.userName}
                            className="w-10 h-10 rounded-full object-cover shrink-0"
                          />
                          <div
                            className={`flex-1 rounded-2xl px-4 py-2.5 ${
                              isDark ? "bg-slate-800" : "bg-gray-100"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <Link
                                href={`/profile/${c.userId}`}
                                className="text-sm font-bold hover:underline"
                                style={{ color: item.design.accentColor }}
                              >
                                {c.userName}
                              </Link>
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] text-gray-400">
                                  {formatRelativeTime(c.createdAt)}
                                </span>
                                {canDel && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteComment(c.id)}
                                    className="text-gray-400 hover:text-red-500 cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                            <p className="text-sm mt-1 whitespace-pre-wrap">
                              {c.commentText}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </article>

      {/* Lightbox for Images */}
      {lightboxSrc && (
        <div
          className="fixed inset-0 z-[2000] bg-black/85 flex items-center justify-center p-4"
          onClick={() => setLightboxSrc(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxSrc(null)}
            className="absolute top-5 right-5 text-white bg-black/50 rounded-full p-2 cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={lightboxSrc}
            alt="Full view"
            onClick={(e) => e.stopPropagation()}
            className="max-w-[95vw] max-h-[92vh] object-contain rounded-lg"
          />
        </div>
      )}

      {/* Inline PDF Preview Modal */}
      {previewPdfUrl && (
        <div
          className="fixed inset-0 z-[2000] bg-black/75 flex items-center justify-center p-4"
          onClick={() => setPreviewPdfUrl(null)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-[1000px] h-[88vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3 border-b border-gray-200 flex items-center justify-between">
              <span className="font-bold text-sm text-gray-800">PDF Document Preview</span>
              <div className="flex items-center gap-2">
                <a
                  href={previewPdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-gray-100 hover:bg-gray-200 text-gray-700"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open in Tab
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewPdfUrl(null)}
                  className="p-1.5 rounded-full hover:bg-gray-100 text-gray-600 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <iframe
              src={previewPdfUrl}
              title="PDF Preview"
              className="w-full flex-1 border-0"
            />
          </div>
        </div>
      )}

    </div>
  );
}

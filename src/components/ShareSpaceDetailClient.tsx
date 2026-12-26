"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Download,
  ExternalLink,
  Eye,
  Globe,
  HardDrive,
  Lock,
  MessageSquare,
  Paintbrush,
  Pencil,
  Plus,
  Settings2,
  Share2,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import {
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
import { AttachmentKindIcon, ShareEmblem } from "./ShareEmblem";
import { ArrowUp } from "@/components/animate-ui/icons/arrow-up";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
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
  const [activeSectionId, setActiveSectionId] = useState<string>("overview");
  const [inlineEditingId, setInlineEditingId] = useState<string | null>(null);
  const [sectionTitleDraft, setSectionTitleDraft] = useState("");
  const [sectionContentDraft, setSectionContentDraft] = useState("");
  const [savingSection, setSavingSection] = useState(false);

  // Owner Editor Dialog state
  const [editOpen, setEditOpen] = useState(false);
  const [draftTitle, setDraftTitle] = useState(initialItem.title);
  const [draftTagline, setDraftTagline] = useState(initialItem.tagline);
  const [draftCategory, setDraftCategory] = useState(initialItem.category);
  const [draftDesc, setDraftDesc] = useState(initialItem.description);
  const [draftDesign, setDraftDesign] = useState<ShareSpaceDesign>(initialItem.design);
  const [draftVisibility, setDraftVisibility] = useState<ShareVisibility>(
    initialItem.visibility as ShareVisibility
  );
  const [draftAllowComments, setDraftAllowComments] = useState(initialItem.allowComments);
  const [draftAllowDownloads, setDraftAllowDownloads] = useState(initialItem.allowDownloads);
  const [draftShowAuthor, setDraftShowAuthor] = useState(initialItem.showAuthor);
  const [newEmblemFile, setNewEmblemFile] = useState<File | null>(null);
  const [newBannerFile, setNewBannerFile] = useState<File | null>(null);
  const [removeEmblem, setRemoveEmblem] = useState(false);
  const [removeBanner, setRemoveBanner] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [editError, setEditError] = useState("");

  const isOwner =
    currentUserId !== null &&
    (currentUserId === item.userId || currentUserRole === "admin");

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

  const syncDraftsFromItem = (next: SerializedShareSpace) => {
    setDraftTitle(next.title);
    setDraftTagline(next.tagline);
    setDraftCategory(next.category);
    setDraftDesc(next.description);
    setDraftDesign(next.design);
    setDraftVisibility(next.visibility as ShareVisibility);
    setDraftAllowComments(next.allowComments);
    setDraftAllowDownloads(next.allowDownloads);
    setDraftShowAuthor(next.showAuthor);
    setNewEmblemFile(null);
    setNewBannerFile(null);
    setRemoveEmblem(false);
    setRemoveBanner(false);
    setEditError("");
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

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditError("");
    setSavingEdit(true);
    try {
      const fd = new FormData();
      fd.append("title", draftTitle.trim());
      fd.append("tagline", draftTagline.trim());
      fd.append("category", draftCategory);
      fd.append("description", draftDesc.trim());
      fd.append("visibility", draftVisibility);
      fd.append("allowComments", String(draftAllowComments));
      fd.append("allowDownloads", String(draftAllowDownloads));
      fd.append("showAuthor", String(draftShowAuthor));
      fd.append("design", JSON.stringify(draftDesign));
      if (removeEmblem) fd.append("removeEmblem", "true");
      if (removeBanner) fd.append("removeBanner", "true");
      if (newEmblemFile) fd.append("emblemImage", newEmblemFile);
      if (newBannerFile) fd.append("bannerImage", newBannerFile);

      const res = await sendForm(
        `/api/sharespace/${item.id}`,
        fd,
        { emblemImage: "sharespace-design", bannerImage: "sharespace-design" },
        "PATCH"
      );
      const data = await res.json();
      if (data.success && data.item) {
        setItem(data.item);
        syncDraftsFromItem(data.item);
        setEditOpen(false);
      } else {
        setEditError(data.error || "Failed to update Share Space.");
      }
    } catch {
      setEditError("Network error while saving.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleUploadMoreAttachments = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setEditError("");
    const filesArr = Array.from(fileList);
    const addedBytes = filesArr.reduce((acc, f) => acc + f.size, 0);
    if (item.totalBytes + addedBytes > SHARE_SPACE_MAX_BYTES) {
      setEditError(
        `Adding ${formatBytes(addedBytes)} exceeds the 100 MB thread limit (${formatBytes(
          SHARE_SPACE_MAX_BYTES - item.totalBytes
        )} remaining).`
      );
      return;
    }

    setUploadingFiles(true);
    try {
      const fd = new FormData();
      for (const f of filesArr) fd.append("files", f);
      const res = await sendForm(`/api/sharespace/${item.id}/attachments`, fd, {
        files: "sharespace-files",
      });
      const data = await res.json();
      if (data.success && data.item) {
        setItem(data.item);
      } else {
        setEditError(data.error || "Failed to upload files.");
      }
    } finally {
      setUploadingFiles(false);
    }
  };

  const handleRemoveAttachment = async (attachmentId: number) => {
    const res = await fetch(
      `/api/sharespace/${item.id}/attachments?attachmentId=${attachmentId}`,
      { method: "DELETE" }
    );
    const data = await res.json();
    if (data.success && data.item) {
      setItem(data.item);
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
          setDraftDesc(data.item.description);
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

  const isDark = item.design.surfaceStyle === "dark-studio";
  const isGrid = item.design.surfaceStyle === "grid-paper";
  const fontClass =
    item.design.fontStyle === "serif"
      ? "font-serif"
      : item.design.fontStyle === "mono"
      ? "font-mono"
      : "";
  const containerMaxW =
    item.design.layoutStyle === "editorial"
      ? "max-w-[920px]"
      : item.design.layoutStyle === "compact"
      ? "max-w-[820px]"
      : "max-w-[1220px]";

  const storagePct = Math.min(100, (item.totalBytes / SHARE_SPACE_MAX_BYTES) * 100);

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
                onClick={() => {
                  if (editOpen) {
                    setEditOpen(false);
                  } else {
                    syncDraftsFromItem(item);
                    setEditOpen(true);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold text-white cursor-pointer hover:opacity-90 shadow-sm"
                style={{ backgroundColor: item.design.accentColor }}
              >
                <Paintbrush className="w-3.5 h-3.5" />
                {editOpen ? "Close Design & Settings" : "Edit Design & Settings"}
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

      {/* Inline Owner Edit Design, Content, Files & Settings Panel */}
      {isOwner && editOpen && (
        <section className="fs-card rounded-[26px] p-6 shadow-lg">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div>
              <h2 className="text-lg font-bold flex items-center gap-2 text-gray-900">
                <Settings2 className="w-5 h-5" />
                Edit Share Space Design &amp; Settings
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Customize your Share Space&apos;s website design, visibility, comments,
                and attachments (100 MB limit per thread).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-gray-600">Thread Storage Used</span>
                <span>{formatBytes(item.totalBytes)} / 100 MB</span>
              </div>
              <div className="w-full h-2 rounded-full bg-gray-200 overflow-hidden">
                <div
                  className="h-full transition-all"
                  style={{
                    width: `${storagePct}%`,
                    backgroundColor: draftDesign.accentColor,
                  }}
                />
              </div>
            </div>

            <Tabs defaultValue="design">
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="design">Design</TabsTrigger>
                <TabsTrigger value="settings">Settings</TabsTrigger>
                <TabsTrigger value="content">Content</TabsTrigger>
                <TabsTrigger value="files">Files ({item.attachments.length})</TabsTrigger>
              </TabsList>

              <TabsContent value="design" className="space-y-4 pt-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-gray-600">
                      Share Space Icon / Emblem
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="px-3 py-1.5 rounded-full bg-gray-100 hover:bg-gray-200 text-xs font-semibold cursor-pointer">
                        Upload New Icon
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            setNewEmblemFile(e.target.files?.[0] || null);
                            setRemoveEmblem(false);
                          }}
                        />
                      </label>
                      {(item.emblemImage || newEmblemFile) && (
                        <button
                          type="button"
                          onClick={() => {
                            setNewEmblemFile(null);
                            setRemoveEmblem(true);
                          }}
                          className="text-xs text-red-600 hover:underline cursor-pointer"
                        >
                          Remove Icon Image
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
                            setDraftDesign((p) => ({ ...p, emblemIcon: ic }))
                          }
                          className={`px-2.5 py-1 rounded-full text-xs capitalize border cursor-pointer ${
                            draftDesign.emblemIcon === ic
                              ? "border-gray-900 bg-gray-900 text-white"
                              : "border-gray-200 text-gray-700"
                          }`}
                        >
                          {ic}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-gray-600">
                      Banner Cover
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="px-3 py-1.5 rounded-full bg-gray-100 hover:bg-gray-200 text-xs font-semibold cursor-pointer">
                        Upload Banner
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            setNewBannerFile(e.target.files?.[0] || null);
                            setRemoveBanner(false);
                          }}
                        />
                      </label>
                      {(item.bannerImage || newBannerFile) && (
                        <button
                          type="button"
                          onClick={() => {
                            setNewBannerFile(null);
                            setRemoveBanner(true);
                          }}
                          className="text-xs text-red-600 hover:underline cursor-pointer"
                        >
                          Use Gradient
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {SHARE_BANNER_PRESETS.map((bp) => (
                        <button
                          key={bp.id}
                          type="button"
                          onClick={() =>
                            setDraftDesign((p) => ({ ...p, bannerPreset: bp.id }))
                          }
                          className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                            draftDesign.bannerPreset === bp.id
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

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Accent Color
                    </label>
                    <input
                      type="color"
                      value={draftDesign.accentColor}
                      onChange={(e) =>
                        setDraftDesign((p) => ({
                          ...p,
                          accentColor: e.target.value,
                        }))
                      }
                      className="w-full h-9 rounded-lg border border-gray-300 cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Surface
                    </label>
                    <select
                      value={draftDesign.surfaceStyle}
                      onChange={(e) =>
                        setDraftDesign((p) => ({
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
                      value={draftDesign.layoutStyle}
                      onChange={(e) =>
                        setDraftDesign((p) => ({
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
                      value={draftDesign.fontStyle}
                      onChange={(e) =>
                        setDraftDesign((p) => ({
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

              <TabsContent value="settings" className="space-y-4 pt-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      { value: "public", title: "Public", desc: "Anyone can view" },
                      {
                        value: "friends",
                        title: "Only Friends",
                        desc: "Confirmed friends only",
                      },
                      { value: "private", title: "Private", desc: "Only you" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setDraftVisibility(opt.value)}
                      className={`p-3 rounded-xl border text-left cursor-pointer ${
                        draftVisibility === opt.value
                          ? "border-[var(--theme-color)] bg-blue-50/60"
                          : "border-gray-200"
                      }`}
                    >
                      <div className="text-xs font-bold text-gray-900">
                        {opt.title}
                      </div>
                      <div className="text-[11px] text-gray-500">{opt.desc}</div>
                    </button>
                  ))}
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between p-3 rounded-xl border border-gray-200">
                    <span className="text-sm font-semibold">Enable Comments</span>
                    <Switch
                      checked={draftAllowComments}
                      onCheckedChange={setDraftAllowComments}
                    />
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-xl border border-gray-200">
                    <span className="text-sm font-semibold">
                      Allow File Downloads
                    </span>
                    <Switch
                      checked={draftAllowDownloads}
                      onCheckedChange={setDraftAllowDownloads}
                    />
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-xl border border-gray-200">
                    <span className="text-sm font-semibold">
                      Show Author Profile
                    </span>
                    <Switch
                      checked={draftShowAuthor}
                      onCheckedChange={setDraftShowAuthor}
                    />
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="content" className="space-y-3 pt-3">
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_150px] gap-3">
                  <input
                    type="text"
                    required
                    maxLength={140}
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-sm"
                  />
                  <select
                    value={draftCategory}
                    onChange={(e) => setDraftCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm bg-white"
                  >
                    {SHARE_SPACE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  maxLength={160}
                  value={draftTagline}
                  onChange={(e) => setDraftTagline(e.target.value)}
                  placeholder="Tagline"
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-sm"
                />
                <textarea
                  rows={5}
                  required
                  value={draftDesc}
                  onChange={(e) => setDraftDesc(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm"
                />
              </TabsContent>

              <TabsContent value="files" className="space-y-3 pt-3">
                <label className="flex items-center justify-center gap-2 p-3 rounded-xl border-2 border-dashed border-gray-300 hover:border-[var(--theme-color)] bg-gray-50 cursor-pointer text-xs font-semibold">
                  <Upload className="w-4 h-4" />
                  {uploadingFiles
                    ? "Uploading..."
                    : "Add more Images, Videos, PDFs, or Sheets"}
                  <input
                    type="file"
                    multiple
                    disabled={uploadingFiles}
                    accept="image/*,video/*,.pdf,.csv,.xls,.xlsx,.ods,.doc,.docx,.ppt,.pptx,.txt,.md"
                    className="hidden"
                    onChange={(e) => {
                      handleUploadMoreAttachments(e.target.files);
                      e.target.value = "";
                    }}
                  />
                </label>

                <div className="space-y-2 max-h-[220px] overflow-y-auto">
                  {item.attachments.map((att) => (
                    <div
                      key={att.id}
                      className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <AttachmentKindIcon kind={att.kind} />
                        <span className="truncate font-medium">
                          {att.originalName}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-gray-500">
                          {formatBytes(att.fileSize)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveAttachment(att.id)}
                          className="text-red-500 hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </TabsContent>
            </Tabs>

            {editError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                {editError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="px-4 py-2 rounded-full text-sm font-semibold text-gray-600 hover:bg-gray-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-6 py-2 rounded-full text-sm font-bold text-white cursor-pointer hover:opacity-90 disabled:opacity-50"
                style={{ backgroundColor: draftDesign.accentColor }}
              >
                {savingEdit ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Main Mini-Website Card */}
      <article
        className={`rounded-[30px] overflow-hidden border shadow-xl ${
          isDark
            ? "bg-slate-900 text-slate-100 border-slate-700"
            : "bg-white text-gray-900 border-gray-200"
        }`}
        style={{
          ...(!isDark && item.design.surfaceStyle === "soft-tint"
            ? { backgroundColor: item.design.backgroundColor || "#f8fafc" }
            : {}),
          ...(isGrid && !isDark
            ? {
                backgroundImage:
                  "radial-gradient(rgba(148,163,184,0.28) 1px, transparent 1px)",
                backgroundSize: "20px 20px",
              }
            : {}),
        }}
      >
        {/* Banner Hero */}
        <div className="relative h-[220px] sm:h-[290px]">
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
        </div>

        {/* Identity & Header */}
        <div className="px-6 sm:px-10 pb-8">
          <div className="-mt-12 flex flex-col sm:flex-row sm:items-end justify-between gap-4 relative z-10">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4">
              <ShareEmblem
                emblemImage={item.emblemImage}
                emblemIcon={item.design.emblemIcon}
                accentColor={item.design.accentColor}
                title={item.title}
                size="lg"
              />
              <div className="pt-2">
                <h1 className={`text-2xl sm:text-4xl font-extrabold tracking-tight ${fontClass}`}>
                  {item.title}
                </h1>
                {item.tagline && (
                  <p
                    className="text-sm sm:text-base font-semibold mt-1"
                    style={{ color: item.design.accentColor }}
                  >
                    {item.tagline}
                  </p>
                )}
              </div>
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
                      color: "#fff",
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
              isDark ? "bg-slate-800/80" : "bg-gray-50 border border-gray-100"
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
              <span>{item.attachments.length} attachments</span>
              <span>·</span>
              <span>{item.commentsCount} comments</span>
            </div>
          </div>

          {/* Idea Body + Showcase Split */}
          <div
            className={`mt-8 ${
              item.design.layoutStyle === "showcase" &&
              (images.length > 0 || videos.length > 0 || docs.length > 0)
                ? "grid grid-cols-1 lg:grid-cols-[1.2fr_0.9fr] gap-8 items-start"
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
                    className={`h-auto flex-wrap gap-1.5 p-1 rounded-2xl ${
                      isDark ? "bg-slate-800 text-slate-300" : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    <TabsTrigger
                      value="overview"
                      className="rounded-xl px-3.5 py-1.5 text-xs font-bold cursor-pointer data-active:shadow-sm"
                      style={
                        activeSectionId === "overview"
                          ? {
                              backgroundColor: item.design.accentColor,
                              color: "#ffffff",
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
                        className="rounded-xl px-3.5 py-1.5 text-xs font-bold cursor-pointer data-active:shadow-sm"
                        style={
                          activeSectionId === sec.id
                            ? {
                                backgroundColor: item.design.accentColor,
                                color: "#ffffff",
                              }
                            : undefined
                        }
                      >
                        {sec.title}
                      </TabsTrigger>
                    ))}
                    {inlineEditingId === "__new__" && (
                      <TabsTrigger
                        value="__new__"
                        className="rounded-xl px-3.5 py-1.5 text-xs font-bold cursor-pointer data-active:shadow-sm"
                        style={{
                          backgroundColor: item.design.accentColor,
                          color: "#ffffff",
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
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-bold text-white cursor-pointer hover:opacity-90 shadow-sm shrink-0"
                      style={{ backgroundColor: item.design.accentColor }}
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
                      <textarea
                        rows={7}
                        required
                        autoFocus
                        value={sectionContentDraft}
                        onChange={(e) => setSectionContentDraft(e.target.value)}
                        placeholder="Describe your idea..."
                        className={`w-full px-4 py-3 rounded-2xl border text-[0.95rem] leading-7 outline-none resize-y ${
                          isDark
                            ? "bg-slate-800 border-slate-700 text-slate-100"
                            : "bg-white border-gray-300 text-gray-800"
                        }`}
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={savingSection || !sectionContentDraft.trim()}
                          className="px-5 py-2 rounded-full text-xs font-bold text-white cursor-pointer hover:opacity-90 disabled:opacity-50"
                          style={{ backgroundColor: item.design.accentColor }}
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
                      className={`text-[1rem] leading-7 whitespace-pre-wrap ${fontClass} ${
                        isDark ? "text-slate-200" : "text-gray-800"
                      }`}
                    >
                      {item.description}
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
                        <textarea
                          rows={7}
                          value={sectionContentDraft}
                          onChange={(e) => setSectionContentDraft(e.target.value)}
                          placeholder="Write details for this section..."
                          className={`w-full px-4 py-3 rounded-2xl border text-[0.95rem] leading-7 outline-none resize-y ${
                            isDark
                              ? "bg-slate-800 border-slate-700 text-slate-100"
                              : "bg-white border-gray-300 text-gray-800"
                          }`}
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="submit"
                            disabled={savingSection || !sectionTitleDraft.trim()}
                            className="px-5 py-2 rounded-full text-xs font-bold text-white cursor-pointer hover:opacity-90 disabled:opacity-50"
                            style={{ backgroundColor: item.design.accentColor }}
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
                          className={`text-[1rem] leading-7 whitespace-pre-wrap ${fontClass} ${
                            isDark ? "text-slate-200" : "text-gray-800"
                          }`}
                        >
                          {sec.content || (
                            <span className="text-gray-400 italic">
                              No details added for this section yet.
                            </span>
                          )}
                        </div>
                      </>
                    )}
                  </TabsContent>
                ))}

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
                      <textarea
                        rows={7}
                        value={sectionContentDraft}
                        onChange={(e) => setSectionContentDraft(e.target.value)}
                        placeholder="Write the content for this new section..."
                        className={`w-full px-4 py-3 rounded-2xl border text-[0.95rem] leading-7 outline-none resize-y ${
                          isDark
                            ? "bg-slate-800 border-slate-700 text-slate-100"
                            : "bg-white border-gray-300 text-gray-800"
                        }`}
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={savingSection || !sectionTitleDraft.trim()}
                          className="px-5 py-2 rounded-full text-xs font-bold text-white cursor-pointer hover:opacity-90 disabled:opacity-50"
                          style={{ backgroundColor: item.design.accentColor }}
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
                          <span>{formatBytes(v.fileSize)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right / Bottom: Images + PDFs & Sheets */}
            {(images.length > 0 || docs.length > 0) && (
              <div className="space-y-6">
                {/* Images */}
                {images.length > 0 && (
                  <div className="space-y-3">
                    <h3
                      className="text-sm font-bold uppercase tracking-wider"
                      style={{ color: item.design.accentColor }}
                    >
                      Images ({images.length})
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {images.map((img) => (
                        <button
                          key={img.id}
                          type="button"
                          onClick={() => setLightboxSrc(img.filePath)}
                          className="group relative rounded-2xl overflow-hidden border border-black/10 cursor-pointer text-left"
                        >
                          <img
                            src={img.filePath}
                            alt={img.originalName}
                            className="w-full h-44 object-cover group-hover:scale-105 transition"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* PDFs, Spreadsheets & Files */}
                {docs.length > 0 && (
                  <div className="space-y-3">
                    <h3
                      className="text-sm font-bold uppercase tracking-wider"
                      style={{ color: item.design.accentColor }}
                    >
                      Documents &amp; Sheets ({docs.length})
                    </h3>
                    <div className="space-y-2.5">
                      {docs.map((doc) => (
                        <div
                          key={doc.id}
                          className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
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

                          <div className="flex items-center gap-2 shrink-0">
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
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold text-white hover:opacity-90"
                                style={{ backgroundColor: item.design.accentColor }}
                              >
                                <Download className="w-3.5 h-3.5" />
                                Download
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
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
                      className={`flex-1 px-4 py-2.5 rounded-full border text-sm outline-none ${
                        isDark
                          ? "bg-slate-800 border-slate-700 text-white"
                          : "bg-white border-gray-300 text-gray-800"
                      }`}
                    />
                    <button
                      type="submit"
                      disabled={postingComment || !commentText.trim()}
                      className="px-5 py-2.5 rounded-full text-sm font-bold text-white cursor-pointer hover:opacity-90 disabled:opacity-50"
                      style={{ backgroundColor: item.design.accentColor }}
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

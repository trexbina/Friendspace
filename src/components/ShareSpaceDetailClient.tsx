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
  Pencil,
  Share2,
  TableProperties,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  FILES_TAB,
  NEW_TAB,
  OVERVIEW_ID,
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
import ShareInfoboxCard from "./ShareInfoboxCard";
import ShareSectionForm from "./ShareSectionForm";
import ShareSectionNav from "./ShareSectionNav";
import { ShareText } from "./ShareText";
import { ArrowUp } from "@/components/animate-ui/icons/arrow-up";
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
  const [chosenTab, setChosenTab] = useState<string>(OVERVIEW_ID);
  const [editingId, setEditingId] = useState<string | null>(null);
  const articleRef = useRef<HTMLElement>(null);

  const bannerInputRef = useRef<HTMLInputElement>(null);
  const [savingBanner, setSavingBanner] = useState(false);
  const [removingId, setRemovingId] = useState<number | null>(null);
  const [bannerError, setBannerError] = useState("");

  const [editor, setEditor] = useState({ key: 0, open: false });
  const openEditor = () => setEditor((prev) => ({ key: prev.key + 1, open: true }));

  const isOwner =
    currentUserId !== null && (currentUserId === item.userId || currentUserRole === "admin");

  // Links from an AI app and from the draft notice open the editor.
  useEffect(() => {
    if (!isOwner || new URLSearchParams(window.location.search).get("edit") !== "1") return;
    window.history.replaceState(null, "", window.location.pathname);
    setEditor((prev) => ({ key: prev.key + 1, open: true }));
  }, [isOwner]);

  // The address names the open section, so it can be shared and Back works.
  useEffect(() => {
    const read = () => {
      let id = window.location.hash.slice(1);
      try {
        id = decodeURIComponent(id);
      } catch {
        // A broken link opens the overview.
      }
      setChosenTab(id || OVERVIEW_ID);
      setEditingId(null);
    };
    if (window.location.hash) read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);

  const openSection = (id: string) => {
    setChosenTab(id);
    setEditingId(null);
    const { pathname, hash } = window.location;
    const next = id === OVERVIEW_ID ? "" : `#${encodeURIComponent(id)}`;
    if (id !== NEW_TAB && next !== hash) window.history.pushState(null, "", pathname + next);
    // Far down a long section, the new one starts at its top.
    const top = articleRef.current?.querySelector("nav + div")?.getBoundingClientRect().top ?? 0;
    if (top < 0) window.scrollBy({ top: top - 56 });
  };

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
    const res = await fetch(`/api/sharespace/${item.id}/comments?commentId=${commentId}`, {
      method: "DELETE",
    });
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

  const patchPage = async (body: object): Promise<string | null> => {
    try {
      const res = await fetch(`/api/sharespace/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!data.success || !data.item) return data.error || "Could not save.";
      setItem(data.item);
      return null;
    } catch {
      return "Could not save. Check your connection and try again.";
    }
  };

  const saveSection = async (saved: ShareSpaceSection) => {
    if (saved.id === OVERVIEW_ID) {
      const problem = await patchPage({ description: saved.content });
      if (problem === null) setEditingId(null);
      return problem;
    }
    const isNew = saved.id === NEW_TAB;
    const section = isNew ? { ...saved, id: `sec_${Date.now()}` } : saved;
    const problem = await patchPage({
      sections: isNew
        ? [...item.sections, section]
        : item.sections.map((s) => (s.id === section.id ? section : s)),
    });
    if (problem === null) openSection(section.id);
    return problem;
  };

  const leaveEditing = () =>
    editingId === null || confirm("Leave without saving? Your changes here will be lost.");

  const removeFile = async (file: { id: number; originalName: string }) => {
    if (!confirm(`Remove "${file.originalName}" from this page? This cannot be undone.`)) return;
    setRemovingId(file.id);
    try {
      const res = await fetch(`/api/sharespace/${item.id}/attachments?attachmentId=${file.id}`, {
        method: "DELETE",
      });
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
    if (!confirm("Delete this section?")) return;
    const problem = await patchPage({ sections: item.sections.filter((s) => s.id !== sectionId) });
    if (problem === null) openSection(OVERVIEW_ID);
    else alert(problem);
  };

  const images = item.attachments.filter((a) => a.kind === "image");
  const videos = item.attachments.filter((a) => a.kind === "video");
  const docs = item.attachments.filter(
    (a) => a.kind === "pdf" || a.kind === "sheet" || a.kind === "file"
  );

  const section = item.sections.find((s) => s.id === chosenTab);
  // A section or the last file can be gone, also in an old link.
  const activeId =
    section ||
    (chosenTab === FILES_TAB && docs.length > 0) ||
    (chosenTab === NEW_TAB && editingId === NEW_TAB)
      ? chosenTab
      : OVERVIEW_ID;
  const parent = item.sections.find((s) => s.id === section?.parentId);

  const { design } = item;
  const { accentColor } = design;
  const surface = shareSurface(design);
  const isDark = surface.dark;
  const centered = design.headerAlign === "center";
  const square = design.corners === "square";
  const fontClass = shareFontClass(design.fontStyle);
  const onAccent = isDarkColor(accentColor) ? "#ffffff" : "#111827";
  const onPlain = `color-mix(in srgb, ${accentColor} ${isDark ? "55%, #ffffff" : "85%, #000000"})`;
  const pageWidth =
    design.layoutStyle === "editorial"
      ? "max-w-[1240px]"
      : design.layoutStyle === "compact"
        ? "max-w-[960px]"
        : "max-w-[2200px]";
  const smallButton = `inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
    isDark
      ? "bg-slate-800 text-slate-200 hover:bg-slate-700"
      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
  }`;
  const infoboxPicture = item.infobox.image ?? item.emblemImage;
  const hasInfobox =
    design.infobox === "show" && (infoboxPicture !== null || item.infobox.rows.length > 0);
  const links = {
    sections: [{ id: OVERVIEW_ID, title: "Overview" }, ...item.sections],
    onSection: openSection,
  };
  const editing =
    editingId === null
      ? null
      : editingId === OVERVIEW_ID
        ? { id: OVERVIEW_ID, title: "", content: item.description }
        : editingId === NEW_TAB
          ? { id: NEW_TAB, title: "", content: "" }
          : (section ?? null);

  return (
    <div className="relative isolate">
      {design.backdrop === "banner" && (
        <div aria-hidden className="absolute inset-0 -z-10">
          <div className="sticky top-0 h-screen">
            <ShareBanner image={item.bannerImage} design={design} />
          </div>
        </div>
      )}
      <div className={`${pageWidth} mx-auto px-2 sm:px-6 lg:px-10 pb-12`}>
        <header
          className={`flex flex-col justify-between gap-6 pt-4 ${
            design.bannerHeight === "short"
              ? "min-h-[130px]"
              : design.bannerHeight === "tall"
                ? "min-h-[300px] sm:min-h-[420px]"
                : "min-h-[200px] sm:min-h-[260px]"
          }`}
        >
          {design.backdrop === "plain" && (
            <div
              aria-hidden
              className={`absolute inset-x-0 top-0 -z-10 ${
                design.bannerHeight === "short"
                  ? "h-[210px]"
                  : design.bannerHeight === "tall"
                    ? "h-[400px] sm:h-[520px]"
                    : "h-[290px] sm:h-[350px]"
              }`}
            >
              <ShareBanner image={item.bannerImage} design={design} />
            </div>
          )}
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
                    style={{ backgroundColor: accentColor, color: onAccent }}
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

          {isOwner && (
            <div className="self-end mb-4 flex flex-col items-end gap-2">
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
        </header>

        {isOwner && editor.key > 0 && (
          <ShareSpaceEditor
            key={editor.key}
            open={editor.open}
            item={item}
            onOpenChange={(open) => setEditor((prev) => ({ ...prev, open }))}
            onFilesChanged={setItem}
            onSaved={(saved) => {
              setItem(saved);
              openSection(OVERVIEW_ID);
              setEditor((prev) => ({ ...prev, open: false }));
            }}
          />
        )}

        {currentUserId === item.userId && (
          <AiDraftNotice pageId={item.id} paused={editor.open} onOpen={openEditor} />
        )}

        <article
          ref={articleRef}
          className={`overflow-clip border shadow-2xl ${square ? "" : "rounded-2xl"} ${
            isDark ? "text-slate-100 border-slate-700" : "text-gray-900 border-gray-200"
          }`}
          style={{ ...surface.style, "--share-link": onPlain } as React.CSSProperties}
        >
          <div
            className={`flex flex-col gap-4 px-4 sm:px-8 py-5 bg-gray-900 text-white ${
              centered ? "items-center text-center" : "sm:flex-row sm:items-center"
            }`}
          >
            <ShareEmblem
              emblemImage={item.emblemImage}
              emblemIcon={design.emblemIcon}
              accentColor={accentColor}
              title={item.title}
              size="lg"
            />
            <div className="flex-1 min-w-0">
              <h1
                className={`text-3xl sm:text-4xl font-extrabold tracking-tight break-words ${fontClass}`}
              >
                {item.title}
              </h1>
              {item.tagline && (
                <p className={`mt-1 text-base sm:text-lg text-gray-200 break-words ${fontClass}`}>
                  {item.tagline}
                </p>
              )}
              <div
                className={`mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-gray-300 ${
                  centered ? "justify-center" : ""
                }`}
              >
                <span className="inline-flex items-center gap-1.5 capitalize">
                  {item.visibility === "public" ? (
                    <Globe className="w-3.5 h-3.5" />
                  ) : item.visibility === "friends" ? (
                    <Users className="w-3.5 h-3.5" />
                  ) : (
                    <Lock className="w-3.5 h-3.5" />
                  )}
                  {item.visibility === "friends" ? "Only Friends" : item.visibility}
                </span>
                <span>{item.category}</span>
                <span>
                  {item.sections.length + 1} {item.sections.length === 0 ? "section" : "sections"}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleUpvote}
              aria-pressed={item.upvoted}
              onMouseEnter={() => setHoveredUpvote(true)}
              onMouseLeave={() => setHoveredUpvote(false)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full font-bold text-sm cursor-pointer shadow-md shrink-0 self-start sm:self-auto hover:opacity-90"
              style={
                item.upvoted
                  ? { backgroundColor: accentColor, color: onAccent }
                  : { backgroundColor: "#ffffff", color: "#111827" }
              }
            >
              <ArrowUp size={18} animate={hoveredUpvote} />
              <span>{item.upvoted ? "Upvoted" : "Upvote"}</span>
              <span className="px-2 py-0.5 rounded-full text-xs bg-black/10">
                {item.upvotesCount}
              </span>
            </button>
          </div>

          <ShareSectionNav
            sections={item.sections}
            activeId={activeId}
            filesCount={docs.length}
            canAdd={isOwner && item.sections.length < 20}
            accentColor={accentColor}
            onAccent={onAccent}
            onSelect={(id) => leaveEditing() && openSection(id)}
            onAdd={() => {
              if (!leaveEditing()) return;
              openSection(NEW_TAB);
              setEditingId(NEW_TAB);
            }}
          />

          <div className="px-4 sm:px-8 pt-6 pb-8">
            {parent && (
              <button
                type="button"
                onClick={() => leaveEditing() && openSection(parent.id)}
                className="mb-1 text-sm font-semibold text-[var(--share-link)] hover:underline cursor-pointer"
              >
                {parent.title}
              </button>
            )}
            <div
              className={`flex flex-wrap items-end justify-between gap-3 pb-3 mb-5 border-b ${
                isDark ? "border-slate-700" : "border-gray-300"
              }`}
            >
              <h2
                className={`min-w-0 text-2xl sm:text-3xl font-extrabold break-words ${fontClass}`}
              >
                {activeId === FILES_TAB
                  ? `Files (${docs.length})`
                  : activeId === NEW_TAB
                    ? "New section"
                    : (section?.title ?? "Overview")}
              </h2>
              {isOwner && !editing && activeId !== FILES_TAB && (
                <div className="flex flex-wrap items-center gap-2">
                  {activeId === OVERVIEW_ID && !hasInfobox && design.infobox === "show" && (
                    <button type="button" onClick={openEditor} className={smallButton}>
                      <TableProperties className="w-3.5 h-3.5" /> Add info box
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditingId(activeId)}
                    className={smallButton}
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                  {section && (
                    <button
                      type="button"
                      onClick={() => handleDeleteSection(section.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-red-50 text-red-700 hover:bg-red-100 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                  )}
                </div>
              )}
            </div>

            {activeId === OVERVIEW_ID && !editing && (
              <div
                className={`flex flex-wrap items-center gap-x-3 gap-y-1 mb-5 text-sm ${
                  isDark ? "text-slate-300" : "text-gray-600"
                }`}
              >
                <img
                  src={item.author.avatarUrl}
                  alt=""
                  className="w-8 h-8 rounded-full object-cover"
                />
                {item.author.id > 0 ? (
                  <Link
                    href={`/profile/${item.author.id}`}
                    className={`font-bold hover:underline ${isDark ? "text-white" : "text-gray-900"}`}
                  >
                    {item.author.fullName}
                  </Link>
                ) : (
                  <span className="font-bold">{item.author.fullName}</span>
                )}
                <span suppressHydrationWarning>Published {formatRelativeTime(item.createdAt)}</span>
                <span>
                  {item.attachments.length} {item.attachments.length === 1 ? "file" : "files"}
                </span>
                <span>
                  {item.commentsCount} {item.commentsCount === 1 ? "comment" : "comments"}
                </span>
              </div>
            )}

            {editing ? (
              <ShareSectionForm
                key={editing.id}
                section={editing}
                isOverview={editing.id === OVERVIEW_ID}
                sections={item.sections}
                dark={isDark}
                accentColor={accentColor}
                onAccent={onAccent}
                onSave={saveSection}
                onCancel={() =>
                  editing.id === NEW_TAB ? openSection(OVERVIEW_ID) : setEditingId(null)
                }
              />
            ) : activeId === FILES_TAB ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                {docs.map((doc) => (
                  <div
                    key={doc.id}
                    className={`p-3.5 rounded-2xl border flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 ${
                      isDark ? "bg-slate-800 border-slate-700" : "bg-gray-50 border-gray-200"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-white border border-gray-200 flex items-center justify-center shrink-0">
                        <AttachmentKindIcon kind={doc.kind} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold truncate">{doc.originalName}</div>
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
                          style={{ backgroundColor: accentColor, color: onAccent }}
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
            ) : (
              <div
                className={`flow-root text-base sm:text-[17px] leading-7 sm:leading-8 ${fontClass} ${
                  isDark ? "text-slate-200" : "text-gray-800"
                }`}
              >
                {!section && hasInfobox && (
                  <ShareInfoboxCard
                    title={item.title}
                    infobox={item.infobox}
                    picture={infoboxPicture}
                    extraRows={[{ label: "Category", value: item.category }]}
                    accentColor={accentColor}
                    onAccent={onAccent}
                    dark={isDark}
                    square={square}
                    onOpenPicture={setLightboxSrc}
                    onEdit={isOwner ? openEditor : undefined}
                    {...links}
                  />
                )}
                {section && !section.content ? (
                  <p className={isDark ? "text-slate-400" : "text-gray-500"}>
                    Nothing is written here yet.
                  </p>
                ) : (
                  <ShareText value={section ? section.content : item.description} {...links} />
                )}
              </div>
            )}

            {/* Videos */}
            {videos.length > 0 && (
              <div className="mt-8 space-y-3">
                <h3 className="text-lg font-bold">Videos</h3>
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
                        className="w-full max-h-[600px]"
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
            {images.length > 0 && (
              <div className="mt-8 space-y-3">
                <h3 className="text-lg font-bold">Images ({images.length})</h3>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] gap-3">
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

            {/* Comments Section */}
            <section
              className={`mt-10 pt-8 border-t ${isDark ? "border-slate-800" : "border-gray-200"}`}
            >
              <div className="flex items-center gap-2 mb-4">
                <MessageSquare className="w-5 h-5" style={{ color: accentColor }} />
                <h3 className="text-lg font-bold">Discussion ({comments.length})</h3>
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
                        style={{ backgroundColor: accentColor, color: onAccent }}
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
                                  style={{ color: accentColor }}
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
                              <p className="text-sm mt-1 whitespace-pre-wrap">{c.commentText}</p>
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
              <iframe src={previewPdfUrl} title="PDF Preview" className="w-full flex-1 border-0" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

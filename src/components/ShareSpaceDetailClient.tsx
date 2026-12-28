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
  Palette,
  Pencil,
  Bot,
  Settings2,
  Share2,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  FILES_TAB,
  OVERVIEW_ID,
  SHARE_SPACE_CATEGORIES,
  formatBytes,
  isDarkColor,
  shareFontClass,
  shareSurface,
} from "@/lib/sharespace";
import { talkBlock } from "@/lib/groups";
import type { SerializedShareSpace } from "@/lib/sharespace-server";
import { SHARE_SPACE_TEMPLATES } from "@/lib/sharespace-templates";
import { AttachmentKindIcon, ShareBanner, ShareEmblem } from "./ShareEmblem";
import AiDraftNotice from "./AiDraftNotice";
import ShareEditNav from "./ShareEditNav";
import ShareEditPanel, { EDIT_PANELS, type EditPanel } from "./ShareEditPanel";
import ShareFilesEditor from "./ShareFilesEditor";
import ShareInfoboxCard from "./ShareInfoboxCard";
import ShareInfoboxEditor from "./ShareInfoboxEditor";
import ShareSectionNav from "./ShareSectionNav";
import ShareSectionTools from "./ShareSectionTools";
import { ShareText } from "./ShareText";
import ShareTextEditor from "./ShareTextEditor";
import { useShareDraft } from "./useShareDraft";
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

const PANEL_ICONS = { design: Palette, settings: Settings2, ai: Bot };

interface ShareSpaceDetailClientProps {
  initialItem: SerializedShareSpace;
  /** A page that is being written and was never saved. */
  isNew?: boolean;
  /** Tools to open first on a new page. */
  initialPanel?: EditPanel | null;
  currentUserId: number | null;
  currentUserRole: string | null;
}

export default function ShareSpaceDetailClient({
  initialItem,
  isNew = false,
  initialPanel = null,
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
  const articleRef = useRef<HTMLElement>(null);

  const bannerInputRef = useRef<HTMLInputElement>(null);
  const [savingBanner, setSavingBanner] = useState(false);
  const [removingId, setRemovingId] = useState<number | null>(null);
  const [bannerError, setBannerError] = useState("");

  const [editing, setEditing] = useState(isNew);
  const [panel, setPanel] = useState<EditPanel | null>(initialPanel);
  const [addingImage, setAddingImage] = useState(false);
  const [editError, setEditError] = useState("");
  const edit = useShareDraft(item, { isNew, onFilesChanged: setItem });
  const { draft } = edit;
  /** What the page shows: the saved version, or the one being written. */
  const page = editing
    ? { ...item, ...draft, emblemImage: edit.emblemUrl, bannerImage: edit.bannerUrl }
    : item;
  const busy = edit.saving || edit.uploadingFiles || addingImage;

  const isOwner =
    currentUserId !== null && (currentUserId === item.userId || currentUserRole === "admin");

  const { group } = item;
  const backHref = group ? `/groups/${group.id}?tab=spaces` : "/sharespace";
  const blocked = talkBlock(group);
  const canDelete = isOwner || Boolean(group?.can.includes("moderate"));

  const startEditing = (openPanel: EditPanel | null = null) => {
    if (!editing) edit.reset(item);
    setEditError("");
    setPanel(openPanel);
    setEditing(true);
  };
  const startRef = useRef(startEditing);
  startRef.current = startEditing;

  // Links from an AI app and from the draft notice open the editor.
  useEffect(() => {
    if (!isOwner || new URLSearchParams(window.location.search).get("edit") !== "1") return;
    window.history.replaceState(null, "", window.location.pathname);
    startRef.current("ai");
  }, [isOwner]);

  const cancelEditing = () => {
    if (edit.dirty && !confirm("Leave without saving? Your changes will be lost.")) return;
    if (isNew) return router.push(backHref);
    setEditing(false);
    setPanel(null);
    // The open section may never have been saved.
    if (!item.sections.some((s) => s.id === chosenTab)) openSection(OVERVIEW_ID, false);
  };

  const savePage = async () => {
    if (busy) return;
    setEditError("");
    const result = await edit.save();
    if ("error" in result) {
      setEditError(result.error);
      if (result.section) setChosenTab(result.section);
      return;
    }
    if (isNew) return router.replace(`/sharespace/${result.item.id}`);
    setItem(result.item);
    setEditing(false);
    setPanel(null);
    openSection(
      result.item.sections.some((s) => s.id === chosenTab) ? chosenTab : OVERVIEW_ID,
      false,
    );
  };
  const saveRef = useRef(savePage);
  saveRef.current = savePage;

  useEffect(() => {
    if (!editing) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "s") return;
      e.preventDefault();
      saveRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editing]);

  // Asks before unsaved changes are lost, also for links inside the app.
  const unsaved = editing && edit.dirty;
  useEffect(() => {
    if (!unsaved) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element).closest?.("a[href]");
      if (!link || link.getAttribute("target") === "_blank" || e.ctrlKey || e.metaKey) return;
      if (confirm("Leave without saving? Your changes will be lost.")) return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", onClick, true);
    };
  }, [unsaved]);

  const addSection = (parentId?: string) => {
    if (!editing) startEditing();
    const id = `sec_${Date.now()}`;
    edit.setSections((all) => [
      ...all,
      { id, title: "", content: "", ...(parentId && { parentId }) },
    ]);
    setChosenTab(id);
  };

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
    };
    if (window.location.hash) read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);

  const openSection = (id: string, addToHistory = true) => {
    setChosenTab(id);
    const { pathname, hash } = window.location;
    const next = id === OVERVIEW_ID ? "" : `#${encodeURIComponent(id)}`;
    if (next !== hash) {
      window.history[addToHistory ? "pushState" : "replaceState"](null, "", pathname + next);
    }
    // Far down a long section, the new one starts at its top.
    const top = articleRef.current?.querySelector("nav + div")?.getBoundingClientRect().top ?? 0;
    if (top < 0) window.scrollBy({ top: top - 56 });
  };

  useEffect(() => {
    if (isNew) return;
    fetch(`/api/sharespace/${item.id}/comments`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setComments(d.comments || []);
      })
      .catch(() => {});
  }, [item.id, isNew]);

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
        "PATCH",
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
    if (blocked && group) {
      if (!group.isMember) router.push(`/groups/${group.id}`);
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
      router.push(backHref);
    } else {
      alert(data.error || "Could not delete.");
    }
  };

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

  const images = item.attachments.filter((a) => a.kind === "image");
  const videos = item.attachments.filter((a) => a.kind === "video");
  const docs = item.attachments.filter(
    (a) => a.kind === "pdf" || a.kind === "sheet" || a.kind === "file",
  );

  const section = page.sections.find((s) => s.id === chosenTab);
  // A section or the last file can be gone, also in an old link.
  const activeId =
    section || (chosenTab === FILES_TAB && (editing || docs.length > 0)) ? chosenTab : OVERVIEW_ID;
  const parent = page.sections.find((s) => s.id === section?.parentId);

  const { design } = page;
  const { accentColor } = design;
  const surface = shareSurface(design);
  const isDark = surface.dark;
  const centered = design.headerAlign === "center";
  const square = design.corners === "square";
  const fontClass = shareFontClass(design.fontStyle);
  const onAccent = isDarkColor(accentColor) ? "#ffffff" : "#111827";
  const onPlain = `color-mix(in srgb, ${accentColor} ${isDark ? "55%, #ffffff" : "85%, #000000"})`;
  const pageWidth =
    panel !== null
      ? "max-w-[2200px]"
      : design.layoutStyle === "editorial"
        ? "max-w-[1240px]"
        : design.layoutStyle === "compact"
          ? "max-w-[960px]"
          : "max-w-[2200px]";
  const infoboxPicture = page.infobox.image ?? page.emblemImage;
  const hasInfobox =
    design.infobox === "show" && (infoboxPicture !== null || page.infobox.rows.length > 0);
  const links = {
    sections: [{ id: OVERVIEW_ID, title: "Overview" }, ...page.sections],
    onSection: (id: string) => openSection(id),
  };
  const editableFiles = isNew
    ? edit.files.map((f, i) => ({
        key: i,
        kind: f.type.startsWith("image/")
          ? "image"
          : f.type.startsWith("video/")
            ? "video"
            : f.type === "application/pdf"
              ? "pdf"
              : "file",
        name: f.name,
        size: f.size,
        remove: () => edit.removeNewFile(i),
      }))
    : item.attachments.map((a) => ({
        key: a.id,
        kind: a.kind,
        name: a.originalName,
        size: a.fileSize,
        remove: () => removeFile(a),
      }));
  const showTemplates = isNew && !draft.title && !draft.description && draft.sections.length === 0;
  const headerField =
    "block w-full px-3 py-1.5 -mx-1 rounded-xl border-2 border-dashed border-white/35 bg-transparent resize-none [field-sizing:content] outline-none placeholder:text-white/50 focus:border-solid focus:border-white";

  return (
    <div className="relative isolate">
      {design.backdrop === "banner" && (
        <div aria-hidden className="absolute inset-0 -z-10">
          <div className="sticky top-0 h-screen">
            <ShareBanner image={page.bannerImage} design={design} />
          </div>
        </div>
      )}
      {editing && (
        <div
          role="region"
          aria-label="Edit tools"
          className="sticky top-0 z-30 border-b border-gray-200 bg-white text-gray-900 shadow-md"
        >
          <div className="px-3 sm:px-6 lg:px-10 py-2 flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="hidden md:block text-sm">
              <div className="font-bold">{isNew ? "New Share Space" : "Editing this page"}</div>
              <div className="text-gray-600">
                {edit.dirty ? "Not saved yet" : "Click any text to change it"}
              </div>
            </div>
            <div
              role="group"
              aria-label="Page tools"
              className="flex items-center gap-1 md:mx-auto"
            >
              {(Object.keys(EDIT_PANELS) as EditPanel[]).map((id) => {
                const Icon = PANEL_ICONS[id];
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={panel === id}
                    onClick={() => setPanel(panel === id ? null : id)}
                    className={`inline-flex items-center gap-2 h-10 px-3 sm:px-4 rounded-lg text-sm font-semibold cursor-pointer ${
                      panel === id ? "bg-gray-900 text-white" : "hover:bg-gray-100"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {id === "ai" ? (
                      <span>
                        <span className="hidden sm:inline">Write with </span>AI
                      </span>
                    ) : (
                      EDIT_PANELS[id]
                    )}
                  </button>
                );
              })}
            </div>
            <div className="ml-auto md:ml-0 flex items-center gap-2">
              <button
                type="button"
                onClick={cancelEditing}
                className="h-10 px-4 rounded-full text-sm font-semibold text-gray-700 hover:bg-gray-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={savePage}
                className="h-10 px-7 rounded-full bg-[var(--theme-color)] text-white text-sm font-bold hover:opacity-90 cursor-pointer disabled:opacity-50"
              >
                {edit.saving ? "Saving..." : isNew ? "Publish" : "Save"}
              </button>
            </div>
            {editError && (
              <p role="alert" className="w-full text-sm font-semibold text-red-700">
                {editError}
              </p>
            )}
          </div>
        </div>
      )}
      <div
        className={`${pageWidth} mx-auto px-2 sm:px-6 lg:px-10 ${
          panel ? "pb-[62dvh] lg:pb-12" : "pb-12"
        } ${editing ? "[--edit-bar:104px] md:[--edit-bar:62px]" : ""}`}
      >
        <header
          className={`flex flex-col justify-between gap-6 pt-4 ${
            // The full banner only matters while its design is changed.
            (editing && panel !== "design") || design.bannerHeight === "short"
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
              <ShareBanner image={page.bannerImage} design={design} />
            </div>
          )}
          <div
            className={`flex flex-wrap items-center justify-between gap-3 ${editing ? "hidden" : ""}`}
          >
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 shadow-sm"
            >
              <ArrowLeft className="w-4 h-4" />
              {group ? group.name : "Back to Share Space"}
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
                    onClick={() => startEditing()}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-sm font-bold cursor-pointer hover:opacity-90 shadow-sm"
                    style={{ backgroundColor: accentColor, color: onAccent }}
                  >
                    <Pencil className="w-4 h-4" />
                    Edit page
                  </button>
                </>
              )}
              {canDelete && (
                  <button
                    type="button"
                    onClick={handleDeleteShareSpace}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-red-50 text-red-600 border border-red-200 text-xs font-semibold hover:bg-red-100 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
              )}
            </div>
          </div>

          {isOwner && (
            <div className="self-end mt-auto mb-4 flex flex-col items-end gap-2">
              {bannerError && (
                <p
                  role="alert"
                  className="px-3 py-1.5 rounded-lg bg-white text-sm font-medium text-red-600 shadow"
                >
                  {bannerError}
                </p>
              )}
              <div className="flex items-center gap-2">
                {page.bannerImage && (
                  <button
                    type="button"
                    disabled={savingBanner}
                    onClick={() => {
                      if (editing) edit.pickBanner(null);
                      else if (confirm("Remove the banner photo?")) saveBanner(null);
                    }}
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
                  {savingBanner ? "Saving..." : page.bannerImage ? "Change banner" : "Add banner"}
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
                  if (file) (editing ? edit.pickBanner : saveBanner)(file);
                  e.target.value = "";
                }}
              />
            </div>
          )}
        </header>

        {currentUserId === item.userId && (
          <div className="mb-5">
            <AiDraftNotice
              pageId={isNew ? undefined : item.id}
              paused={panel === "ai"}
              onOpen={() => (editing ? setPanel("ai") : startEditing("ai"))}
            />
          </div>
        )}

        {showTemplates && (
          <div
            role="group"
            aria-label="Templates"
            className="mb-5 p-5 rounded-2xl border border-gray-200 bg-white text-gray-900 shadow-lg"
          >
            <h2 className="text-base font-bold">
              Start from a template, or write on the empty page below
            </h2>
            <div className="mt-3 grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {SHARE_SPACE_TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => edit.applyTemplate(t)}
                  className="p-3.5 rounded-xl border border-gray-200 text-left hover:border-gray-900 cursor-pointer"
                >
                  <div className="text-sm font-bold">{t.label}</div>
                  <div className="mt-0.5 text-sm text-gray-600">{t.hint}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        <div
          className={
            panel ? "lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-5" : ""
          }
        >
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
              <div className="shrink-0 flex flex-col items-center gap-2">
                <ShareEmblem
                  emblemImage={page.emblemImage}
                  emblemIcon={design.emblemIcon}
                  accentColor={accentColor}
                  title={page.title}
                  size="lg"
                />
                {editing && (
                  <button
                    type="button"
                    onClick={() => {
                      setPanel("design");
                      setTimeout(
                        () =>
                          document
                            .getElementById("share-design-icon")
                            ?.scrollIntoView({ block: "start" }),
                        50,
                      );
                    }}
                    className="text-sm font-semibold underline underline-offset-4 cursor-pointer"
                  >
                    Change icon
                  </button>
                )}
              </div>
              {editing && (
                <div className={`w-full sm:w-auto flex-1 min-w-0 space-y-2 ${fontClass}`}>
                  <textarea
                    rows={1}
                    maxLength={140}
                    aria-label="Title"
                    value={draft.title}
                    onChange={(e) => edit.set({ title: e.target.value.replace(/\n/g, " ") })}
                    placeholder="Name your idea"
                    className={`${headerField} text-3xl sm:text-4xl font-extrabold tracking-tight ${
                      centered ? "text-center" : ""
                    }`}
                  />
                  <textarea
                    rows={1}
                    maxLength={160}
                    aria-label="Tagline"
                    value={draft.tagline}
                    onChange={(e) => edit.set({ tagline: e.target.value.replace(/\n/g, " ") })}
                    placeholder="One short line under the title"
                    className={`${headerField} text-base sm:text-lg ${centered ? "text-center" : ""}`}
                  />
                  <label className="inline-flex items-center gap-2 font-sans text-sm font-semibold">
                    Category
                    <select
                      value={draft.category}
                      onChange={(e) => edit.set({ category: e.target.value })}
                      className="h-9 px-3 rounded-lg border border-white/35 bg-gray-800 text-white cursor-pointer"
                    >
                      {SHARE_SPACE_CATEGORIES.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                </div>
              )}
              {!editing && (
                <>
                  <div className="flex-1 min-w-0">
                    <h1
                      className={`text-3xl sm:text-4xl font-extrabold tracking-tight break-words ${fontClass}`}
                    >
                      {item.title}
                    </h1>
                    {item.tagline && (
                      <p
                        className={`mt-1 text-base sm:text-lg text-gray-200 break-words ${fontClass}`}
                      >
                        {item.tagline}
                      </p>
                    )}
                    <div
                      className={`mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-gray-300 ${
                        centered ? "justify-center" : ""
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 capitalize">
                        {item.visibility === "public" || group?.isPrivate === false ? (
                          <Globe className="w-3.5 h-3.5" />
                        ) : item.visibility === "friends" ? (
                          <Users className="w-3.5 h-3.5" />
                        ) : (
                          <Lock className="w-3.5 h-3.5" />
                        )}
                        {group
                          ? group.isPrivate
                            ? "Group members"
                            : "Public group"
                          : item.visibility === "friends"
                          ? "Only Friends"
                          : item.visibility}
                      </span>
                      <span>{item.category}</span>
                      <span>
                        {item.sections.length + 1}{" "}
                        {item.sections.length === 0 ? "section" : "sections"}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={toggleUpvote}
                    aria-pressed={item.upvoted}
                    title={(currentUserId && blocked) || undefined}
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
                </>
              )}
            </div>

            {editing ? (
              <ShareEditNav
                sections={draft.sections}
                activeId={activeId}
                filesCount={editableFiles.length}
                canAdd={draft.sections.length < 20}
                accentColor={accentColor}
                onAccent={onAccent}
                dark={isDark}
                onSelect={setChosenTab}
                onAdd={addSection}
              />
            ) : (
              <ShareSectionNav
                sections={item.sections}
                activeId={activeId}
                filesCount={docs.length}
                canAdd={isOwner && item.sections.length < 20}
                accentColor={accentColor}
                onAccent={onAccent}
                onSelect={openSection}
                onAdd={() => addSection()}
              />
            )}

            <div className="px-4 sm:px-8 pt-6 pb-8">
              {parent && !editing && (
                <button
                  type="button"
                  onClick={() => openSection(parent.id)}
                  className="mb-1 text-sm font-semibold text-[var(--share-link)] hover:underline cursor-pointer"
                >
                  {parent.title}
                </button>
              )}
              {editing && section ? (
                <ShareSectionTools
                  key={section.id}
                  section={section}
                  sections={draft.sections}
                  dark={isDark}
                  fontClass={fontClass}
                  onChange={(patch) => edit.setSection(section.id, patch)}
                  onSections={edit.setSections}
                  onRemoved={() => setChosenTab(section.parentId ?? OVERVIEW_ID)}
                />
              ) : (
                <div
                  className={`flex flex-wrap items-end justify-between gap-3 pb-3 mb-5 border-b ${
                    isDark ? "border-slate-700" : "border-gray-300"
                  }`}
                >
                  <h2
                    className={`min-w-0 text-2xl sm:text-3xl font-extrabold break-words ${fontClass}`}
                  >
                    {activeId === FILES_TAB
                      ? `Files (${editing ? editableFiles.length : docs.length})`
                      : (section?.title ?? "Overview")}
                  </h2>
                  {isOwner && !editing && activeId !== FILES_TAB && (
                    <button
                      type="button"
                      onClick={() => startEditing()}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold cursor-pointer ${
                        isDark
                          ? "bg-slate-800 text-slate-200 hover:bg-slate-700"
                          : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                      }`}
                    >
                      <Pencil className="w-4 h-4" /> Edit
                    </button>
                  )}
                </div>
              )}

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
                  <span suppressHydrationWarning>
                    Published {formatRelativeTime(item.createdAt)}
                  </span>
                  <span>
                    {item.attachments.length} {item.attachments.length === 1 ? "file" : "files"}
                  </span>
                  <span>
                    {item.commentsCount} {item.commentsCount === 1 ? "comment" : "comments"}
                  </span>
                </div>
              )}

              {editing && activeId === FILES_TAB ? (
                <ShareFilesEditor
                  files={editableFiles}
                  usedBytes={edit.usedBytes}
                  uploading={edit.uploadingFiles}
                  savesRightAway={!isNew}
                  onAdd={edit.addFiles}
                />
              ) : editing ? (
                <div
                  className={`flex flex-col md:flex-row-reverse md:items-start gap-6 lg:gap-8 text-base sm:text-[17px] leading-7 sm:leading-8 ${fontClass}`}
                >
                  {!section && (
                    <ShareInfoboxEditor
                      title={draft.title}
                      infobox={draft.infobox}
                      iconPhoto={page.emblemImage}
                      hidden={design.infobox === "hide"}
                      accentColor={accentColor}
                      onAccent={onAccent}
                      dark={isDark}
                      square={square}
                      onChange={edit.setInfobox}
                      onHidden={(hidden) => edit.setDesign({ infobox: hidden ? "hide" : "show" })}
                      onUploading={setAddingImage}
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <ShareTextEditor
                      key={`${activeId}:${edit.revision}`}
                      initial={section ? section.content : draft.description}
                      label={section ? "Section text" : "Overview text"}
                      placeholder={
                        section
                          ? "Write this section..."
                          : "What is it, who is it for, and why does it matter?"
                      }
                      dark={isDark}
                      sections={draft.sections}
                      onChange={(text) =>
                        section
                          ? edit.setSection(section.id, { content: text })
                          : edit.set({ description: text })
                      }
                      onUploading={setAddingImage}
                    />
                  </div>
                </div>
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
                      onEdit={isOwner ? () => startEditing() : undefined}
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
              {!editing && videos.length > 0 && (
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
              {!editing && images.length > 0 && (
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
              {!editing && (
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
                      {currentUserId && group?.isMember && blocked ? (
                        <p className="text-sm text-gray-500 mb-5">{blocked}</p>
                      ) : currentUserId && group && blocked ? (
                        <p className="text-sm text-gray-500 mb-5">
                          <Link href={`/groups/${group.id}`} className="font-semibold underline">
                            Join {group.name}
                          </Link>{" "}
                          to upvote or leave a comment.
                        </p>
                      ) : currentUserId ? (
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
                                group?.can.includes("moderate") ||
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
              )}
            </div>
          </article>
          {panel && (
            <ShareEditPanel
              panel={panel}
              pageId={isNew ? undefined : item.id}
              group={group}
              edit={edit}
              onClose={() => setPanel(null)}
            />
          )}
        </div>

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

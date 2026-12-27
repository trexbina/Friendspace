"use client";

import React, { useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  Globe,
  Lock,
  Plus,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import {
  DEFAULT_SHARE_DESIGN,
  EMPTY_INFOBOX,
  INFOBOX_MAX_ROWS,
  SHARE_EMBLEM_ICONS,
  SHARE_SPACE_CATEGORIES,
  SHARE_SPACE_MAX_BYTES,
  SHARE_THEMES,
  ShareInfobox,
  ShareSpaceDesign,
  ShareSpaceSection,
  ShareVisibility,
  formatBytes,
  isDarkColor,
} from "@/lib/sharespace";
import type { SerializedShareSpace } from "@/lib/sharespace-server";
import { SHARE_SPACE_TEMPLATES, ShareSpaceTemplate } from "@/lib/sharespace-templates";
import type { AiDraft } from "@/lib/ai-draft";
import { sendForm } from "@/lib/upload-client";
import AiAssistant from "./AiAssistant";
import {
  ACCENT_COLORS,
  BACKGROUND_COLORS,
  Choice,
  ColorField,
  GradientPicker,
  ImageButton,
  LABEL,
  ThemePicker,
} from "./DesignControls";
import { AttachmentKindIcon, EMBLEM_ICONS } from "./ShareEmblem";
import { SectionMenuSelect } from "./ShareSectionForm";
import { ShareTextEditor } from "./ShareText";
import ShareSpacePreview from "./ShareSpacePreview";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";

const FILE_TYPES =
  "image/*,video/*,.pdf,.csv,.xls,.xlsx,.ods,.doc,.docx,.ppt,.pptx,.txt,.md";

const INPUT =
  "w-full px-4 py-2.5 rounded-xl border border-gray-300 bg-white text-sm text-gray-900 outline-none focus:border-[var(--theme-color)] focus:ring-2 focus:ring-[var(--theme-color)]/20";

interface Draft {
  title: string;
  tagline: string;
  category: string;
  description: string;
  sections: ShareSpaceSection[];
  infobox: ShareInfobox;
  design: ShareSpaceDesign;
  visibility: ShareVisibility;
  allowComments: boolean;
  allowDownloads: boolean;
  showAuthor: boolean;
}

const EMPTY_DRAFT: Draft = {
  title: "",
  tagline: "",
  category: "Idea",
  description: "",
  sections: [],
  infobox: EMPTY_INFOBOX,
  design: DEFAULT_SHARE_DESIGN,
  visibility: "public",
  allowComments: true,
  allowDownloads: true,
  showAuthor: true,
};

const draftFromItem = (item: SerializedShareSpace): Draft => ({
  title: item.title,
  tagline: item.tagline,
  category: item.category,
  description: item.description,
  sections: item.sections,
  infobox: item.infobox,
  design: item.design,
  visibility: item.visibility as ShareVisibility,
  allowComments: item.allowComments,
  allowDownloads: item.allowDownloads,
  showAuthor: item.showAuthor,
});

const draftFromTemplate = (t: ShareSpaceTemplate): Draft => ({
  ...EMPTY_DRAFT,
  title: t.title,
  tagline: t.tagline,
  category: t.category,
  description: t.description,
  sections: t.sections.map((s, i) => ({ id: `sec_${t.id}_${i}`, ...s })),
  design: { ...DEFAULT_SHARE_DESIGN, ...t.design },
});

/** A photo picked in this editor, or null when an existing one was removed. */
type PickedImage = { file: File; url: string } | null | undefined;

interface ShareSpaceEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The Share Space to edit. Leave out to create a new one. */
  item?: SerializedShareSpace;
  /** Fills a new Share Space with a starting point. */
  template?: ShareSpaceTemplate;
  onSaved: (item: SerializedShareSpace) => void;
  /** Called when files are added to or removed from an existing Share Space. */
  onFilesChanged?: (item: SerializedShareSpace) => void;
}

export default function ShareSpaceEditor({
  open,
  onOpenChange,
  item,
  template,
  onSaved,
  onFilesChanged,
}: ShareSpaceEditorProps) {
  const [draft, setDraft] = useState<Draft>(() =>
    item ? draftFromItem(item) : template ? draftFromTemplate(template) : EMPTY_DRAFT
  );
  const [tab, setTab] = useState<string>(item ? "design" : "content");
  const [files, setFiles] = useState<File[]>([]);
  const [emblem, setEmblem] = useState<PickedImage>(undefined);
  const [banner, setBanner] = useState<PickedImage>(undefined);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [addingImage, setAddingImage] = useState(false);
  // What the form held before an AI draft replaced it.
  const [beforeAi, setBeforeAi] = useState<Draft | null>(null);

  const applyAiDraft = (ai: AiDraft) => {
    const theme = SHARE_THEMES.find((t) => t.id === ai.theme);
    setBeforeAi(draft);
    setDraft({
      ...draft,
      title: ai.title,
      tagline: ai.tagline,
      category: ai.category,
      description: ai.description,
      sections: ai.sections.map((s, i) => ({
        // Keeps the id and the menu place of a tab that is still there.
        ...(draft.sections.find((old) => old.title === s.title) ?? { id: `sec_ai_${Date.now()}_${i}` }),
        ...s,
      })),
      design: { ...draft.design, ...theme?.design },
    });
    setTab("content");
  };

  const { design } = draft;
  const set = (patch: Partial<Draft>) => setDraft((prev) => ({ ...prev, ...patch }));
  const setDesign = (patch: Partial<ShareSpaceDesign>) =>
    setDraft((prev) => ({ ...prev, design: { ...prev.design, ...patch } }));
  const setSection = (index: number, patch: Partial<ShareSpaceSection>) =>
    setDraft((prev) => ({
      ...prev,
      sections: prev.sections.map((s, i) => (i === index ? { ...s, ...patch } : s)),
    }));

  const setInfobox = (patch: Partial<ShareInfobox>) =>
    setDraft((prev) => ({ ...prev, infobox: { ...prev.infobox, ...patch } }));
  const setFact = (index: number, patch: Partial<ShareInfobox["rows"][number]>) =>
    setInfobox({ rows: draft.infobox.rows.map((row, i) => (i === index ? { ...row, ...patch } : row)) });

  const pickInfoboxImage = async (file: File) => {
    setError("");
    setAddingImage(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await sendForm("/api/sharespace/images", fd, { image: "sharespace-design" });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      setInfobox({ image: data.url });
    } catch (err) {
      setError((err instanceof Error && err.message) || "Could not add the picture.");
    } finally {
      setAddingImage(false);
    }
  };

  const emblemUrl = emblem === undefined ? item?.emblemImage ?? null : emblem?.url ?? null;
  const bannerUrl = banner === undefined ? item?.bannerImage ?? null : banner?.url ?? null;

  const pickImage = (
    current: PickedImage,
    update: (next: PickedImage) => void,
    file: File | null
  ) => {
    if (current) URL.revokeObjectURL(current.url);
    update(file ? { file, url: URL.createObjectURL(file) } : null);
  };

  const usedBytes =
    (item?.totalBytes ?? 0) +
    files.reduce((sum, f) => sum + f.size, 0) +
    (emblem?.file.size ?? 0) +
    (banner?.file.size ?? 0);
  const overLimit = usedBytes > SHARE_SPACE_MAX_BYTES;

  const addFiles = async (list: FileList | null) => {
    const added = Array.from(list ?? []);
    if (added.length === 0) return;
    setError("");
    const total = usedBytes + added.reduce((sum, f) => sum + f.size, 0);
    if (total > SHARE_SPACE_MAX_BYTES) {
      setError(`Those files bring this Share Space to ${formatBytes(total)}. The limit is 100 MB.`);
      return;
    }
    if (!item) {
      setFiles((prev) => [...prev, ...added]);
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      for (const f of added) fd.append("files", f);
      const res = await sendForm(`/api/sharespace/${item.id}/attachments`, fd, {
        files: "sharespace-files",
      });
      const data = await res.json();
      if (data.success && data.item) onFilesChanged?.(data.item);
      else setError(data.error || "Could not upload the files.");
    } catch {
      setError("Could not upload the files.");
    } finally {
      setUploading(false);
    }
  };

  const removeAttachment = async (attachmentId: number) => {
    if (!item) return;
    setError("");
    try {
      const res = await fetch(
        `/api/sharespace/${item.id}/attachments?attachmentId=${attachmentId}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (data.success && data.item) onFilesChanged?.(data.item);
      else setError(data.error || "Could not remove the file.");
    } catch {
      setError("Could not remove the file.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!draft.title.trim() || !draft.description.trim()) {
      setTab("content");
      setError("Please add a title and a description.");
      return;
    }
    if (draft.sections.some((s) => !s.title.trim())) {
      setTab("content");
      setError("Every extra tab needs a name.");
      return;
    }
    if (overLimit) {
      setError("The files are over the 100 MB limit. Please remove some.");
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("title", draft.title.trim());
      fd.append("tagline", draft.tagline.trim());
      fd.append("category", draft.category);
      fd.append("description", draft.description.trim());
      fd.append("sections", JSON.stringify(draft.sections));
      fd.append("infobox", JSON.stringify(draft.infobox));
      fd.append("design", JSON.stringify(design));
      fd.append("visibility", draft.visibility);
      fd.append("allowComments", String(draft.allowComments));
      fd.append("allowDownloads", String(draft.allowDownloads));
      fd.append("showAuthor", String(draft.showAuthor));
      if (emblem) fd.append("emblemImage", emblem.file);
      if (banner) fd.append("bannerImage", banner.file);
      if (item && emblem === null) fd.append("removeEmblem", "true");
      if (item && banner === null) fd.append("removeBanner", "true");
      for (const f of files) fd.append("files", f);

      const res = await sendForm(
        item ? `/api/sharespace/${item.id}` : "/api/sharespace",
        fd,
        {
          emblemImage: "sharespace-design",
          bannerImage: "sharespace-design",
          files: "sharespace-files",
        },
        item ? "PATCH" : "POST"
      );
      const data = await res.json();
      if (data.success && data.item) onSaved(data.item);
      else setError(data.error || "Could not save this Share Space.");
    } catch {
      setError("Could not save. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  const canStartFromTemplate =
    !item && !draft.title && !draft.description && draft.sections.length === 0;

  const fileRows = item
    ? item.attachments.map((a) => ({
        key: a.id,
        kind: a.kind,
        name: a.originalName,
        size: a.fileSize,
        remove: () => removeAttachment(a.id),
      }))
    : files.map((f, i) => ({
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
        remove: () => setFiles((prev) => prev.filter((_, j) => j !== i)),
      }));

  const preview = (
    <ShareSpacePreview
      design={design}
      title={draft.title}
      tagline={draft.tagline}
      description={draft.description}
      sections={draft.sections}
      infobox={draft.infobox}
      category={draft.category}
      emblemImage={emblemUrl}
      bannerImage={bannerUrl}
    />
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="block w-[calc(100%-1.5rem)] max-w-[1180px] sm:max-w-[1180px] h-[calc(100dvh-1.5rem)] sm:h-[min(900px,92dvh)] p-0 rounded-[24px] overflow-hidden bg-white">
        <form onSubmit={handleSubmit} noValidate className="h-full flex flex-col">
          <header className="px-5 sm:px-8 pt-5 pb-4 pr-14 border-b border-gray-200">
            <DialogTitle className="text-xl sm:text-2xl font-bold text-gray-900">
              {item ? "Edit Share Space" : "Create a Share Space"}
            </DialogTitle>
            <DialogDescription className="mt-1.5">
              {item
                ? "Changes appear in the preview first. Save to update the page."
                : "Write your idea, choose a look, and decide who can see it."}
            </DialogDescription>
          </header>

          <div className="flex-1 min-h-0 grid lg:grid-cols-[minmax(0,1fr)_400px]">
            <div className="min-h-0 overflow-y-auto px-5 sm:px-8 py-5">
              <AiAssistant pageId={item?.id} onUse={applyAiDraft} />
              {beforeAi && (
                <p className="-mt-2 mb-4 text-sm text-gray-700">
                  The AI draft is in the form. Check it before you publish.{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setDraft(beforeAi);
                      setBeforeAi(null);
                    }}
                    className="font-semibold text-gray-900 underline cursor-pointer"
                  >
                    Undo
                  </button>
                </p>
              )}
              <Tabs value={tab} onValueChange={(value) => setTab(String(value))}>
                <TabsList className="grid w-full grid-cols-3 h-11! rounded-xl">
                  <TabsTrigger value="content" className="rounded-lg cursor-pointer">
                    Content
                  </TabsTrigger>
                  <TabsTrigger value="design" className="rounded-lg cursor-pointer">
                    Design
                  </TabsTrigger>
                  <TabsTrigger value="settings" className="rounded-lg cursor-pointer">
                    Settings
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="content" className="pt-4 space-y-5">
                  {canStartFromTemplate && (
                    <div>
                      <div className={LABEL}>Start from a template</div>
                      <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5">
                        {SHARE_SPACE_TEMPLATES.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setDraft(draftFromTemplate(t))}
                            className="p-3 rounded-xl border border-gray-200 text-left hover:border-gray-900 cursor-pointer transition"
                          >
                            <div className="text-sm font-bold text-gray-900">{t.label}</div>
                            <div className="text-xs text-gray-500 mt-0.5">{t.hint}</div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid sm:grid-cols-[1fr_180px] gap-4">
                    <label>
                      <span className={LABEL}>Title</span>
                      <input
                        type="text"
                        maxLength={140}
                        value={draft.title}
                        onChange={(e) => set({ title: e.target.value })}
                        placeholder="Name your idea"
                        className={INPUT}
                      />
                    </label>
                    <label>
                      <span className={LABEL}>Category</span>
                      <select
                        value={draft.category}
                        onChange={(e) => set({ category: e.target.value })}
                        className={INPUT}
                      >
                        {SHARE_SPACE_CATEGORIES.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="block">
                    <span className={LABEL}>Tagline</span>
                    <input
                      type="text"
                      maxLength={160}
                      value={draft.tagline}
                      onChange={(e) => set({ tagline: e.target.value })}
                      placeholder="One short line under the title"
                      className={INPUT}
                    />
                  </label>

                  <div>
                    <span className={LABEL}>Description</span>
                    <ShareTextEditor
                      label="Description"
                      rows={8}
                      sections={draft.sections}
                      value={draft.description}
                      onChange={(description) => set({ description })}
                      onUploading={setAddingImage}
                      placeholder="What is it, who is it for, and why does it matter?"
                      className={`${INPUT} leading-6 resize-y`}
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span className={LABEL}>Extra tabs</span>
                      {draft.sections.length < 20 && (
                        <button
                          type="button"
                          onClick={() =>
                            set({
                              sections: [
                                ...draft.sections,
                                { id: `sec_${Date.now()}`, title: "", content: "" },
                              ],
                            })
                          }
                          className="inline-flex items-center gap-1 text-sm font-semibold text-gray-900 hover:underline cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          Add tab
                        </button>
                      )}
                    </div>
                    {draft.sections.length === 0 ? (
                      <p className="text-sm text-gray-500">
                        Split a long idea into tabs, such as Roadmap or Pricing. Tabs can also be
                        grouped in a drop-down list.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {draft.sections.map((s, i) => (
                          <div
                            key={s.id}
                            className="p-4 rounded-2xl bg-gray-50 border border-gray-200 space-y-2.5"
                          >
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                maxLength={60}
                                aria-label={`Tab ${i + 1} name`}
                                value={s.title}
                                onChange={(e) => setSection(i, { title: e.target.value })}
                                placeholder="Tab name"
                                className={`${INPUT} font-semibold`}
                              />
                              <button
                                type="button"
                                aria-label={`Remove tab ${s.title || i + 1}`}
                                onClick={() =>
                                  set({
                                    sections: draft.sections
                                      .filter((_, j) => j !== i)
                                      .map((other) =>
                                        other.parentId === s.id
                                          ? { ...other, parentId: undefined }
                                          : other
                                      ),
                                  })
                                }
                                className="p-2 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                            {draft.sections.length > 1 && (
                              <SectionMenuSelect
                                section={s}
                                sections={draft.sections}
                                onChange={(parentId) => setSection(i, { parentId })}
                                className={`${INPUT} cursor-pointer disabled:opacity-60`}
                              />
                            )}
                            <ShareTextEditor
                              label={`Tab ${i + 1} content`}
                              rows={4}
                              sections={draft.sections}
                              value={s.content}
                              onChange={(content) => setSection(i, { content })}
                              onUploading={setAddingImage}
                              placeholder="What goes in this tab?"
                              className={`${INPUT} leading-6 resize-y`}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div role="group" aria-label="Info box">
                    <div className={LABEL}>Info box</div>
                    <p className="-mt-1 mb-3 text-sm text-gray-500">
                      Quick facts beside the description, like on a wiki. Without a picture here, it
                      shows the page icon photo.
                    </p>
                    <div className="flex items-center gap-3">
                      {draft.infobox.image && (
                        <img
                          src={draft.infobox.image}
                          alt="Info box picture"
                          className="w-14 h-14 rounded-lg object-cover"
                        />
                      )}
                      <ImageButton
                        label={addingImage ? "Uploading..." : "Upload info box photo"}
                        hasImage={draft.infobox.image !== null}
                        onPick={pickInfoboxImage}
                        onRemove={() => setInfobox({ image: null })}
                      />
                    </div>
                    <div className="mt-3 space-y-2">
                      {draft.infobox.rows.map((row, i) => (
                        <div key={i} className="flex items-center gap-2">
                          <input
                            aria-label={`Fact ${i + 1} name`}
                            maxLength={60}
                            placeholder="Age"
                            value={row.label}
                            onChange={(e) => setFact(i, { label: e.target.value })}
                            className={`${INPUT} w-[36%]!`}
                          />
                          <input
                            aria-label={`Fact ${i + 1}`}
                            maxLength={500}
                            placeholder="6 years old"
                            value={row.value}
                            onChange={(e) => setFact(i, { value: e.target.value })}
                            className={INPUT}
                          />
                          <button
                            type="button"
                            aria-label={`Remove fact ${i + 1}`}
                            onClick={() =>
                              setInfobox({ rows: draft.infobox.rows.filter((_, j) => j !== i) })
                            }
                            className="p-2 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                      {draft.infobox.rows.length < INFOBOX_MAX_ROWS && (
                        <button
                          type="button"
                          onClick={() =>
                            setInfobox({ rows: [...draft.infobox.rows, { label: "", value: "" }] })
                          }
                          className="inline-flex items-center gap-1 text-sm font-semibold text-gray-900 hover:underline cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          Add fact
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span className={LABEL}>Files</span>
                      <span
                        className={`text-xs font-semibold ${
                          overLimit ? "text-red-600" : "text-gray-500"
                        }`}
                      >
                        {formatBytes(usedBytes)} of 100 MB
                      </span>
                    </div>
                    <label className="flex flex-col items-center gap-1 px-4 py-6 rounded-2xl border-2 border-dashed border-gray-300 bg-gray-50 hover:border-[var(--theme-color)] cursor-pointer text-center">
                      <Upload className="w-5 h-5 text-gray-500" />
                      <span className="text-sm font-semibold text-gray-800">
                        {uploading ? "Uploading..." : "Choose files"}
                      </span>
                      <span className="text-xs text-gray-500">
                        Images, videos, PDFs, spreadsheets and documents
                      </span>
                      <input
                        type="file"
                        multiple
                        disabled={uploading}
                        accept={FILE_TYPES}
                        className="hidden"
                        onChange={(e) => {
                          addFiles(e.target.files);
                          e.target.value = "";
                        }}
                      />
                    </label>
                    {item && (
                      <p className="mt-1.5 text-xs text-gray-500">
                        Files are added and removed right away, without saving.
                      </p>
                    )}
                    {fileRows.length > 0 && (
                      <ul className="mt-3 space-y-2">
                        {fileRows.map((f) => (
                          <li
                            key={f.key}
                            className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm"
                          >
                            <AttachmentKindIcon kind={f.kind} />
                            <span className="flex-1 min-w-0 truncate text-gray-800">{f.name}</span>
                            <span className="text-xs text-gray-500">{formatBytes(f.size)}</span>
                            <button
                              type="button"
                              aria-label={`Remove ${f.name}`}
                              onClick={f.remove}
                              className="text-gray-400 hover:text-red-600 cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </TabsContent>

                <TabsContent value="design" className="pt-4 space-y-6">
                  <div className="lg:hidden">{preview}</div>

                  <ThemePicker design={design} onChange={setDesign} />

                  <div role="group" aria-label="Banner" className="space-y-3">
                    <div className={`${LABEL} mb-0`}>Banner</div>
                    <ImageButton
                      label="Upload banner photo"
                      hasImage={bannerUrl !== null}
                      onPick={(f) => pickImage(banner, setBanner, f)}
                      onRemove={() => pickImage(banner, setBanner, null)}
                    />
                    {bannerUrl ? (
                      <label className="flex items-center gap-3 text-sm text-gray-700">
                        Move photo
                        <span className="text-xs text-gray-500">Top</span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          aria-label="Banner photo position"
                          value={design.bannerPosition}
                          onChange={(e) => setDesign({ bannerPosition: Number(e.target.value) })}
                          className="flex-1 max-w-[280px] accent-gray-900"
                        />
                        <span className="text-xs text-gray-500">Bottom</span>
                      </label>
                    ) : (
                      <GradientPicker
                        value={design.bannerPreset}
                        onChange={(bannerPreset) => setDesign({ bannerPreset })}
                      />
                    )}
                  </div>

                  <div role="group" aria-label="Icon" className="space-y-3">
                    <div className={`${LABEL} mb-0`}>Icon</div>
                    <ImageButton
                      label="Upload icon photo"
                      hasImage={emblemUrl !== null}
                      onPick={(f) => pickImage(emblem, setEmblem, f)}
                      onRemove={() => pickImage(emblem, setEmblem, null)}
                    />
                    {!emblemUrl && (
                      <div className="flex flex-wrap gap-2">
                        {SHARE_EMBLEM_ICONS.map((name) => {
                          const Icon = EMBLEM_ICONS[name];
                          const active = design.emblemIcon === name;
                          return (
                            <button
                              key={name}
                              type="button"
                              title={name}
                              aria-label={name}
                              aria-pressed={active}
                              onClick={() => setDesign({ emblemIcon: name })}
                              className={`w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer ${
                                active
                                  ? "border-gray-900 bg-gray-900 text-white"
                                  : "border-gray-200 text-gray-600 hover:border-gray-400"
                              }`}
                            >
                              <Icon className="w-5 h-5" />
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <ColorField
                    label="Accent color"
                    value={design.accentColor}
                    swatches={ACCENT_COLORS}
                    onChange={(accentColor) => setDesign({ accentColor })}
                  />

                  <Choice
                    label="Background"
                    value={design.surfaceStyle}
                    onChange={(surfaceStyle) => setDesign({ surfaceStyle })}
                    options={[
                      { value: "clean-light", label: "White" },
                      { value: "soft-tint", label: "Color" },
                      { value: "grid-paper", label: "Dotted" },
                      { value: "dark-studio", label: "Dark" },
                    ]}
                  />
                  {design.surfaceStyle === "soft-tint" && (
                    <ColorField
                      label="Background color"
                      value={design.backgroundColor}
                      swatches={BACKGROUND_COLORS}
                      onChange={(backgroundColor) => setDesign({ backgroundColor })}
                    />
                  )}

                  <Choice
                    label="Font"
                    value={design.fontStyle}
                    onChange={(fontStyle) => setDesign({ fontStyle })}
                    options={[
                      { value: "modern", label: "Modern" },
                      { value: "rounded", label: "Rounded", className: "fs-font-rounded" },
                      { value: "serif", label: "Serif", className: "font-serif" },
                      { value: "mono", label: "Mono", className: "font-mono" },
                    ]}
                  />

                  <div className="grid sm:grid-cols-2 gap-6">
                    <Choice
                      label="Page width"
                      value={design.layoutStyle}
                      onChange={(layoutStyle) => setDesign({ layoutStyle })}
                      options={[
                        { value: "showcase", label: "Full" },
                        { value: "editorial", label: "Article" },
                        { value: "compact", label: "Narrow" },
                      ]}
                    />
                    <Choice
                      label="Banner height"
                      value={design.bannerHeight}
                      onChange={(bannerHeight) => setDesign({ bannerHeight })}
                      options={[
                        { value: "short", label: "Short" },
                        { value: "medium", label: "Medium" },
                        { value: "tall", label: "Tall" },
                      ]}
                    />
                    <Choice
                      label="Title position"
                      value={design.headerAlign}
                      onChange={(headerAlign) => setDesign({ headerAlign })}
                      options={[
                        {
                          value: "left",
                          label: (
                            <>
                              <AlignLeft className="w-4 h-4" /> Left
                            </>
                          ),
                        },
                        {
                          value: "center",
                          label: (
                            <>
                              <AlignCenter className="w-4 h-4" /> Center
                            </>
                          ),
                        },
                      ]}
                    />
                    <Choice
                      label="Corners"
                      value={design.corners}
                      onChange={(corners) => setDesign({ corners })}
                      options={[
                        { value: "round", label: "Round" },
                        { value: "square", label: "Square" },
                      ]}
                    />
                    <Choice
                      label="Behind the page"
                      value={design.backdrop}
                      onChange={(backdrop) => setDesign({ backdrop })}
                      options={[
                        { value: "banner", label: "Banner" },
                        { value: "plain", label: "Plain" },
                      ]}
                    />
                    <Choice
                      label="Info box"
                      value={design.infobox}
                      onChange={(infobox) => setDesign({ infobox })}
                      options={[
                        { value: "show", label: "Show" },
                        { value: "hide", label: "Hide" },
                      ]}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setDesign(DEFAULT_SHARE_DESIGN)}
                    className="text-sm font-medium text-gray-500 hover:text-gray-900 hover:underline cursor-pointer"
                  >
                    Reset design
                  </button>
                </TabsContent>

                <TabsContent value="settings" className="pt-4 space-y-6">
                  <div role="group" aria-label="Who can see this">
                    <div className={LABEL}>Who can see this?</div>
                    <div className="grid sm:grid-cols-3 gap-3">
                      {(
                        [
                          ["public", "Public", "Anyone can view it", Globe],
                          ["friends", "Friends", "Only your friends", Users],
                          ["private", "Private", "Only you", Lock],
                        ] as const
                      ).map(([value, label, hint, Icon]) => (
                        <button
                          key={value}
                          type="button"
                          aria-pressed={draft.visibility === value}
                          onClick={() => set({ visibility: value })}
                          className={`p-4 rounded-2xl border text-left cursor-pointer transition ${
                            draft.visibility === value
                              ? "border-gray-900 ring-1 ring-gray-900"
                              : "border-gray-200 hover:border-gray-400"
                          }`}
                        >
                          <Icon className="w-5 h-5 text-gray-700" />
                          <div className="mt-2 text-sm font-bold text-gray-900">{label}</div>
                          <div className="text-xs text-gray-500 mt-0.5">{hint}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-gray-200 divide-y divide-gray-200">
                    {(
                      [
                        ["allowComments", "Comments", "People can leave feedback"],
                        ["allowDownloads", "File downloads", "Show a download button on documents"],
                        ["showAuthor", "Show my name", "Turn off to publish as Anonymous Creator"],
                      ] as const
                    ).map(([key, label, hint]) => (
                      <label
                        key={key}
                        className="flex items-center justify-between gap-4 px-4 py-3.5 cursor-pointer"
                      >
                        <span>
                          <span className="block text-sm font-semibold text-gray-900">{label}</span>
                          <span className="block text-xs text-gray-500 mt-0.5">{hint}</span>
                        </span>
                        <Switch
                          aria-label={label}
                          checked={draft[key]}
                          onCheckedChange={(checked) => set({ [key]: checked })}
                        />
                      </label>
                    ))}
                  </div>
                </TabsContent>
              </Tabs>
            </div>

            <aside className="hidden lg:block min-h-0 overflow-y-auto border-l border-gray-200 bg-gray-50 px-6 py-5">
              <div className="text-sm font-semibold text-gray-500 mb-3">Live preview</div>
              {preview}
            </aside>
          </div>

          <footer className="px-5 sm:px-8 py-3.5 border-t border-gray-200 flex flex-wrap items-center justify-end gap-3">
            {error && (
              <p role="alert" className="mr-auto text-sm font-medium text-red-600">
                {error}
              </p>
            )}
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="px-5 py-2.5 rounded-full text-sm font-semibold text-gray-600 hover:bg-gray-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading || addingImage}
              className="px-7 py-2.5 rounded-full text-sm font-bold hover:opacity-90 cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: design.accentColor,
                color: isDarkColor(design.accentColor) ? "#fff" : "#111827",
              }}
            >
              {saving ? "Saving..." : item ? "Save changes" : "Publish"}
            </button>
          </footer>
        </form>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import {
  DEFAULT_SHARE_DESIGN,
  SHARE_SPACE_MAX_BYTES,
  SHARE_TEXT_MAX,
  SHARE_THEMES,
  ShareInfobox,
  ShareSpaceDesign,
  ShareSpaceSection,
  ShareVisibility,
  formatBytes,
} from "@/lib/sharespace";
import type { SerializedShareSpace } from "@/lib/sharespace-server";
import type { ShareSpaceTemplate } from "@/lib/sharespace-templates";
import type { AiDraft } from "@/lib/ai-draft";
import { sendForm } from "@/lib/upload-client";

export interface ShareDraft {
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

const draftFromItem = (item: SerializedShareSpace): ShareDraft => ({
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

/** A photo picked while editing, or null when the saved one was removed. */
type PickedImage = { file: File; url: string } | null | undefined;

export type SaveResult =
  | { item: SerializedShareSpace }
  /** `section` is the one to fix, when the problem is in one. */
  | { error: string; section?: string };

/** Everything that changes while a Share Space is edited. Nothing is saved before save(). */
export function useShareDraft(
  item: SerializedShareSpace,
  {
    isNew,
    onFilesChanged,
  }: { isNew: boolean; onFilesChanged: (item: SerializedShareSpace) => void },
) {
  const [draft, setDraft] = useState<ShareDraft>(() => draftFromItem(item));
  const [dirty, setDirty] = useState(false);
  const [emblem, setEmblem] = useState<PickedImage>(undefined);
  const [banner, setBanner] = useState<PickedImage>(undefined);
  /** Files of a new page wait here until it is published. */
  const [files, setFiles] = useState<File[]>([]);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [saving, setSaving] = useState(false);
  /** Goes up when text changes from outside the text editors, so they start again. */
  const [revision, setRevision] = useState(0);
  const [beforeAi, setBeforeAi] = useState<ShareDraft | null>(null);

  const urls = useRef<string[]>([]);
  useEffect(() => {
    const made = urls.current;
    return () => made.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const set = (patch: Partial<ShareDraft>) => {
    setDirty(true);
    setDraft((prev) => ({ ...prev, ...patch }));
  };
  const setDesign = (patch: Partial<ShareSpaceDesign>) => {
    setDirty(true);
    setDraft((prev) => ({ ...prev, design: { ...prev.design, ...patch } }));
  };
  const setInfobox = (patch: Partial<ShareInfobox>) => {
    setDirty(true);
    setDraft((prev) => ({ ...prev, infobox: { ...prev.infobox, ...patch } }));
  };
  const setSections = (change: (sections: ShareSpaceSection[]) => ShareSpaceSection[]) => {
    setDirty(true);
    setDraft((prev) => ({ ...prev, sections: change(prev.sections) }));
  };
  const setSection = (id: string, patch: Partial<ShareSpaceSection>) =>
    setSections((all) => all.map((s) => (s.id === id ? { ...s, ...patch } : s)));

  const pick = (update: (next: PickedImage) => void) => (file: File | null) => {
    setDirty(true);
    if (!file) return update(null);
    const url = URL.createObjectURL(file);
    urls.current.push(url);
    update({ file, url });
  };

  const reset = (from: SerializedShareSpace) => {
    setDraft(draftFromItem(from));
    setEmblem(undefined);
    setBanner(undefined);
    setFiles([]);
    setBeforeAi(null);
    setDirty(false);
    setRevision((n) => n + 1);
  };

  const replace = (next: ShareDraft) => {
    setDraft(next);
    setDirty(true);
    setRevision((n) => n + 1);
  };

  const applyTemplate = (t: ShareSpaceTemplate) =>
    replace({
      ...draft,
      title: t.title,
      tagline: t.tagline,
      category: t.category,
      description: t.description,
      sections: t.sections.map((s, i) => ({ id: `sec_${t.id}_${i}`, ...s })),
      design: { ...DEFAULT_SHARE_DESIGN, ...t.design },
    });

  const applyAi = (ai: AiDraft) => {
    const theme = SHARE_THEMES.find((t) => t.id === ai.theme);
    setBeforeAi(draft);
    replace({
      ...draft,
      title: ai.title,
      tagline: ai.tagline,
      category: ai.category,
      description: ai.description,
      sections: ai.sections.map((s, i) => ({
        // Keeps the id and the menu place of a section that is still there.
        ...(draft.sections.find((old) => old.title === s.title) ?? {
          id: `sec_ai_${Date.now()}_${i}`,
        }),
        ...s,
      })),
      design: { ...draft.design, ...theme?.design },
    });
  };

  const undoAi = () => {
    if (beforeAi) replace(beforeAi);
    setBeforeAi(null);
  };

  const usedBytes =
    item.totalBytes +
    files.reduce((sum, f) => sum + f.size, 0) +
    (emblem?.file.size ?? 0) +
    (banner?.file.size ?? 0);

  /** Returns an error message, or null. A saved page gets its files right away. */
  const addFiles = async (added: File[]): Promise<string | null> => {
    if (added.length === 0) return null;
    const total = usedBytes + added.reduce((sum, f) => sum + f.size, 0);
    if (total > SHARE_SPACE_MAX_BYTES) {
      return `Those files bring this page to ${formatBytes(total)}. The limit is 100 MB.`;
    }
    if (isNew) {
      setDirty(true);
      setFiles((prev) => [...prev, ...added]);
      return null;
    }
    setUploadingFiles(true);
    try {
      const fd = new FormData();
      for (const f of added) fd.append("files", f);
      const res = await sendForm(`/api/sharespace/${item.id}/attachments`, fd, {
        files: "sharespace-files",
      });
      const data = await res.json();
      if (!data.success || !data.item) throw new Error(data.error);
      onFilesChanged(data.item);
      return null;
    } catch (err) {
      return (err instanceof Error && err.message) || "Could not upload the files.";
    } finally {
      setUploadingFiles(false);
    }
  };

  const save = async (): Promise<SaveResult> => {
    // A section that was added but never filled in is left out.
    const sections = draft.sections.filter(
      (s) =>
        s.title.trim() ||
        s.content.trim() ||
        draft.sections.some((child) => child.parentId === s.id),
    );
    if (!draft.title.trim()) return { error: "Give the page a title first." };
    if (!draft.description.trim()) {
      return { error: "Write something in the Overview first.", section: "overview" };
    }
    const unnamed = sections.find((s) => !s.title.trim());
    if (unnamed) return { error: "Give this section a name first.", section: unnamed.id };
    const long = sections.find((s) => s.content.trim().length > SHARE_TEXT_MAX);
    if (long) {
      return {
        error: `This section is over ${SHARE_TEXT_MAX.toLocaleString("en-US")} characters. Please split it into two.`,
        section: long.id,
      };
    }
    if (usedBytes > SHARE_SPACE_MAX_BYTES) {
      return { error: "The files are over the 100 MB limit. Please remove some." };
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("title", draft.title.trim());
      fd.append("tagline", draft.tagline.trim());
      fd.append("category", draft.category);
      fd.append("description", draft.description.trim());
      fd.append("sections", JSON.stringify(sections));
      fd.append("infobox", JSON.stringify(draft.infobox));
      fd.append("design", JSON.stringify(draft.design));
      if (!item.group) fd.append("visibility", draft.visibility);
      else if (isNew) fd.append("groupId", String(item.group.id));
      fd.append("allowComments", String(draft.allowComments));
      fd.append("allowDownloads", String(draft.allowDownloads));
      fd.append("showAuthor", String(draft.showAuthor));
      if (emblem) fd.append("emblemImage", emblem.file);
      if (banner) fd.append("bannerImage", banner.file);
      if (!isNew && emblem === null) fd.append("removeEmblem", "true");
      if (!isNew && banner === null) fd.append("removeBanner", "true");
      for (const f of files) fd.append("files", f);

      const res = await sendForm(
        isNew ? "/api/sharespace" : `/api/sharespace/${item.id}`,
        fd,
        {
          emblemImage: "sharespace-design",
          bannerImage: "sharespace-design",
          files: "sharespace-files",
        },
        isNew ? "POST" : "PATCH",
      );
      const data = await res.json();
      if (!data.success || !data.item) return { error: data.error || "Could not save this page." };
      setDirty(false);
      return { item: data.item };
    } catch (err) {
      // The browser reports a lost connection as a TypeError. Anything else has a real reason.
      const reason = err instanceof Error && !(err instanceof TypeError) ? err.message : "";
      return {
        error: reason
          ? `Could not save. ${reason.replace(/^Vercel Blob: /, "")}`
          : "Could not save. Check your connection and try again.",
      };
    } finally {
      setSaving(false);
    }
  };

  return {
    draft,
    dirty,
    saving,
    revision,
    files,
    uploadingFiles,
    usedBytes,
    emblemUrl: emblem === undefined ? item.emblemImage : (emblem?.url ?? null),
    bannerUrl: banner === undefined ? item.bannerImage : (banner?.url ?? null),
    set,
    setDesign,
    setInfobox,
    setSection,
    setSections,
    pickEmblem: pick(setEmblem),
    pickBanner: pick(setBanner),
    addFiles,
    removeNewFile: (index: number) => setFiles((prev) => prev.filter((_, i) => i !== index)),
    applyTemplate,
    applyAi,
    undoAi: beforeAi ? undoAi : null,
    reset,
    save,
  };
}

export type ShareDraftEditor = ReturnType<typeof useShareDraft>;

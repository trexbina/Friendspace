"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlignCenter, AlignLeft, ArrowLeft, Bot, Palette } from "lucide-react";
import type { AiThreadDraft } from "@/lib/ai-draft";
import type { ContentGroup } from "@/lib/groups";
import { DEFAULT_SHARE_DESIGN, SHARE_THEMES, shareSurface } from "@/lib/sharespace";
import {
  DEFAULT_THREAD_DESIGN,
  THREAD_TITLE_MAX,
  THREAD_TOPICS,
  ThreadDesign,
  ThreadDetail,
  sanitizeThreadDesign,
} from "@/lib/threads";
import { EMPTY_THREAD_DOC, isThreadImageUrl, sanitizeThreadDoc } from "@/lib/thread-doc";
import { applyThreadMarkdown } from "@/lib/thread-markdown";
import { Switch } from "@/components/ui/switch";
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
import RichTextEditor, { uploadThreadImage } from "./RichTextEditor";
import ThreadPaper from "./ThreadPaper";

type Draft = Pick<
  ThreadDetail,
  "title" | "topic" | "content" | "coverImage" | "design" | "allowComments"
>;

const EMPTY: Draft = {
  title: "",
  topic: "General",
  content: EMPTY_THREAD_DOC,
  coverImage: null,
  design: DEFAULT_THREAD_DESIGN,
  allowComments: true,
};

function readSavedDraft(key: string): Draft | null {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? "null");
    if (!raw) return null;
    return {
      title: String(raw.title ?? "").slice(0, THREAD_TITLE_MAX),
      topic: THREAD_TOPICS.find((t) => t === raw.topic) ?? "General",
      content: sanitizeThreadDoc(raw.content),
      coverImage: isThreadImageUrl(raw.coverImage) ? raw.coverImage : null,
      design: sanitizeThreadDesign(raw.design),
      allowComments: raw.allowComments !== false,
    };
  } catch {
    return null;
  }
}

const PANELS = [
  { id: "ai", label: "Write with AI", Icon: Bot },
  { id: "design", label: "Design", Icon: Palette },
] as const;

/** New threads are kept in the browser while writing, so a refresh does not lose them. */
export default function ThreadEditor({
  thread,
  group: newInGroup = null,
  userId,
  openAi = false,
}: {
  thread?: ThreadDetail;
  /** The group a new thread goes into. */
  group?: Pick<ContentGroup, "id" | "name" | "isPrivate"> | null;
  userId: number;
  /** Opens the AI panel, for the link an AI app gives. */
  openAi?: boolean;
}) {
  const group = thread ? thread.group : newInGroup;
  // Unfinished text for a private group must not turn up in another place.
  const draftKey = thread
    ? null
    : `fs-thread-draft-${userId}${group ? `-group-${group.id}` : ""}`;
  const [start, setStart] = useState<{ key: number; draft: Draft; restored: boolean } | null>(
    thread ? { key: 0, draft: thread, restored: false } : null
  );
  useEffect(() => {
    if (!draftKey) return;
    const saved = readSavedDraft(draftKey);
    setStart({ key: 0, draft: saved ?? EMPTY, restored: saved !== null });
  }, [draftKey]);

  if (!start) return null;
  return (
    <EditorForm
      key={start.key}
      initial={start.draft}
      restored={start.restored}
      threadId={thread?.id}
      group={group}
      draftKey={draftKey}
      openAi={openAi}
      onStartOver={() => {
        if (draftKey) localStorage.removeItem(draftKey);
        setStart({ key: start.key + 1, draft: EMPTY, restored: false });
      }}
    />
  );
}

function EditorForm({
  initial,
  restored,
  threadId,
  group,
  draftKey,
  openAi,
  onStartOver,
}: {
  initial: Draft;
  restored: boolean;
  threadId?: number;
  group: Pick<ContentGroup, "id" | "name" | "isPrivate"> | null;
  draftKey: string | null;
  openAi: boolean;
  onStartOver: () => void;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(initial);
  const [panel, setPanel] = useState<"design" | "ai" | null>(openAi ? "ai" : null);
  // The text area keeps its own text, so it starts again when the text is replaced.
  const [text, setText] = useState({ key: 0, content: initial.content });
  const [beforeAi, setBeforeAi] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [imagesBusy, setImagesBusy] = useState(false);
  const [coverBusy, setCoverBusy] = useState(false);
  const [error, setError] = useState("");
  const done = useRef(false);

  const { design } = draft;
  const { dark } = shareSurface(design);
  const centered = design.headerAlign === "center";
  const changed = draft !== initial;
  const set = (patch: Partial<Draft>) => setDraft((prev) => ({ ...prev, ...patch }));
  const setDesign = (patch: Partial<ThreadDesign>) =>
    setDraft((prev) => ({ ...prev, design: { ...prev.design, ...patch } }));

  useEffect(() => {
    if (!changed) return;
    if (draftKey) {
      const timer = setTimeout(() => {
        if (done.current) return;
        try {
          localStorage.setItem(draftKey, JSON.stringify(draft));
        } catch {
          // Private mode or a full disk: writing still works.
        }
      }, 400);
      return () => clearTimeout(timer);
    }
    const warn = (e: BeforeUnloadEvent) => {
      if (!done.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed, draft, draftKey]);

  const replace = (next: Draft) => {
    setDraft(next);
    setText((prev) => ({ key: prev.key + 1, content: next.content }));
  };

  const applyAi = (ai: AiThreadDraft) => {
    const theme = SHARE_THEMES.find((t) => t.id === ai.theme);
    const design = sanitizeThreadDesign({ ...draft.design, ...theme?.design, ...ai.design });
    // There is nothing to show without a photo.
    if (design.cover === "photo" && !draft.coverImage) design.cover = draft.design.cover;
    setBeforeAi(draft);
    replace({
      ...draft,
      title: ai.title || draft.title,
      topic: ai.topic || draft.topic,
      content: ai.content ? applyThreadMarkdown(draft.content, ai.content) : draft.content,
      design,
    });
  };

  const pickCover = async (file: File) => {
    setError("");
    setCoverBusy(true);
    try {
      const coverImage = await uploadThreadImage(file);
      setDraft((prev) => ({ ...prev, coverImage, design: { ...prev.design, cover: "photo" } }));
    } catch (err) {
      setError((err instanceof Error && err.message) || "Could not add the picture.");
    } finally {
      setCoverBusy(false);
    }
  };

  const save = async () => {
    if (!draft.title.trim()) return setError("Please add a title.");
    setSaving(true);
    setError("");
    try {
      const res = await fetch(threadId ? `/api/threads/${threadId}` : `/api/threads${group ? `?group=${group.id}` : ""}`, {
        method: threadId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      done.current = true;
      if (draftKey) localStorage.removeItem(draftKey);
      router.push(`/threads/${data.id}`);
      router.refresh();
    } catch (err) {
      setError((err instanceof Error && err.message) || "Could not save the thread.");
      setSaving(false);
    }
  };

  const busy = saving || imagesBusy || coverBusy;

  return (
    <div className="max-w-[2200px] mx-auto px-2 sm:px-6 lg:px-10 py-6 pb-20">
      <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-5">
        <Link
          href={
            threadId ? `/threads/${threadId}` : group ? `/groups/${group.id}?tab=threads` : "/threads"
          }
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-700 hover:text-gray-900"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </Link>
        <h1 className="mr-auto text-base sm:text-xl font-extrabold text-gray-900">
          {threadId ? "Edit thread" : "New thread"}
        </h1>
        {PANELS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={panel === id}
            onClick={() => setPanel(panel === id ? null : id)}
            className={`inline-flex items-center gap-2 h-10 px-3 sm:px-4 rounded-full border text-sm font-semibold cursor-pointer ${
              panel === id
                ? "border-gray-900 bg-gray-900 text-white"
                : "border-gray-300 bg-white text-gray-800 hover:border-gray-500"
            }`}
          >
            <Icon className="w-4 h-4" />
            <span className="max-sm:sr-only">{label}</span>
          </button>
        ))}
        <button
          type="button"
          disabled={busy}
          onClick={save}
          className="h-10 px-4 sm:px-6 rounded-full text-sm font-bold text-white shadow-md hover:opacity-90 cursor-pointer disabled:opacity-60"
          style={{ backgroundColor: "var(--theme-color)" }}
        >
          {saving ? "Saving..." : threadId ? "Save" : "Publish"}
        </button>
      </div>

      {group && (
        <p className="mb-4 text-sm text-gray-700">
          In the group <strong>{group.name}</strong>.{" "}
          {group.isPrivate ? "Only its members can read this." : "Everyone can read this."}
        </p>
      )}
      {restored && (
        <p className="mb-4 flex flex-wrap items-center gap-x-3 px-4 py-2.5 rounded-xl bg-blue-50 text-sm text-blue-900">
          We kept your unfinished thread.
          <button type="button" onClick={onStartOver} className="font-bold underline cursor-pointer">
            Start over
          </button>
        </p>
      )}
      {error && (
        <p role="alert" className="mb-4 px-4 py-2.5 rounded-xl bg-red-50 text-sm font-medium text-red-700">
          {error}
        </p>
      )}

      <div className={`grid gap-6 ${panel ? "lg:grid-cols-[340px_minmax(0,1fr)]" : ""}`}>
        {panel === "ai" && (
          <aside aria-label="Write with AI" className="self-start lg:sticky lg:top-4">
            <AiAssistant
              target="thread"
              itemId={threadId}
              disabled={imagesBusy || coverBusy || saving}
              onUse={applyAi}
            />
            {beforeAi && (
              <p className="px-1 text-sm text-gray-700">
                The AI draft is in the editor now. Check it before you{" "}
                {threadId ? "save" : "publish"}.{" "}
                <button
                  type="button"
                  onClick={() => {
                    replace({ ...beforeAi });
                    setBeforeAi(null);
                  }}
                  className="font-semibold text-gray-900 underline cursor-pointer"
                >
                  Undo
                </button>
              </p>
            )}
          </aside>
        )}
        {panel === "design" && (
          <aside
            aria-label="Thread design"
            className="self-start space-y-6 p-5 rounded-2xl border border-gray-200 bg-white shadow-sm lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto"
          >
            <ThemePicker design={design} onChange={setDesign} />
            <div className="space-y-3">
              <Choice
                label="Cover"
                value={design.cover}
                onChange={(cover) => setDesign({ cover })}
                options={[
                  { value: "none", label: "None" },
                  { value: "color", label: "Color" },
                  { value: "photo", label: "Photo" },
                ]}
              />
              {design.cover === "color" && (
                <GradientPicker
                  value={design.bannerPreset}
                  onChange={(bannerPreset) => setDesign({ bannerPreset })}
                />
              )}
              {design.cover === "photo" && (
                <>
                  <ImageButton
                    label={coverBusy ? "Uploading..." : draft.coverImage ? "Change photo" : "Upload photo"}
                    hasImage={draft.coverImage !== null}
                    onPick={pickCover}
                    onRemove={() => set({ coverImage: null })}
                  />
                  {draft.coverImage && (
                    <label className="flex items-center gap-3 text-sm text-gray-700">
                      Move photo
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={design.bannerPosition}
                        onChange={(e) => setDesign({ bannerPosition: Number(e.target.value) })}
                        className="flex-1 min-w-0 accent-gray-900"
                      />
                    </label>
                  )}
                </>
              )}
            </div>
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
            <ColorField
              label="Accent color"
              value={design.accentColor}
              swatches={ACCENT_COLORS}
              onChange={(accentColor) => setDesign({ accentColor })}
            />
            <Choice
              label="Page font"
              value={design.fontStyle}
              onChange={(fontStyle) => setDesign({ fontStyle })}
              options={[
                { value: "modern", label: "Modern" },
                { value: "rounded", label: "Rounded", className: "fs-font-rounded" },
                { value: "serif", label: "Serif", className: "font-serif" },
                { value: "mono", label: "Mono", className: "font-mono" },
              ]}
            />
            <Choice
              label="Title position"
              value={design.headerAlign}
              onChange={(headerAlign) => setDesign({ headerAlign })}
              options={[
                { value: "left", label: <><AlignLeft className="w-4 h-4" /> Left</> },
                { value: "center", label: <><AlignCenter className="w-4 h-4" /> Center</> },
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
            <button
              type="button"
              onClick={() => setDesign({ ...DEFAULT_SHARE_DESIGN, cover: "none" })}
              className="text-sm font-semibold text-gray-600 hover:underline cursor-pointer"
            >
              Reset design
            </button>
          </aside>
        )}

        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-end gap-x-6 gap-y-3">
            <label>
              <span className={LABEL}>Topic</span>
              <select
                value={draft.topic}
                onChange={(e) => set({ topic: e.target.value })}
                className="h-10 px-3 rounded-xl border border-gray-300 bg-white text-sm text-gray-900 cursor-pointer outline-none focus:border-[var(--theme-color)]"
              >
                {THREAD_TOPICS.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label className="inline-flex items-center gap-2.5 h-10 text-sm font-semibold text-gray-800 cursor-pointer">
              <Switch
                checked={draft.allowComments}
                onCheckedChange={(allowComments) => set({ allowComments })}
              />
              Allow comments
            </label>
          </div>

          <RichTextEditor
            key={text.key}
            initial={text.content}
            onChange={(content) => set({ content })}
            onUploading={setImagesBusy}
          >
            {(area) => (
              <ThreadPaper design={design} coverImage={draft.coverImage} className="rounded-t-none! border-t-0!">
                <textarea
                  rows={1}
                  aria-label="Title"
                  placeholder="Title"
                  maxLength={THREAD_TITLE_MAX}
                  value={draft.title}
                  onChange={(e) => set({ title: e.target.value.replace(/\n/g, " ") })}
                  className={`block w-full resize-none bg-transparent text-3xl sm:text-5xl font-extrabold leading-tight tracking-tight outline-none [field-sizing:content] ${
                    centered ? "text-center" : ""
                  } ${dark ? "placeholder:text-slate-500" : "placeholder:text-gray-400"}`}
                />
                <div className="mt-6 text-[17px] sm:text-[19px]">{area}</div>
              </ThreadPaper>
            )}
          </RichTextEditor>
        </div>
      </div>
    </div>
  );
}

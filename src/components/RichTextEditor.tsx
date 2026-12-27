"use client";

import React, { useRef, useState } from "react";
import { type Editor, EditorContent, useEditor, useEditorState } from "@tiptap/react";
import { StarterKit } from "@tiptap/starter-kit";
import { BackgroundColor, Color, FontFamily, FontSize, TextStyle } from "@tiptap/extension-text-style";
import { TextAlign } from "@tiptap/extension-text-align";
import { Image } from "@tiptap/extension-image";
import { Placeholder } from "@tiptap/extensions";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Crop,
  Highlighter,
  ImagePlus,
  ImageUp,
  Italic,
  Link2,
  List,
  ListOrdered,
  type LucideIcon,
  Quote,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Trash2,
  Type,
  Underline,
  Undo2,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { THREAD_IMAGE_SIZES, type ThreadNode, isThreadImageUrl, safeLink } from "@/lib/thread-doc";
import { sendForm } from "@/lib/upload-client";
import ImageCropDialog from "./ImageCropDialog";

const FONTS = [
  { label: "Arial", value: "Arial, Helvetica, sans-serif" },
  { label: "Comic Sans", value: "'Comic Sans MS', 'Comic Sans', cursive" },
  { label: "Courier New", value: "'Courier New', Courier, monospace" },
  { label: "Georgia", value: "Georgia, serif" },
  { label: "Impact", value: "Impact, sans-serif" },
  { label: "Times New Roman", value: "'Times New Roman', Times, serif" },
  { label: "Verdana", value: "Verdana, Geneva, sans-serif" },
];
const SIZES = [12, 14, 16, 18, 20, 24, 28, 32, 40, 48, 64];
const TEXT_COLORS = [
  "#111827", "#6b7280", "#dc2626", "#ea580c", "#ca8a04", "#16a34a",
  "#0d9488", "#2563eb", "#7c3aed", "#db2777", "#92400e", "#ffffff",
];
const HIGHLIGHTS = ["#fef08a", "#bbf7d0", "#bfdbfe", "#fbcfe8", "#fed7aa", "#e9d5ff"];

/** Pictures come only from our own uploads, so copied web pages leave theirs out. */
const ThreadImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      size: {
        default: "full",
        parseHTML: (el: HTMLElement) => el.getAttribute("data-size") ?? "full",
        renderHTML: (attrs: Record<string, unknown>) => ({ "data-size": attrs.size }),
      },
    };
  },
  parseHTML() {
    return [
      { tag: "img[src]", getAttrs: (el) => (isThreadImageUrl(el.getAttribute("src")) ? null : false) },
    ];
  },
});

/** Text copied from Word or a web page: keep its look, but not black-on-white paint. */
function tidyPastedHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll<HTMLElement>("[style]").forEach((el) => {
    const rgb = (color: string) => color.match(/\d+(\.\d+)?/g)?.map(Number) ?? [];
    const text = rgb(el.style.color);
    if (!text.length || text.slice(0, 3).every((n) => n < 60)) el.style.color = "";
    const [r = 255, g = 255, b = 255, a = 1] = rgb(el.style.backgroundColor);
    if (a === 0 || Math.min(r, g, b) > 240) el.style.backgroundColor = "";
  });
  const rename = (from: string, to: string) =>
    doc.querySelectorAll(from).forEach((el) => {
      const next = doc.createElement(to);
      next.append(...el.childNodes);
      el.replaceWith(next);
    });
  rename("h1", "h2");
  rename("h4, h5, h6", "h3");
  return doc.body.innerHTML;
}

const imageFiles = (data: DataTransfer | null) =>
  Array.from(data?.files ?? []).filter((f) => f.type.startsWith("image/"));

export async function uploadThreadImage(file: File): Promise<string> {
  if (file.size > 10 * 1024 * 1024) throw new Error("Pictures can be up to 10 MB.");
  const form = new FormData();
  form.append("image", file);
  const res = await sendForm("/api/threads/images", form, { image: "threads" });
  const data = await res.json();
  if (!data.success) throw new Error(data.error);
  return data.url;
}

function ToolButton({
  label,
  Icon,
  active = false,
  disabled = false,
  onClick,
}: {
  label: string;
  Icon: LucideIcon;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      // Keeps the text selected while the button is pressed.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`w-9 h-9 shrink-0 inline-flex items-center justify-center rounded-lg cursor-pointer disabled:opacity-35 disabled:cursor-default ${
        active ? "bg-gray-900 text-white" : "text-gray-700 hover:bg-gray-100"
      }`}
    >
      <Icon className="w-[18px] h-[18px]" />
    </button>
  );
}

function ColorMenu({
  label,
  Icon,
  value,
  colors,
  onPick,
}: {
  label: string;
  Icon: LucideIcon;
  value: string | undefined;
  colors: string[];
  onPick: (color: string | null) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            title={label}
            aria-label={label}
            className="w-9 h-9 shrink-0 inline-flex flex-col items-center justify-center rounded-lg text-gray-700 hover:bg-gray-100 cursor-pointer"
          />
        }
      >
        <Icon className="w-4 h-4" />
        <span
          className="mt-0.5 w-5 h-1 rounded-full border border-black/10"
          style={{ backgroundColor: value ?? "transparent" }}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-auto p-2.5 bg-white">
        <div className="grid grid-cols-6 gap-1.5">
          {colors.map((color) => (
            <DropdownMenuItem
              key={color}
              aria-label={color}
              onClick={() => onPick(color)}
              className="w-7 h-7 p-0 rounded-full border border-black/15 cursor-pointer data-highlighted:ring-2 data-highlighted:ring-gray-900"
              style={{ backgroundColor: color }}
            />
          ))}
        </div>
        <DropdownMenuItem
          onClick={() => onPick(null)}
          className="mt-2 justify-center rounded-lg text-sm text-gray-700 cursor-pointer"
        >
          No color
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const Divider = () => <span className="w-px h-6 mx-1 shrink-0 bg-gray-200" aria-hidden />;
const SELECT =
  "h-9 shrink-0 px-2 rounded-lg border border-gray-200 bg-white text-sm text-gray-800 cursor-pointer outline-none focus:border-[var(--theme-color)]";

function Toolbar({
  editor,
  uploading,
  onPickImages,
  onReplaceImage,
  onCropImage,
}: {
  editor: Editor;
  uploading: boolean;
  onPickImages: () => void;
  onReplaceImage: () => void;
  onCropImage: () => void;
}) {
  const [link, setLink] = useState<string | null>(null);
  const [linkError, setLinkError] = useState(false);
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      block: e.isActive("heading", { level: 2 })
        ? "2"
        : e.isActive("heading", { level: 3 })
        ? "3"
        : "0",
      font: (e.getAttributes("textStyle").fontFamily as string | undefined) ?? "",
      size: (e.getAttributes("textStyle").fontSize as string | undefined) ?? "",
      color: e.getAttributes("textStyle").color as string | undefined,
      highlight: e.getAttributes("textStyle").backgroundColor as string | undefined,
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      align:
        ["center", "right", "justify"].find((a) => e.isActive({ textAlign: a })) ?? "left",
      bullets: e.isActive("bulletList"),
      numbers: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      link: e.isActive("link"),
      image: e.isActive("image") ? String(e.getAttributes("image").size) : null,
      // A cropped GIF would stop moving.
      isGif: /\.gif$/i.test(String(e.getAttributes("image").src ?? "")),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });
  const run = () => editor.chain().focus();
  const sizePx = state.size.replace("px", "");
  const knownFont = FONTS.some((f) => f.value === state.font);

  const saveLink = () => {
    const typed = (link ?? "").trim();
    if (!typed) {
      run().extendMarkRange("link").unsetLink().run();
      return setLink(null);
    }
    const href = safeLink(/^(https?:|mailto:)/i.test(typed) ? typed : `https://${typed}`);
    if (!href) return setLinkError(true);
    if (editor.state.selection.empty && !state.link) {
      run().insertContent({ type: "text", text: typed, marks: [{ type: "link", attrs: { href } }] }).run();
    } else {
      run().extendMarkRange("link").setLink({ href }).run();
    }
    setLink(null);
  };

  return (
    <div className="sticky top-0 z-30 rounded-t-2xl border border-gray-200 bg-white text-gray-900 shadow-sm">
      <div
        role="toolbar"
        aria-label="Text tools"
        className="flex items-center gap-0.5 p-1.5 overflow-x-auto sm:flex-wrap"
      >
        <ToolButton label="Undo" Icon={Undo2} disabled={!state.canUndo} onClick={() => run().undo().run()} />
        <ToolButton label="Redo" Icon={Redo2} disabled={!state.canRedo} onClick={() => run().redo().run()} />
        <Divider />
        <select
          aria-label="Text style"
          value={state.block}
          onChange={(e) => {
            const level = Number(e.target.value);
            if (level === 0) run().setParagraph().run();
            else run().setHeading({ level: level as 2 | 3 }).run();
          }}
          className={SELECT}
        >
          <option value="0">Normal</option>
          <option value="2">Heading</option>
          <option value="3">Subheading</option>
        </select>
        <select
          aria-label="Font"
          value={state.font}
          onChange={(e) =>
            e.target.value ? run().setFontFamily(e.target.value).run() : run().unsetFontFamily().run()
          }
          className={`${SELECT} w-[130px]`}
        >
          <option value="">Page font</option>
          {state.font && !knownFont && (
            <option value={state.font}>{state.font.split(",")[0].replace(/["']/g, "")}</option>
          )}
          {FONTS.map((f) => (
            <option key={f.label} value={f.value} style={{ fontFamily: f.value }}>
              {f.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Text size"
          value={state.size}
          onChange={(e) =>
            e.target.value ? run().setFontSize(e.target.value).run() : run().unsetFontSize().run()
          }
          className={SELECT}
        >
          <option value="">Size</option>
          {state.size && !SIZES.includes(Number(sizePx)) && (
            <option value={state.size}>{sizePx}</option>
          )}
          {SIZES.map((s) => (
            <option key={s} value={`${s}px`}>
              {s}
            </option>
          ))}
        </select>
        <Divider />
        <ToolButton label="Bold" Icon={Bold} active={state.bold} onClick={() => run().toggleBold().run()} />
        <ToolButton label="Italic" Icon={Italic} active={state.italic} onClick={() => run().toggleItalic().run()} />
        <ToolButton label="Underline" Icon={Underline} active={state.underline} onClick={() => run().toggleUnderline().run()} />
        <ToolButton label="Strikethrough" Icon={Strikethrough} active={state.strike} onClick={() => run().toggleStrike().run()} />
        <ColorMenu
          label="Text color"
          Icon={Type}
          value={state.color}
          colors={TEXT_COLORS}
          onPick={(c) => (c ? run().setColor(c).run() : run().unsetColor().run())}
        />
        <ColorMenu
          label="Highlight"
          Icon={Highlighter}
          value={state.highlight}
          colors={HIGHLIGHTS}
          onPick={(c) => (c ? run().setBackgroundColor(c).run() : run().unsetBackgroundColor().run())}
        />
        <Divider />
        {(
          [
            ["left", "Align left", AlignLeft],
            ["center", "Center", AlignCenter],
            ["right", "Align right", AlignRight],
            ["justify", "Justify", AlignJustify],
          ] as const
        ).map(([align, label, Icon]) => (
          <ToolButton
            key={align}
            label={label}
            Icon={Icon}
            active={state.align === align}
            onClick={() => run().setTextAlign(align).run()}
          />
        ))}
        <Divider />
        <ToolButton label="Bullet list" Icon={List} active={state.bullets} onClick={() => run().toggleBulletList().run()} />
        <ToolButton label="Numbered list" Icon={ListOrdered} active={state.numbers} onClick={() => run().toggleOrderedList().run()} />
        <ToolButton label="Quote" Icon={Quote} active={state.quote} onClick={() => run().toggleBlockquote().run()} />
        <Divider />
        <ToolButton
          label="Link"
          Icon={Link2}
          active={state.link}
          onClick={() => {
            setLinkError(false);
            setLink(link === null ? String(editor.getAttributes("link").href ?? "") : null);
          }}
        />
        <ToolButton label="Add picture" Icon={ImagePlus} disabled={uploading} onClick={onPickImages} />
        <ToolButton
          label="Clear formatting"
          Icon={RemoveFormatting}
          onClick={() => run().unsetAllMarks().clearNodes().run()}
        />
      </div>

      {link !== null && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveLink();
          }}
          className="flex flex-wrap items-center gap-2 px-3 py-2 border-t border-gray-200"
        >
          <input
            autoFocus
            type="text"
            inputMode="url"
            aria-label="Link address"
            placeholder="Paste a link, like https://example.com"
            value={link}
            onChange={(e) => {
              setLinkError(false);
              setLink(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") setLink(null);
            }}
            className="flex-1 min-w-[180px] h-9 px-3 rounded-lg border border-gray-300 text-sm outline-none focus:border-[var(--theme-color)]"
          />
          <button type="submit" className="h-9 px-4 rounded-lg bg-gray-900 text-white text-sm font-semibold cursor-pointer">
            {state.link && !link.trim() ? "Remove link" : "Save link"}
          </button>
          {linkError && (
            <p role="alert" className="w-full text-sm font-medium text-red-600">
              This link does not look right.
            </p>
          )}
        </form>
      )}

      {state.image && (
        <div role="group" aria-label="Picture" className="flex flex-wrap items-center gap-1.5 px-3 py-2 border-t border-gray-200 text-sm">
          <span className="mr-1 font-semibold">Picture</span>
          {THREAD_IMAGE_SIZES.map((size) => (
            <button
              key={size}
              type="button"
              aria-pressed={state.image === size}
              onClick={() => run().updateAttributes("image", { size }).run()}
              className={`h-8 px-3 rounded-lg capitalize cursor-pointer ${
                state.image === size ? "bg-gray-900 text-white" : "hover:bg-gray-100"
              }`}
            >
              {size}
            </button>
          ))}
          <span className="w-px h-6 mx-1 bg-gray-200 max-sm:hidden" aria-hidden />
          <button
            type="button"
            disabled={uploading}
            onClick={onReplaceImage}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg hover:bg-gray-100 cursor-pointer disabled:opacity-50"
          >
            <ImageUp className="w-4 h-4" /> Replace
          </button>
          {!state.isGif && (
            <button
              type="button"
              disabled={uploading}
              onClick={onCropImage}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg hover:bg-gray-100 cursor-pointer disabled:opacity-50"
            >
              <Crop className="w-4 h-4" /> Crop
            </button>
          )}
          <button
            type="button"
            disabled={uploading}
            onClick={() => run().deleteSelection().run()}
            className="disabled:opacity-50 ml-auto inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" /> Remove
          </button>
        </div>
      )}
      {uploading && (
        <p role="status" className="px-3 py-2 border-t border-gray-200 text-sm font-medium text-gray-700">
          Adding picture...
        </p>
      )}
    </div>
  );
}

/** A Word-like editor. `children` gets the text area, to place it on the page design. */
export default function RichTextEditor({
  initial,
  onChange,
  onUploading,
  children,
}: {
  initial: ThreadNode;
  onChange: (doc: ThreadNode) => void;
  onUploading: (uploading: boolean) => void;
  children: (area: React.ReactNode) => React.ReactNode;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const replaceRef = useRef<HTMLInputElement>(null);
  /** The picture that Replace or Crop was pressed for. */
  const target = useRef<{ src: string; pos: number } | null>(null);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  // The editor keeps its first callbacks, so they go through refs.
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const addImagesRef = useRef<(files: File[], at?: number) => void>(() => {});

  const editor = useEditor({
    immediatelyRender: false,
    content: initial,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: { openOnClick: false, protocols: ["http", "https", "mailto"] },
      }),
      TextStyle,
      Color,
      BackgroundColor,
      FontFamily,
      FontSize,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      ThreadImage,
      Placeholder.configure({ placeholder: "Write your thread here. You can paste pictures too." }),
    ],
    editorProps: {
      attributes: { class: "fs-rich", role: "textbox", "aria-label": "Thread text", "aria-multiline": "true" },
      transformPastedHTML: tidyPastedHtml,
      handlePaste: (_view, event) => {
        const files = imageFiles(event.clipboardData);
        // Copied Word text also carries a picture of itself.
        if (files.length === 0 || event.clipboardData?.getData("text/plain")) return false;
        addImagesRef.current(files);
        return true;
      },
      handleDrop: (view, event) => {
        const files = imageFiles(event.dataTransfer);
        if (files.length === 0) return false;
        event.preventDefault();
        addImagesRef.current(
          files,
          view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos
        );
        return true;
      },
    },
    onUpdate: ({ editor: e }) => onChangeRef.current(e.getJSON() as ThreadNode),
  });

  const busy = (value: boolean) => {
    setUploading(value);
    onUploading(value);
  };

  addImagesRef.current = async (files, at) => {
    if (!editor || uploading) return;
    setError("");
    busy(true);
    if (at !== undefined) editor.commands.setTextSelection(at);
    try {
      for (const file of files) {
        const src = await uploadThreadImage(file);
        // The line after the picture gets the cursor, so typing continues below it.
        editor
          .chain()
          .focus()
          .insertContent([{ type: "image", attrs: { src } }, { type: "paragraph" }])
          .run();
      }
    } catch (err) {
      setError((err instanceof Error && err.message) || "Could not add the picture.");
    } finally {
      busy(false);
    }
  };

  const pickTarget = () => {
    if (!editor?.isActive("image")) return null;
    target.current = {
      src: String(editor.getAttributes("image").src),
      pos: editor.state.selection.from,
    };
    return target.current;
  };

  /** Uploads the file and shows it in place of the picture, which may have moved meanwhile. */
  const swapImage = async (file: File, keepAlt: boolean) => {
    const old = target.current;
    if (!editor || !old || uploading) return;
    setError("");
    busy(true);
    try {
      const src = await uploadThreadImage(file);
      let at = -1;
      editor.state.doc.descendants((node, pos) => {
        if (node.type.name !== "image" || node.attrs.src !== old.src) return;
        if (at < 0 || Math.abs(pos - old.pos) < Math.abs(at - old.pos)) at = pos;
      });
      if (at < 0) throw new Error("That picture is no longer in the text.");
      editor
        .chain()
        .setNodeSelection(at)
        .updateAttributes("image", { src, ...(!keepAlt && { alt: null }) })
        .run();
    } finally {
      busy(false);
    }
  };

  if (!editor) return <div className="h-[420px] rounded-2xl bg-gray-200/70 animate-pulse" aria-label="Loading" />;

  return (
    <div>
      <Toolbar
        editor={editor}
        uploading={uploading}
        onPickImages={() => fileRef.current?.click()}
        onReplaceImage={() => pickTarget() && replaceRef.current?.click()}
        onCropImage={() => setCropSrc(pickTarget()?.src ?? null)}
      />
      {cropSrc && (
        <ImageCropDialog
          src={cropSrc}
          onCrop={(file) => swapImage(file, true)}
          onClose={() => setCropSrc(null)}
        />
      )}
      <input
        ref={replaceRef}
        type="file"
        hidden
        aria-label="New picture"
        accept="image/jpeg,image/png,image/gif,image/webp"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) {
            swapImage(file, false).catch((err) =>
              setError((err instanceof Error && err.message) || "Could not replace the picture.")
            );
          }
        }}
      />
      {error && (
        <p role="alert" className="px-4 py-2.5 border-x border-gray-200 bg-red-50 text-sm font-medium text-red-700">
          {error}
        </p>
      )}
      <input
        ref={fileRef}
        type="file"
        multiple
        hidden
        aria-label="Pictures"
        accept="image/jpeg,image/png,image/gif,image/webp"
        onChange={(e) => {
          addImagesRef.current(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
      {children(<EditorContent editor={editor} />)}
    </div>
  );
}

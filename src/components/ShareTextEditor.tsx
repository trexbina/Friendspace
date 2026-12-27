"use client";

import React, { useRef, useState } from "react";
import {
  EditorContent,
  Mark,
  Node,
  NodeViewWrapper,
  type NodeViewProps,
  ReactNodeViewRenderer,
  useEditor,
  useEditorState,
} from "@tiptap/react";
import { StarterKit } from "@tiptap/starter-kit";
import { Placeholder } from "@tiptap/extensions";
import { ImagePlus, Link2, Link2Off, Redo2, Trash2, Undo2 } from "lucide-react";
import { type ShareDocNode, docToShareText, shareTextToDoc } from "@/lib/share-doc";
import { isShareImageUrl } from "@/lib/share-text";
import { sendForm } from "@/lib/upload-client";
import ShareLinkPicker from "./ShareLinkPicker";
import { SHARE_LINK_CLASS } from "./ShareText";

/** A linked word. It looks like a link, but pressing it only moves the cursor. */
const ShareLink = Mark.create({
  name: "shareLink",
  inclusive: false,
  addAttributes() {
    return {
      target: {
        default: null,
        parseHTML: (el: HTMLElement) => el.getAttribute("data-share-link"),
        renderHTML: (attrs: Record<string, unknown>) => ({ "data-share-link": attrs.target }),
      },
    };
  },
  parseHTML: () => [{ tag: "span[data-share-link]" }],
  renderHTML: ({ HTMLAttributes }) => ["span", { ...HTMLAttributes, class: SHARE_LINK_CLASS }, 0],
});

function PictureView({ node, selected, deleteNode }: NodeViewProps) {
  return (
    <NodeViewWrapper className="relative w-fit max-w-full" data-drag-handle>
      <img
        src={node.attrs.src}
        alt={node.attrs.caption}
        className={`max-w-full max-h-[560px] rounded-2xl cursor-grab ${
          selected ? "outline-3 outline-offset-2 outline-[var(--share-link)]" : ""
        }`}
      />
      <button
        type="button"
        contentEditable={false}
        aria-label="Remove picture"
        onClick={deleteNode}
        className="absolute top-2 right-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/65 text-white font-sans text-xs leading-5 font-semibold cursor-pointer hover:bg-black/80"
      >
        <Trash2 className="w-3.5 h-3.5" /> Remove
      </button>
    </NodeViewWrapper>
  );
}

const SharePicture = Node.create({
  name: "shareImage",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes: () => ({ src: { default: "" }, caption: { default: "" } }),
  parseHTML: () => [
    {
      tag: "img[data-share-image]",
      getAttrs: (el) => (isShareImageUrl(el.getAttribute("src")) ? null : false),
    },
  ],
  renderHTML: ({ HTMLAttributes }) => ["img", { ...HTMLAttributes, "data-share-image": "" }],
  addNodeView: () => ReactNodeViewRenderer(PictureView),
});

const imageFiles = (data: DataTransfer | null) =>
  Array.from(data?.files ?? []).filter((f) => f.type.startsWith("image/"));

async function uploadPicture(file: File): Promise<string> {
  const form = new FormData();
  form.append("image", file);
  const res = await sendForm("/api/sharespace/images", form, { image: "sharespace-design" });
  const data = await res.json();
  if (!data.success) throw new Error(data.error);
  return data.url;
}

/** Edits Share Space text right on the page, looking the way visitors see it. */
export default function ShareTextEditor({
  initial,
  label,
  placeholder,
  dark,
  sections,
  onChange,
  onUploading,
}: {
  /** Later changes from outside need a new key. */
  initial: string;
  label: string;
  placeholder: string;
  dark: boolean;
  /** The sections a word can link to. */
  sections: ReadonlyArray<{ id: string; title: string }>;
  onChange: (value: string) => void;
  onUploading: (uploading: boolean) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [linking, setLinking] = useState<{ from: number; to: number; word: string } | null>(null);
  const [error, setError] = useState("");
  // The editor keeps its first callbacks, so they go through refs.
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const addPicturesRef = useRef<(files: File[], at?: number) => void>(() => {});

  const editor = useEditor({
    immediatelyRender: false,
    content: shareTextToDoc(initial),
    extensions: [
      // Only plain text: no bold, lists or other marks that would not be saved.
      StarterKit.configure({
        blockquote: false,
        bold: false,
        bulletList: false,
        code: false,
        codeBlock: false,
        hardBreak: false,
        heading: false,
        horizontalRule: false,
        italic: false,
        link: false,
        listItem: false,
        listKeymap: false,
        orderedList: false,
        strike: false,
        underline: false,
      }),
      ShareLink,
      SharePicture,
      Placeholder.configure({ placeholder }),
    ],
    editorProps: {
      attributes: {
        class: "fs-share-text",
        role: "textbox",
        "aria-label": label,
        "aria-multiline": "true",
      },
      handleKeyDown: (view, event) => {
        if (event.key !== "Enter" || !event.shiftKey) return false;
        view.dispatch(view.state.tr.split(view.state.selection.from).scrollIntoView());
        return true;
      },
      handlePaste: (_view, event) => {
        const text = event.clipboardData?.getData("text/plain") ?? "";
        const files = imageFiles(event.clipboardData);
        if (files.length > 0 && !text) {
          addPicturesRef.current(files);
          return true;
        }
        // Text copied inside the editor keeps its links and pictures.
        if (!text || event.clipboardData?.getData("text/html").includes("data-pm-slice"))
          return false;
        const blocks = shareTextToDoc(text).content ?? [];
        const onlyLine = blocks.length === 1 && blocks[0].type === "paragraph";
        editorRef.current?.commands.insertContent(onlyLine ? (blocks[0].content ?? []) : blocks);
        return true;
      },
      handleDrop: (view, event) => {
        const files = imageFiles(event.dataTransfer);
        if (files.length === 0) return false;
        event.preventDefault();
        addPicturesRef.current(
          files,
          view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos,
        );
        return true;
      },
    },
    onUpdate: ({ editor: e }) => onChangeRef.current(docToShareText(e.getJSON() as ShareDocNode)),
  });
  const editorRef = useRef(editor);
  editorRef.current = editor;

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      link: e?.isActive("shareLink") ?? false,
      canUndo: e?.can().undo() ?? false,
      canRedo: e?.can().redo() ?? false,
    }),
  });

  addPicturesRef.current = async (files, at) => {
    if (!editor || uploading || files.length === 0) return;
    setError("");
    setUploading(true);
    onUploading(true);
    if (at !== undefined) editor.commands.setTextSelection(at);
    try {
      for (const file of files) {
        const src = await uploadPicture(file);
        if (editor.isDestroyed) break;
        // The line after the picture gets the cursor, so typing continues below it.
        editor
          .chain()
          .focus()
          .insertContent([{ type: "shareImage", attrs: { src } }, { type: "paragraph" }])
          .run();
      }
    } catch (err) {
      setError((err instanceof Error && err.message) || "Could not add the picture.");
    } finally {
      setUploading(false);
      onUploading(false);
    }
  };

  const startLink = () => {
    if (!editor) return;
    if (linking) return setLinking(null);
    if (editor.isActive("shareLink")) editor.commands.extendMarkRange("shareLink");
    let { from, to } = editor.state.selection;
    const picked = editor.state.doc.textBetween(from, to, "\n", "\n");
    if (picked.includes("\n")) return setError("Select words on one line, without a picture.");
    // Double-clicking a word often selects the space after it.
    from += picked.length - picked.trimStart().length;
    to = from + picked.trim().length;
    setError("");
    setLinking({ from, to, word: picked.trim() });
  };

  const addLink = (word: string, target: string) => {
    if (!editor || !linking) return;
    editor
      .chain()
      .focus()
      .insertContentAt(linking, {
        type: "text",
        text: word,
        marks: [{ type: "shareLink", attrs: { target } }],
      })
      .run();
    setLinking(null);
  };

  const tool = `inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-default ${
    dark ? "hover:bg-slate-700" : "hover:bg-gray-100"
  }`;
  // Keeps the text selected while a button is pressed.
  const keep = {
    type: "button" as const,
    onMouseDown: (e: React.MouseEvent) => e.preventDefault(),
  };

  if (!editor) {
    return <div className="h-60 rounded-xl bg-current/5 animate-pulse" aria-label="Loading" />;
  }

  return (
    <div>
      <div className="sticky top-[var(--edit-bar,0px)] z-10 mb-3 font-sans leading-5">
        <div
          role="toolbar"
          aria-label="Text tools"
          className={`w-fit max-w-full flex flex-wrap items-center gap-0.5 p-1 rounded-xl border shadow-sm ${
            dark
              ? "bg-slate-800 border-slate-700 text-slate-100"
              : "bg-white border-gray-200 text-gray-800"
          }`}
        >
          <button
            {...keep}
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className={tool}
          >
            <ImagePlus className="w-4 h-4" /> {uploading ? "Adding..." : "Add image"}
          </button>
          <button {...keep} aria-expanded={linking !== null} onClick={startLink} className={tool}>
            <Link2 className="w-4 h-4" /> {state?.link ? "Change link" : "Link word"}
          </button>
          {state?.link && (
            <button
              {...keep}
              onClick={() =>
                editor.chain().focus().extendMarkRange("shareLink").unsetMark("shareLink").run()
              }
              className={tool}
            >
              <Link2Off className="w-4 h-4" /> Remove link
            </button>
          )}
          <button
            {...keep}
            aria-label="Undo"
            title="Undo"
            disabled={!state?.canUndo}
            onClick={() => editor.chain().focus().undo().run()}
            className={tool}
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            {...keep}
            aria-label="Redo"
            title="Redo"
            disabled={!state?.canRedo}
            onClick={() => editor.chain().focus().redo().run()}
            className={tool}
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>
        {linking && (
          <div className="mt-2 max-w-[640px]">
            <ShareLinkPicker
              key={`${linking.from}:${linking.to}`}
              word={linking.word}
              sections={sections}
              onCancel={() => setLinking(null)}
              onPick={addLink}
            />
          </div>
        )}
        {error && (
          <p
            role="alert"
            className="mt-2 w-fit px-3 py-1.5 rounded-lg bg-red-50 text-sm font-medium text-red-700"
          >
            {error}
          </p>
        )}
      </div>
      <input
        ref={fileRef}
        type="file"
        multiple
        hidden
        aria-label={`${label} images`}
        accept="image/jpeg,image/png,image/gif,image/webp"
        onChange={(e) => {
          addPicturesRef.current(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
      <EditorContent
        editor={editor}
        className="rounded-xl border-2 border-dashed border-current/20 px-3 sm:px-4 py-3 focus-within:border-solid focus-within:border-[var(--share-link)]"
      />
    </div>
  );
}

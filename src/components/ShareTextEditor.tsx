"use client";

import React, { useRef, useState } from "react";
import {
  type Editor,
  EditorContent,
  Mark,
  Node,
  NodeViewWrapper,
  type NodeViewProps,
  ReactNodeViewRenderer,
  useEditor,
  useEditorState,
} from "@tiptap/react";
import { closeHistory } from "@tiptap/pm/history";
import { NodeSelection, TextSelection } from "@tiptap/pm/state";
import { StarterKit } from "@tiptap/starter-kit";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import { Placeholder } from "@tiptap/extensions";
import {
  ArrowDown,
  ArrowUp,
  Bold,
  FileUp,
  GripVertical,
  ImagePlus,
  Italic,
  Link2,
  Link2Off,
  List,
  Redo2,
  Table2,
  Trash2,
  Underline,
  Undo2,
} from "lucide-react";
import { looksLikeMarkdown, markdownToShareText } from "@/lib/markdown-to-share";
import { type ShareDocNode, docToShareText, shareTextToDoc } from "@/lib/share-doc";
import { isShareImageUrl } from "@/lib/share-text";
import { sendForm } from "@/lib/upload-client";
import ShareLinkPicker from "./ShareLinkPicker";
import { SHARE_LINK_CLASS } from "./ShareText";

/** A linked word. It looks like a link, but pressing it only moves the cursor. */
const ShareLink = Mark.create({
  name: "shareLink",
  // Outside the other marks, as on the page visitors see.
  priority: 1000,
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

const ShareSizeMark = Mark.create({
  name: "shareSize",
  priority: 900,
  addAttributes() {
    return {
      size: {
        default: "large",
        parseHTML: (el: HTMLElement) => el.getAttribute("data-share-size"),
        renderHTML: (attrs: Record<string, unknown>) => ({ "data-share-size": attrs.size }),
      },
    };
  },
  parseHTML: () => [{ tag: "span[data-share-size]" }],
  renderHTML: ({ HTMLAttributes }) => ["span", HTMLAttributes, 0],
});

const STYLES = [
  { name: "bold", label: "Bold", Icon: Bold },
  { name: "italic", label: "Italic", Icon: Italic },
  { name: "underline", label: "Underline", Icon: Underline },
] as const;

const BULLET = "• ";

/** Puts a bullet before every selected line, or takes them away when all have one. */
function toggleBullets(editor: Editor) {
  const { state } = editor;
  const lines: Array<{ at: number; on: boolean }> = [];
  state.doc.nodesBetween(state.selection.from, state.selection.to, (node, pos) => {
    if (node.type.name === "paragraph")
      lines.push({ at: pos + 1, on: node.textContent.startsWith(BULLET) });
  });
  const remove = lines.every((l) => l.on);
  const { tr } = state;
  for (const { at, on } of lines.reverse()) {
    if (remove) tr.delete(at, at + BULLET.length);
    else if (!on) tr.insert(at, state.schema.text(BULLET));
  }
  editor.view.dispatch(tr);
  editor.view.focus();
}

function PictureView({ node, selected, deleteNode, editor, getPos }: NodeViewProps) {
  // For phones and keyboards, where dragging is not possible.
  const move = (down: boolean) => {
    const pos = getPos();
    if (pos === undefined) return;
    const { tr, doc } = editor.state;
    const end = pos + node.nodeSize;
    const other = down ? doc.resolve(end).nodeAfter : doc.resolve(pos).nodeBefore;
    if (!other) return;
    const to = down ? pos + other.nodeSize : pos - other.nodeSize;
    // Undo takes back one move at a time.
    editor.view.dispatch(closeHistory(tr.delete(pos, end).insert(to, node)));
    requestAnimationFrame(() => {
      const el = editor.view.nodeDOM(to);
      if (el instanceof HTMLElement) el.scrollIntoView({ block: "nearest" });
    });
  };
  const button =
    "inline-flex items-center justify-center gap-1.5 min-w-8 h-8 px-2 rounded-full cursor-pointer hover:bg-white/20";
  return (
    <NodeViewWrapper className="relative w-fit max-w-full" data-drag-handle>
      <img
        src={node.attrs.src}
        alt={node.attrs.caption}
        className={`max-w-full max-h-[560px] rounded-2xl cursor-grab ${
          selected ? "outline-3 outline-offset-2 outline-[var(--share-link)]" : ""
        }`}
      />
      <div
        contentEditable={false}
        className="absolute top-2 left-2 flex items-center p-0.5 rounded-full bg-black/70 text-white font-sans text-xs leading-5 font-semibold"
      >
        <span className="hidden sm:inline-flex items-center gap-1 h-8 pl-2 pr-2.5 cursor-grab">
          <GripVertical className="w-4 h-4" /> Drag to move
        </span>
        <button
          type="button"
          aria-label="Move picture up"
          title="Move up"
          onClick={() => move(false)}
          className={button}
        >
          <ArrowUp className="w-4 h-4" />
        </button>
        <button
          type="button"
          aria-label="Move picture down"
          title="Move down"
          onClick={() => move(true)}
          className={button}
        >
          <ArrowDown className="w-4 h-4" />
        </button>
        <button
          type="button"
          aria-label="Remove picture"
          title="Remove"
          onClick={deleteNode}
          className={button}
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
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

/** Lines of a cell are joined when saved, so a cell holds just one. */
const TABLE = [
  Table.configure({ resizable: false }),
  TableRow,
  TableHeader.extend({ content: "paragraph" }),
  TableCell.extend({ content: "paragraph" }),
];

const TABLE_TOOLS = [
  { label: "Add row", run: (e: Editor) => e.chain().focus().addRowAfter().run() },
  { label: "Add column", run: (e: Editor) => e.chain().focus().addColumnAfter().run() },
  { label: "Delete row", run: (e: Editor) => e.chain().focus().deleteRow().run() },
  { label: "Delete column", run: (e: Editor) => e.chain().focus().deleteColumn().run() },
  { label: "Delete table", run: (e: Editor) => e.chain().focus().deleteTable().run() },
];

/** Pictures, tables and files can't go inside a cell, so they go below its table. */
function leaveTable(editor: Editor) {
  const { $from } = editor.state.selection;
  for (let depth = $from.depth; depth > 0; depth--) {
    if ($from.node(depth).type.name !== "table") continue;
    const end = $from.after(depth);
    editor
      .chain()
      .insertContentAt(end, { type: "paragraph" })
      .setTextSelection(end + 1)
      .run();
    return;
  }
}

const MAX_TEXT_FILE = 2 * 1024 * 1024;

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
  const textFileRef = useRef<HTMLInputElement>(null);
  /** A file that was read, until the user says where it goes. */
  const [importing, setImporting] = useState<{ name: string; text: string } | null>(null);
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
      // Only what the saved text can hold.
      StarterKit.configure({
        blockquote: false,
        bulletList: false,
        code: false,
        codeBlock: false,
        hardBreak: false,
        heading: false,
        horizontalRule: false,
        link: false,
        listItem: false,
        listKeymap: false,
        orderedList: false,
        strike: false,
        // The line is drawn outside the element that has the page's own colors.
        dropcursor: { width: 4, color: "#2b7de0" },
      }),
      ShareLink,
      ShareSizeMark,
      SharePicture,
      ...TABLE,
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
        if (event.key !== "Enter" || event.isComposing) return false;
        const { selection, tr } = view.state;
        if (!(selection instanceof TextSelection)) return false;
        const { $from, empty } = selection;
        if (editorRef.current?.isActive("table")) {
          // A cell is one line, so Enter goes to the next one, as Tab does.
          editorRef.current.commands.goToNextCell();
          return true;
        }
        const bullet =
          empty && $from.parentOffset >= BULLET.length && $from.parent.textContent.startsWith(BULLET);
        if (bullet && $from.parent.textContent === BULLET) {
          // Enter on an empty bullet ends the list.
          view.dispatch(tr.delete($from.start(), $from.end()));
          return true;
        }
        if (!bullet && !event.shiftKey) return false;
        tr.deleteSelection();
        tr.split(tr.selection.from);
        if (bullet) tr.insertText(BULLET);
        // The next line keeps the size and style.
        view.dispatch(tr.setStoredMarks(view.state.storedMarks ?? $from.marks()).scrollIntoView());
        return true;
      },
      handleTextInput: (view, _from, _to, text) => {
        // Typing on a selected picture writes below it, and does not replace it.
        const { selection, schema, tr } = view.state;
        if (!(selection instanceof NodeSelection)) return false;
        tr.insert(selection.to, schema.nodes.paragraph.create(null, schema.text(text)));
        tr.setSelection(TextSelection.create(tr.doc, selection.to + 1 + text.length));
        view.dispatch(tr.scrollIntoView());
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
        if (editorRef.current?.isActive("table")) {
          const words = shareTextToDoc(text.trim().replace(/\s*\n\s*/g, " ")).content?.[0];
          if (words?.type === "paragraph")
            editorRef.current.commands.insertContent(words.content ?? []);
          return true;
        }
        const saved = looksLikeMarkdown(text) ? markdownToShareText(text) : text;
        const blocks = shareTextToDoc(saved).content ?? [];
        const onlyLine = blocks.length === 1 && blocks[0].type === "paragraph";
        editorRef.current?.commands.insertContent(onlyLine ? (blocks[0].content ?? []) : blocks);
        return true;
      },
      handleDrop: (view, event, _slice, moved) => {
        // Browsers also offer a dragged picture of the page as a file.
        if (moved || view.dragging) return false;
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
      bold: e?.isActive("bold") ?? false,
      italic: e?.isActive("italic") ?? false,
      underline: e?.isActive("underline") ?? false,
      table: e?.isActive("table") ?? false,
      size: e?.isActive("shareSize") ? String(e.getAttributes("shareSize").size) : "",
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
        leaveTable(editor);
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

  const addTable = () => {
    if (!editor) return;
    leaveTable(editor);
    editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
  };

  const readTextFile = async (file: File | undefined) => {
    if (!editor || !file) return;
    setError("");
    setLinking(null);
    if (file.size > MAX_TEXT_FILE) return setError("That file is too big. The limit is 2 MB.");
    try {
      const raw = await file.text();
      // Text files have no zero characters. Word and PDF files do.
      if (raw.includes("\0")) return setError("Please choose a .md or .txt file.");
      const text = markdownToShareText(raw);
      if (!text.trim()) return setError("There is no text in that file.");
      if (editor.isDestroyed) return;
      if (editor.getText().trim()) setImporting({ name: file.name, text });
      else putText(text, true);
    } catch {
      setError("Could not read that file.");
    }
  };

  const putText = (text: string, replace: boolean) => {
    if (!editor) return;
    const content = shareTextToDoc(text).content ?? [];
    if (replace) editor.chain().focus().selectAll().insertContent(content).focus("start").run();
    else {
      leaveTable(editor);
      editor.chain().focus().insertContent(content).run();
    }
    setImporting(null);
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
          <select
            aria-label="Text size"
            value={state?.size ?? ""}
            onChange={(e) => {
              const run = editor.chain().focus();
              if (e.target.value) run.setMark("shareSize", { size: e.target.value }).run();
              else run.unsetMark("shareSize").run();
            }}
            className={`${tool} ${dark ? "bg-slate-800" : "bg-white"}`}
          >
            <option value="small">Small</option>
            <option value="">Normal</option>
            <option value="large">Large</option>
            <option value="huge">Extra large</option>
          </select>
          {STYLES.map(({ name, label: title, Icon }) => (
            <button
              key={name}
              {...keep}
              aria-label={title}
              title={title}
              aria-pressed={state?.[name] ?? false}
              onClick={() => editor.chain().focus().toggleMark(name).run()}
              className={`${tool} ${
                state?.[name] ? (dark ? "bg-slate-600" : "bg-gray-900 text-white hover:bg-gray-700") : ""
              }`}
            >
              <Icon className="w-4 h-4" />
            </button>
          ))}
          <button
            {...keep}
            aria-label="Bullets"
            title="Bullets"
            onClick={() => toggleBullets(editor)}
            className={tool}
          >
            <List className="w-4 h-4" />
          </button>
          <button
            {...keep}
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className={tool}
          >
            <ImagePlus className="w-4 h-4" /> {uploading ? "Adding..." : "Add image"}
          </button>
          <button {...keep} onClick={addTable} className={tool}>
            <Table2 className="w-4 h-4" /> Table
          </button>
          <button
            {...keep}
            title="Add the text of a Markdown (.md) or text file"
            onClick={() => textFileRef.current?.click()}
            className={tool}
          >
            <FileUp className="w-4 h-4" /> Import .md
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
        {state?.table && (
          <div
            role="toolbar"
            aria-label="Table tools"
            className={`mt-2 w-fit max-w-full flex flex-wrap items-center gap-0.5 p-1 rounded-xl border shadow-sm ${
              dark
                ? "bg-slate-800 border-slate-700 text-slate-100"
                : "bg-white border-gray-200 text-gray-800"
            }`}
          >
            {TABLE_TOOLS.map(({ label: title, run }) => (
              <button key={title} {...keep} onClick={() => run(editor)} className={tool}>
                {title}
              </button>
            ))}
          </div>
        )}
        {importing && (
          <div
            role="group"
            aria-label="Import file"
            className={`mt-2 w-fit max-w-full flex flex-wrap items-center gap-1 p-2 pl-3 rounded-xl border shadow-sm text-sm ${
              dark
                ? "bg-slate-800 border-slate-700 text-slate-100"
                : "bg-white border-gray-200 text-gray-800"
            }`}
          >
            <span className="mr-2 break-all">
              Where should <b>{importing.name}</b> go?
            </span>
            <button {...keep} onClick={() => putText(importing.text, true)} className={tool}>
              Replace all text
            </button>
            <button {...keep} onClick={() => putText(importing.text, false)} className={tool}>
              Add at the cursor
            </button>
            <button {...keep} onClick={() => setImporting(null)} className={tool}>
              Cancel
            </button>
          </div>
        )}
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
      <input
        ref={textFileRef}
        type="file"
        hidden
        aria-label={`${label} file`}
        accept=".md,.markdown,.txt,text/markdown,text/plain"
        onChange={(e) => {
          readTextFile(e.target.files?.[0]);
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

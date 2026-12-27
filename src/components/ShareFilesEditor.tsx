"use client";

import React, { useState } from "react";
import { Trash2, Upload } from "lucide-react";
import { formatBytes } from "@/lib/sharespace";
import { AttachmentKindIcon } from "./ShareEmblem";

const FILE_TYPES = "image/*,video/*,.pdf,.csv,.xls,.xlsx,.ods,.doc,.docx,.ppt,.pptx,.txt,.md";

export interface EditableFile {
  key: number;
  kind: string;
  name: string;
  size: number;
  remove: () => void;
}

/** Adds and removes the page's files. */
export default function ShareFilesEditor({
  files,
  usedBytes,
  uploading,
  savesRightAway,
  onAdd,
}: {
  files: EditableFile[];
  usedBytes: number;
  uploading: boolean;
  savesRightAway: boolean;
  onAdd: (files: File[]) => Promise<string | null>;
}) {
  const [error, setError] = useState("");
  const add = async (list: FileList | null) =>
    setError((await onAdd(Array.from(list ?? []))) ?? "");

  return (
    <div className="space-y-4">
      <label
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (!uploading) add(e.dataTransfer.files);
        }}
        className="flex flex-col items-center gap-1.5 px-4 py-10 rounded-2xl border-2 border-dashed border-current/30 hover:border-current/60 cursor-pointer text-center"
      >
        <Upload className="w-6 h-6" />
        <span className="text-base font-bold">
          {uploading ? "Uploading..." : "Choose files or drop them here"}
        </span>
        <span className="text-sm opacity-75">
          Images, videos, PDFs, spreadsheets and documents. {formatBytes(usedBytes)} of 100 MB used.
        </span>
        <input
          type="file"
          multiple
          hidden
          aria-label="Files"
          disabled={uploading}
          accept={FILE_TYPES}
          onChange={async (e) => {
            const input = e.target;
            await add(input.files);
            input.value = "";
          }}
        />
      </label>
      {error && (
        <p
          role="alert"
          className="w-fit px-3 py-1.5 rounded-lg bg-red-50 text-sm font-medium text-red-700"
        >
          {error}
        </p>
      )}
      {files.length > 0 && (
        <ul className="grid lg:grid-cols-2 gap-2.5">
          {files.map((f) => (
            <li
              key={f.key}
              className="flex items-center gap-3 px-4 py-3 rounded-xl border border-current/20 text-sm"
            >
              <AttachmentKindIcon kind={f.kind} />
              <span className="flex-1 min-w-0 truncate font-semibold">{f.name}</span>
              <span className="text-xs opacity-75">{formatBytes(f.size)}</span>
              <button
                type="button"
                aria-label={`Remove ${f.name}`}
                onClick={f.remove}
                className="p-1.5 rounded-lg opacity-60 hover:opacity-100 hover:text-red-600 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {savesRightAway && (
        <p className="text-sm opacity-75">
          Files are added and removed right away, without pressing Save.
        </p>
      )}
    </div>
  );
}

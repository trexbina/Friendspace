"use client";

import React, { useState } from "react";
import { ImagePlus, MoveVertical, Trash2 } from "lucide-react";
import type { GroupDetail } from "@/lib/groups";
import { moveGroupCover, removeGroupCover, uploadGroupCover } from "@/lib/groups-client";

const BUTTON =
  "inline-flex items-center gap-1.5 h-9 px-4 rounded-full border border-gray-300 bg-white text-sm font-semibold text-gray-900 shadow-sm hover:border-gray-500 cursor-pointer";

/** Opens the file picker. Also used before a group exists, so it only hands over the file. */
export function PickImageButton({
  label,
  disabled = false,
  onPick,
}: {
  label: string;
  disabled?: boolean;
  onPick: (file: File) => void;
}) {
  return (
    <label
      className={`${BUTTON} focus-within:ring-2 focus-within:ring-gray-900 ${disabled ? "opacity-60" : ""}`}
    >
      <ImagePlus className="w-4 h-4" />
      {label}
      <input
        type="file"
        disabled={disabled}
        accept="image/jpeg,image/png,image/gif,image/webp"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onPick(file);
        }}
      />
    </label>
  );
}

/** The picture on top of the group's page. Group admins can add, move and remove it here. */
export default function GroupCover({
  group,
  canManage,
  onChange,
}: {
  group: GroupDetail;
  canManage: boolean;
  onChange: (group: GroupDetail) => void;
}) {
  const [busy, setBusy] = useState(false);
  /** Set while the picture is being moved. */
  const [position, setPosition] = useState<number | null>(null);
  const [error, setError] = useState("");

  const run = async (work: () => Promise<GroupDetail>) => {
    setBusy(true);
    setError("");
    try {
      onChange(await work());
      setPosition(null);
    } catch (err) {
      setError((err instanceof Error && err.message) || "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  const pick = (file: File) => run(() => uploadGroupCover(group.id, file));
  const message = error && (
    <p role="alert" className="px-3 py-1.5 rounded-lg bg-red-50 text-sm font-medium text-red-700">
      {error}
    </p>
  );

  if (!group.coverImage) {
    if (!canManage) return null;
    return (
      <div className="flex flex-wrap items-center justify-center gap-3 px-5 py-7 border-b border-dashed border-gray-300 bg-gray-50">
        <PickImageButton label={busy ? "Uploading..." : "Add cover image"} disabled={busy} onPick={pick} />
        {message}
      </div>
    );
  }
  return (
    <div className="relative h-44 sm:h-72 bg-gray-100">
      <img
        src={group.coverImage}
        alt=""
        className="absolute inset-0 w-full h-full object-cover"
        style={{ objectPosition: `50% ${position ?? group.coverPosition}%` }}
      />
      {canManage && (
        <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-end gap-2">
          {message}
          {position !== null ? (
            <div className="flex items-center gap-3 px-4 py-2 rounded-full bg-white shadow-md">
              <input
                type="range"
                aria-label="Move the picture up or down"
                min={0}
                max={100}
                value={position}
                onChange={(e) => setPosition(Number(e.target.value))}
                className="w-32 sm:w-56 accent-gray-900"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => run(() => moveGroupCover(group.id, position))}
                className="text-sm font-bold text-gray-900 cursor-pointer"
              >
                {busy ? "Saving..." : "Done"}
              </button>
            </div>
          ) : (
            <>
              <PickImageButton label={busy ? "Please wait..." : "Change image"} disabled={busy} onPick={pick} />
              <button
                type="button"
                aria-label="Move image"
                disabled={busy}
                onClick={() => setPosition(group.coverPosition)}
                className={BUTTON}
              >
                <MoveVertical className="w-4 h-4" /> <span className="max-sm:hidden">Move</span>
              </button>
              <button
                type="button"
                aria-label="Remove image"
                disabled={busy}
                onClick={() => run(() => removeGroupCover(group.id))}
                className={BUTTON}
              >
                <Trash2 className="w-4 h-4" /> <span className="max-sm:hidden">Remove</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

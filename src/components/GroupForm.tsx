"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Globe, Lock } from "lucide-react";
import {
  DEFAULT_GROUP,
  GROUP_DESCRIPTION_MAX,
  GROUP_NAME_MAX,
  type GroupSettings,
} from "@/lib/groups";
import { PRIVACY } from "@/components/Badges";
import { uploadGroupCover } from "@/lib/groups-client";
import { Switch } from "@/components/ui/switch";
import { LABEL } from "./DesignControls";
import { PickImageButton } from "./GroupCover";

const FIELD =
  "w-full px-4 rounded-xl border border-gray-300 bg-white text-base text-gray-900 outline-none focus:border-[var(--theme-color)]";

/** Makes a new group, or changes the one with `groupId`. */
export default function GroupForm({
  groupId,
  initial = DEFAULT_GROUP,
  onSaved,
}: {
  groupId?: number;
  initial?: GroupSettings;
  onSaved?: () => void;
}) {
  const router = useRouter();
  const [form, setForm] = useState<GroupSettings>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  /** A cover for a new group. An existing group has its cover on its own page. */
  const [cover, setCover] = useState<{ file: File; url: string } | null>(null);
  useEffect(() => () => void (cover && URL.revokeObjectURL(cover.url)), [cover]);
  const set = (patch: Partial<GroupSettings>) => setForm((prev) => ({ ...prev, ...patch }));
  const wasPrivate = groupId !== undefined && initial.isPrivate;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch(groupId ? `/api/groups/${groupId}` : "/api/groups", {
        method: groupId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      if (!groupId) {
        // The group exists now. Without its picture it still works, and the picture can be added there.
        if (cover) await uploadGroupCover(data.id, cover.file).catch(() => {});
        return router.push(`/groups/${data.id}?tab=members`);
      }
      onSaved?.();
    } catch (err) {
      setError((err instanceof Error && err.message) || "Could not save the group.");
    }
    setSaving(false);
  };

  return (
    <form onSubmit={save} className="space-y-7 p-5 sm:p-8 rounded-3xl border border-gray-200 bg-white shadow-sm">
      <label className="block">
        <span className={LABEL}>Name</span>
        <input
          required
          maxLength={GROUP_NAME_MAX}
          value={form.name}
          onChange={(e) => set({ name: e.target.value })}
          placeholder="Idea Space"
          className={`${FIELD} h-12`}
        />
      </label>
      <label className="block">
        <span className={LABEL}>What is it about?</span>
        <textarea
          rows={3}
          maxLength={GROUP_DESCRIPTION_MAX}
          value={form.description}
          onChange={(e) => set({ description: e.target.value })}
          className={`${FIELD} py-3`}
        />
        <span className="block mt-1.5 text-sm text-gray-600">
          Everyone can read the name and this text, also for a private group.
        </span>
      </label>

      <div role="group" aria-label="Who can see inside">
        <div className={LABEL}>Who can see inside?</div>
        <div className="grid sm:grid-cols-2 gap-3">
          {(
            [
              [true, "Private", "Only members you invite or approve can read, post and comment.", Lock],
              [false, "Public", "Everyone can read. Members can post and comment.", Globe],
            ] as const
          ).map(([value, label, hint, Icon]) => (
            <button
              key={label}
              type="button"
              aria-pressed={form.isPrivate === value}
              disabled={wasPrivate && !value}
              onClick={() => set({ isPrivate: value })}
              className={`flex items-start gap-3 p-4 rounded-xl border text-left cursor-pointer disabled:cursor-default disabled:opacity-50 ${
                form.isPrivate === value
                  ? "border-gray-900 ring-1 ring-gray-900"
                  : "border-gray-300 hover:border-gray-500"
              }`}
            >
              <Icon className={`w-5 h-5 mt-0.5 shrink-0 ${value ? PRIVACY.private.text : PRIVACY.public.text}`} />
              <span>
                <span
                  className={`block text-base font-bold ${value ? PRIVACY.private.text : PRIVACY.public.text}`}
                >{label}</span>
                <span className="block mt-0.5 text-sm text-gray-600">{hint}</span>
              </span>
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-gray-600">
          {wasPrivate
            ? "A private group stays private, to protect what members wrote."
            : "A private group can't become public later."}
        </p>
      </div>

      <div>
        <div className={LABEL}>What is inside?</div>
        <div className="rounded-xl border border-gray-300 divide-y divide-gray-200">
          {(
            [
              ["hasWall", "Wall", "Short posts with photos, likes and comments"],
              ["hasThreads", "Threads", "Discussions with votes and comments"],
              ["hasSpaces", "Share Spaces", "Pages for ideas, with pictures and files"],
            ] as const
          ).map(([key, label, hint]) => (
            <label key={key} className="flex items-center justify-between gap-4 px-4 py-3.5 cursor-pointer">
              <span>
                <span className="block text-base font-semibold text-gray-900">{label}</span>
                <span className="block text-sm text-gray-600">{hint}</span>
              </span>
              <Switch
                aria-label={label}
                checked={form[key]}
                onCheckedChange={(checked) => set({ [key]: checked })}
              />
            </label>
          ))}
        </div>
      </div>

      {!groupId && (
        <div role="group" aria-label="Cover image">
          <div className={LABEL}>Cover image (optional)</div>
          {cover && (
            <img src={cover.url} alt="Your cover" className="mb-3 w-full h-40 rounded-xl object-cover" />
          )}
          <div className="flex flex-wrap items-center gap-3">
            <PickImageButton
              label={cover ? "Change image" : "Add image"}
              disabled={saving}
              onPick={(file) => {
                if (file.size > 15 * 1024 * 1024) return setError("Pictures can be up to 15 MB.");
                setError("");
                setCover({ file, url: URL.createObjectURL(file) });
              }}
            />
            {cover && (
              <button
                type="button"
                onClick={() => setCover(null)}
                className="text-sm font-semibold text-red-700 hover:underline cursor-pointer"
              >
                Remove
              </button>
            )}
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm font-medium text-red-700">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={saving}
        className="h-12 px-8 rounded-full text-base font-bold text-white shadow-md hover:opacity-90 cursor-pointer disabled:opacity-60"
        style={{ backgroundColor: "var(--theme-color)" }}
      >
        {saving ? "Saving..." : groupId ? "Save changes" : "Create group"}
      </button>
    </form>
  );
}

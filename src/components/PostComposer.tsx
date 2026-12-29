"use client";

import React, { useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { sendForm } from "@/lib/upload-client";
import type { FeedPost } from "./PostFeed";

/** Writes a post, with one picture or video, on a person's or a group's wall. */
export default function PostComposer({
  user,
  target,
  placeholder,
  blocked,
  compact = false,
  onPosted,
}: {
  user: { fullName: string; avatarUrl: string };
  target: { targetUserId: number } | { groupId: number };
  placeholder: string;
  /** Why this person can't post here, or null when they can. */
  blocked: string | null;
  /** Lower, so the posts below it are in view. */
  compact?: boolean;
  onPosted: (post: FeedPost) => void;
}) {
  const [content, setContent] = useState("");
  const [media, setMedia] = useState<{ file: File; kind: "image" | "video"; url: string } | null>(null);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const choose = (file: File | null) => {
    if (media) URL.revokeObjectURL(media.url);
    setMedia(
      file && {
        file,
        kind: file.type.startsWith("video/") ? "video" : "image",
        url: URL.createObjectURL(file),
      }
    );
  };

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (posting || (!content.trim() && !media)) return;
    setError("");
    setPosting(true);
    try {
      const form = new FormData();
      form.append("content", content.trim());
      for (const [key, value] of Object.entries(target)) form.append(key, String(value));
      if (media) form.append(media.kind, media.file);
      const res = await sendForm("/api/posts", form, { image: "post-image", video: "post-video" });
      const data = await res.json();
      if (data.success && data.post) {
        onPosted(data.post);
        setContent("");
        choose(null);
      } else {
        setError(data.error || "Could not create post.");
      }
    } catch {
      setError("Network error while posting.");
    } finally {
      setPosting(false);
    }
  };

  const theme = { backgroundColor: "var(--theme-color)" };
  return (
    <div className={`fs-card rounded-[30px] flex flex-col justify-between ${
        compact ? "p-4 sm:px-6" : "p-6 min-h-[250px]"
      }`}>
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={user.avatarUrl}
            alt=""
            className={`shrink-0 rounded-full object-cover border border-gray-200 ${
              compact ? "w-10 h-10" : "w-[50px] h-[50px]"
            }`}
          />
          <span className="font-bold text-gray-800 break-words min-w-0">{user.fullName}</span>
        </div>
        {!blocked && (
          <>
            <input
              ref={input}
              type="file"
              accept="image/*,video/*"
              aria-label="Photo or video"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) choose(file);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => input.current?.click()}
              title="Attach image or video"
              className="shrink-0 inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold text-white cursor-pointer hover:opacity-90"
              style={theme}
            >
              <ImagePlus className="w-4 h-4" />
              Upload
            </button>
          </>
        )}
      </div>

      {blocked ? (
        <div className="flex-1 flex items-center justify-center text-sm text-gray-500 text-center px-4">
          {blocked}
        </div>
      ) : (
        <form onSubmit={submit} className="flex-1 flex flex-col">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            aria-label="Write a post"
            placeholder={placeholder}
            className={`w-full flex-1 rounded-[18px] border border-gray-300 text-sm outline-none resize-none focus:border-[var(--theme-color)] ${
              compact ? "min-h-[64px] px-3.5 py-2.5" : "min-h-[90px] p-3.5"
            }`}
          />
          {media && (
            <div className="mt-2.5 flex items-center gap-3 p-2 rounded-xl bg-gray-50 border border-gray-200">
              {media.kind === "video" ? (
                <video src={media.url} className="w-16 h-12 object-cover rounded-lg bg-black" />
              ) : (
                <img src={media.url} alt="Preview" className="w-12 h-12 object-cover rounded-lg" />
              )}
              <span className="text-xs text-gray-600 flex-1">1 {media.kind} selected</span>
              <button
                type="button"
                aria-label="Remove file"
                onClick={() => choose(null)}
                className="p-1 text-gray-500 hover:text-red-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          {error && (
            <p role="alert" className="text-xs text-red-600 mt-2">
              {error}
            </p>
          )}
          <div className="mt-3 flex justify-end">
            <button
              type="submit"
              disabled={posting || (!content.trim() && !media)}
              className="px-6 py-2 rounded-full text-sm font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-50"
              style={theme}
            >
              {posting ? "Posting..." : "Post"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

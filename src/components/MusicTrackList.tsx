"use client";

import React from "react";
import { Lock, Trash2, Volume2 } from "lucide-react";
import { MusicTrack, formatDuration } from "@/lib/music";

/** The song list. Owners also get a Public checkbox for each song. */
export default function MusicTrackList({
  tracks,
  currentUrl,
  disabled = false,
  onPlay,
  onToggle,
  onRemove,
}: {
  tracks: MusicTrack[];
  currentUrl?: string;
  disabled?: boolean;
  onPlay?: (track: MusicTrack) => void;
  onToggle?: (track: MusicTrack, isPublic: boolean) => void;
  onRemove?: (track: MusicTrack) => void;
}) {
  return (
    <ul className="space-y-1">
      {tracks.map((t) => {
        const current = t.url === currentUrl;
        const label = (
          <>
            {current && (
              <Volume2 className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--theme-color)" }} />
            )}
            <span className={`flex-1 min-w-0 truncate ${current ? "font-bold" : "font-medium"}`}>
              {t.title}
            </span>
            {onToggle && !t.isPublic && (
              <Lock aria-label="Only you can hear this" className="w-3 h-3 shrink-0 text-gray-500" />
            )}
            {t.duration > 0 && (
              <span className="text-gray-500 tabular-nums">{formatDuration(t.duration)}</span>
            )}
          </>
        );
        const row = "flex-1 min-w-0 flex items-center gap-1.5 py-1.5 text-left text-xs text-gray-900";
        return (
          <li
            key={t.url}
            className={`flex items-center gap-2 px-2 rounded-lg ${
              current ? "bg-gray-100" : onPlay ? "hover:bg-gray-50" : ""
            }`}
          >
            {onToggle && (
              <input
                type="checkbox"
                aria-label={`${t.title} is public`}
                title={t.isPublic ? "Public" : "Only me"}
                checked={t.isPublic}
                disabled={disabled}
                onChange={(e) => onToggle(t, e.target.checked)}
                className="w-4 h-4 shrink-0 cursor-pointer"
                style={{ accentColor: "var(--theme-color)" }}
              />
            )}
            {onPlay ? (
              <button
                type="button"
                aria-label={`Play ${t.title}`}
                onClick={() => onPlay(t)}
                className={`${row} cursor-pointer`}
              >
                {label}
              </button>
            ) : (
              <span className={row}>{label}</span>
            )}
            {onRemove && (
              <button
                type="button"
                aria-label={`Remove ${t.title}`}
                disabled={disabled}
                onClick={() => onRemove(t)}
                className="p-1 rounded-md text-gray-400 hover:text-red-600 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

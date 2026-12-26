"use client";

import React, { useRef, useState } from "react";
import { Globe, Lock, Music, Trash2 } from "lucide-react";
import {
  MAX_TRACKS,
  MAX_TRACK_BYTES,
  MAX_TRACK_SECONDS,
  ProfileMusic,
  formatDuration,
} from "@/lib/music";
import { sendForm } from "@/lib/upload-client";

function readDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    const done = (finish: () => void) => {
      URL.revokeObjectURL(url);
      finish();
    };
    audio.preload = "metadata";
    audio.onloadedmetadata = () =>
      done(() =>
        Number.isFinite(audio.duration)
          ? resolve(audio.duration)
          : reject(new Error(`Could not read the length of "${file.name}".`))
      );
    audio.onerror = () =>
      done(() => reject(new Error(`"${file.name}" is not a song this browser can play.`)));
    audio.src = url;
  });
}

export async function saveMusicVisibility(isPublic: boolean): Promise<ProfileMusic> {
  const res = await fetch("/api/theme/music", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ isPublic }),
  });
  const data = await res.json();
  if (!data.success) throw new Error(data.error || "Could not save.");
  return data.music;
}

export default function ProfileMusicSettings({
  music,
  onChange,
}: {
  music: ProfileMusic;
  onChange: (music: ProfileMusic) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const full = music.tracks.length >= MAX_TRACKS;

  const run = async (label: string, action: () => Promise<void>) => {
    setBusy(label);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(null);
    }
  };

  const addSongs = (files: File[]) =>
    run("Uploading...", async () => {
      if (music.tracks.length + files.length > MAX_TRACKS) {
        throw new Error(`You can have up to ${MAX_TRACKS} songs.`);
      }
      for (const file of files) {
        if (file.size > MAX_TRACK_BYTES) throw new Error(`"${file.name}" is over 50 MB.`);
        const duration = await readDuration(file);
        if (duration > MAX_TRACK_SECONDS + 1) {
          throw new Error(`"${file.name}" is ${formatDuration(duration)}. The limit is 5:00.`);
        }
        const fd = new FormData();
        fd.append("profileMusic", file);
        fd.append("duration", String(duration));
        const res = await sendForm("/api/theme/music", fd, { profileMusic: "profile_music" });
        const data = await res.json();
        if (!data.success) throw new Error(data.error || "Upload failed.");
        onChange(data.music);
      }
    });

  const removeSong = (url: string) =>
    run("Removing...", async () => {
      const res = await fetch(`/api/theme/music?url=${encodeURIComponent(url)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Could not remove the song.");
      onChange(data.music);
    });

  return (
    <div className="space-y-3 pt-2 border-t border-gray-100">
      <div className="flex items-center justify-between text-xs font-semibold text-gray-500">
        <span className="uppercase tracking-wide">Profile Music</span>
        <span>
          {music.tracks.length} of {MAX_TRACKS}
        </span>
      </div>

      <div role="group" aria-label="Who can hear your music" className="flex p-1 rounded-full bg-gray-100">
        {(
          [
            [true, "Public", Globe],
            [false, "Only me", Lock],
          ] as const
        ).map(([value, label, Icon]) => (
          <button
            key={label}
            type="button"
            aria-pressed={music.isPublic === value}
            disabled={busy !== null}
            onClick={() =>
              music.isPublic !== value &&
              run("Saving...", async () => onChange(await saveMusicVisibility(value)))
            }
            className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
              music.isPublic === value ? "bg-white text-gray-900 shadow-sm" : "text-gray-500"
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {music.tracks.length > 0 && (
        <ul className="space-y-1.5">
          {music.tracks.map((t) => (
            <li
              key={t.url}
              className="flex items-center gap-2 pl-3 pr-1.5 py-1.5 rounded-lg bg-gray-50 border border-gray-200 text-xs"
            >
              <span className="flex-1 min-w-0 truncate font-medium text-gray-800">{t.title}</span>
              {t.duration > 0 && (
                <span className="text-gray-500 tabular-nums">{formatDuration(t.duration)}</span>
              )}
              <button
                type="button"
                aria-label={`Remove ${t.title}`}
                disabled={busy !== null}
                onClick={() => removeSong(t.url)}
                className="p-1.5 rounded-md text-gray-400 hover:text-red-600 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <input
        ref={inputRef}
        type="file"
        multiple
        accept="audio/*,.mp3,.wav,.ogg,.aac,.flac,.m4a"
        className="hidden"
        data-testid="music-input"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length > 0) addSongs(files);
        }}
      />
      <button
        type="button"
        disabled={busy !== null || full}
        onClick={() => inputRef.current?.click()}
        className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed"
        style={{ backgroundColor: "var(--theme-color)" }}
      >
        <Music className="w-3.5 h-3.5" />
        {busy ?? (full ? "Song list is full" : "Add songs")}
      </button>
      <p className="text-xs text-gray-500">
        Up to {MAX_TRACKS} songs, 50 MB and 5 minutes each. Music saves right away.
      </p>
      {error && (
        <p role="alert" className="text-xs font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

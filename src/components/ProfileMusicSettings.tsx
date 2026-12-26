"use client";

import React, { useEffect, useRef, useState } from "react";
import { Music } from "lucide-react";
import {
  MAX_TRACKS,
  MAX_TRACK_BYTES,
  MAX_TRACK_SECONDS,
  ProfileMusic,
  formatDuration,
} from "@/lib/music";
import { sendForm } from "@/lib/upload-client";
import MusicTrackList from "./MusicTrackList";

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

/** Changes one song, or every song when no url is given. Shows it at once. */
export async function changeMusicVisibility(
  music: ProfileMusic,
  onChange: (music: ProfileMusic) => void,
  isPublic: boolean,
  url?: string
) {
  onChange({
    tracks: music.tracks.map((t) => (!url || t.url === url ? { ...t, isPublic } : t)),
  });
  try {
    const res = await fetch("/api/theme/music", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPublic, url }),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || "Could not save.");
    onChange(data.music);
  } catch (err) {
    onChange(music);
    throw err;
  }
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
  const [saved, setSaved] = useState("");
  const messageRef = useRef<HTMLParagraphElement>(null);

  // The panel scrolls, so a message below the fold could be missed.
  useEffect(() => {
    if (error || saved) messageRef.current?.scrollIntoView({ block: "nearest" });
  }, [error, saved]);

  const full = music.tracks.length >= MAX_TRACKS;
  const allPublic = music.tracks.every((t) => t.isPublic);

  const run = async (label: string, done: string, action: () => Promise<void>) => {
    setBusy(label);
    setError("");
    setSaved("");
    try {
      await action();
      setSaved(done);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(null);
    }
  };

  const addSongs = (files: File[]) =>
    run("Uploading...", "Saved. Your music is ready.", async () => {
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
    run("Removing...", "Song removed.", async () => {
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

      {music.tracks.length > 0 && (
        <div role="group" aria-label="Who can hear your music" className="space-y-2">
          <p className="text-xs text-gray-600">
            Checked songs are public. Only you hear the others.
          </p>
          <MusicTrackList
            tracks={music.tracks}
            disabled={busy !== null}
            onToggle={(t, isPublic) =>
              run("Saving...", "Saved.", () =>
                changeMusicVisibility(music, onChange, isPublic, t.url)
              )
            }
            onRemove={(t) => removeSong(t.url)}
          />
          {music.tracks.length > 1 && (
            <button
              type="button"
              disabled={busy !== null}
              onClick={() =>
                run("Saving...", "Saved.", () => changeMusicVisibility(music, onChange, !allPublic))
              }
              className="px-2 text-xs font-semibold hover:underline cursor-pointer"
              style={{ color: "var(--theme-color)" }}
            >
              {allPublic ? "Make all private" : "Make all public"}
            </button>
          )}
        </div>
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
        Up to {MAX_TRACKS} songs, 50 MB and 5 minutes each. Music saves
        by itself.
      </p>
      {(error || saved) && (
        <p
          ref={messageRef}
          role={error ? "alert" : "status"}
          className={`text-sm font-semibold ${error ? "text-red-600" : "text-green-700"}`}
        >
          {error || saved}
        </p>
      )}
    </div>
  );
}

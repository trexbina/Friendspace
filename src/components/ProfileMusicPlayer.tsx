"use client";

import React, { useEffect, useReducer, useState } from "react";
import {
  ChevronDown,
  Music,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import { MusicTrack, ProfileMusic, formatDuration } from "@/lib/music";
import MusicTrackList from "./MusicTrackList";
import { changeMusicVisibility } from "./ProfileMusicSettings";

// One audio element for the whole app, so a song survives page changes.
let audio: HTMLAudioElement | null = null;
let currentUrl = "";
let leaveTimer: ReturnType<typeof setTimeout> | undefined;

const PREFS_KEY = "fs-music";

/** This listener's own volume, and whether they stopped music themselves. */
function readPrefs(): { volume: number; muted: boolean; stopped: boolean; open?: boolean } {
  const defaults = { volume: 35, muted: false, stopped: false };
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}") };
  } catch {
    return defaults;
  }
}

function writePrefs(patch: Partial<ReturnType<typeof readPrefs>>) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ ...readPrefs(), ...patch }));
  } catch {
    // Storage can be blocked. The player still works without it.
  }
}

/** Keeps profile music from playing over a video. Does not count as the listener stopping it. */
export function pauseProfileMusic() {
  audio?.pause();
}

function getAudio(): HTMLAudioElement {
  if (!audio) {
    const prefs = readPrefs();
    audio = new Audio();
    audio.preload = "metadata";
    audio.volume = Math.min(100, Math.max(0, Number(prefs.volume) || 0)) / 100;
    audio.muted = prefs.muted;
  }
  return audio;
}

function load(track: MusicTrack, play: boolean) {
  const el = getAudio();
  if (currentUrl !== track.url) {
    currentUrl = track.url;
    el.src = track.url;
  }
  // Browsers may block sound until the visitor clicks. Then Play stays visible.
  if (play) el.play().catch(() => {});
}

/** Tells the chat, which sits above the player, how much room the player takes. */
function reserveSpace(el: HTMLElement | null) {
  if (!el) return;
  const root = document.documentElement.style;
  const observer = new ResizeObserver(() =>
    root.setProperty("--music-space", `${el.offsetHeight + 12}px`)
  );
  observer.observe(el);
  return () => {
    observer.disconnect();
    root.removeProperty("--music-space");
  };
}

const EVENTS = [
  "play",
  "pause",
  "timeupdate",
  "durationchange",
  "volumechange",
  "seeked",
  "error",
  "emptied",
] as const;

export default function ProfileMusicPlayer({
  music,
  hidden,
  onMusicChange,
}: {
  /** null while loading */
  music: ProfileMusic | null;
  hidden: boolean;
  /** Set only for the owner, who can change who hears each song. */
  onMusicChange?: (music: ProfileMusic) => void;
}) {
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  // Starts small unless there is room beside the page, where the full player would cover the page.
  const [open, setOpenState] = useState(
    () => typeof window !== "undefined" && (readPrefs().open ?? window.innerWidth >= 1800)
  );
  const setOpen = (value: boolean) => {
    writePrefs({ open: value });
    setOpenState(value);
  };
  const [volumeText, setVolumeText] = useState<string | null>(null);
  const [savingVisibility, setSavingVisibility] = useState(false);
  const tracks = music?.tracks;

  useEffect(() => {
    clearTimeout(leaveTimer);
    return () => {
      // The next page cancels this. Pages without a player go quiet.
      leaveTimer = setTimeout(() => audio?.pause(), 1500);
    };
  }, []);

  useEffect(() => {
    if (!tracks) return;
    const el = getAudio();
    if (hidden || tracks.length === 0) {
      el.pause();
      return;
    }

    const onEnded = () => {
      const i = tracks.findIndex((t) => t.url === currentUrl);
      const next = tracks[(i + 1) % tracks.length];
      el.currentTime = 0;
      load(next, true);
    };
    el.addEventListener("ended", onEnded);
    EVENTS.forEach((name) => el.addEventListener(name, refresh));

    const current = tracks.find((t) => t.url === currentUrl) ?? tracks[0];
    load(current, !readPrefs().stopped);
    refresh();

    return () => {
      el.removeEventListener("ended", onEnded);
      EVENTS.forEach((name) => el.removeEventListener(name, refresh));
    };
  }, [tracks, hidden]);

  if (!music || !tracks || tracks.length === 0 || hidden) return null;

  const el = getAudio();
  const index = Math.max(0, tracks.findIndex((t) => t.url === currentUrl));
  const track = tracks[index];
  const playing = !el.paused;
  const duration = Number.isFinite(el.duration) ? el.duration : track.duration;
  const volume = Math.round(el.volume * 100);
  const silent = el.muted || volume === 0;

  const play = (target: MusicTrack) => {
    writePrefs({ stopped: false });
    load(target, true);
  };
  const pause = () => {
    writePrefs({ stopped: true });
    el.pause();
  };
  const stop = () => {
    pause();
    el.currentTime = 0;
  };
  const skip = (step: number) => {
    el.currentTime = 0;
    play(tracks[(index + step + tracks.length) % tracks.length]);
  };
  const setVolume = (value: number) => {
    const next = Math.min(100, Math.max(0, Math.round(value)));
    el.volume = next / 100;
    el.muted = false;
    writePrefs({ volume: next, muted: false });
  };
  const toggleMute = () => {
    if (volume === 0) return setVolume(35);
    el.muted = !el.muted;
    writePrefs({ muted: el.muted });
  };
  const commitVolume = () => {
    if (volumeText !== null && volumeText.trim() !== "" && Number.isFinite(Number(volumeText))) {
      setVolume(Number(volumeText));
    }
    setVolumeText(null);
  };
  const setVisibility = async (target: MusicTrack, isPublic: boolean) => {
    if (!onMusicChange) return;
    setSavingVisibility(true);
    try {
      await changeMusicVisibility(music, onMusicChange, isPublic, target.url);
    } catch {
      alert("Could not change who can hear this song.");
    } finally {
      setSavingVisibility(false);
    }
  };

  const iconButton =
    "w-9 h-9 rounded-full flex items-center justify-center text-gray-600 hover:bg-gray-100 cursor-pointer disabled:opacity-40 disabled:cursor-default";
  const playButton = (
    <button
      type="button"
      onClick={() => (playing ? pause() : play(track))}
      className="w-10 h-10 shrink-0 rounded-full flex items-center justify-center text-white hover:opacity-90 cursor-pointer"
      style={{ backgroundColor: "var(--theme-color)" }}
      aria-label={playing ? "Pause music" : "Play music"}
    >
      {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
    </button>
  );

  if (!open) {
    return (
      <div
        ref={reserveSpace}
        className="fixed bottom-4 right-4 z-[45] flex items-center gap-1 p-1.5 rounded-full bg-white border border-gray-200 shadow-lg"
      >
        {playButton}
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open music player"
          className={iconButton}
        >
          <Music className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <section
      ref={reserveSpace}
      aria-label="Profile music"
      className="fixed bottom-4 right-4 z-[45] w-[300px] max-w-[calc(100vw-5.5rem)] p-4 rounded-2xl bg-white border border-gray-200 shadow-xl"
    >
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          <div className="text-sm font-bold text-gray-900 truncate" title={track.title}>
            {track.title}
          </div>
          <div className="text-xs text-gray-500">
            {el.error ? "This song could not be played" : `Song ${index + 1} of ${tracks.length}`}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Make player small"
          className="p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
        >
          <ChevronDown className="w-4 h-4" />
        </button>
      </div>

      <div className="mt-3 flex items-center gap-2 text-[11px] text-gray-500 tabular-nums">
        <span>{formatDuration(el.currentTime)}</span>
        <input
          type="range"
          aria-label="Song position"
          min={0}
          max={duration || 1}
          step={1}
          value={Math.min(el.currentTime, duration || 1)}
          onChange={(e) => {
            el.currentTime = Number(e.target.value);
          }}
          className="flex-1 min-w-0 h-1 cursor-pointer"
          style={{ accentColor: "var(--theme-color)" }}
        />
        <span>{formatDuration(duration)}</span>
      </div>

      <div className="mt-2 flex items-center justify-center gap-1.5">
        <button
          type="button"
          onClick={() => skip(-1)}
          disabled={tracks.length < 2}
          aria-label="Previous song"
          className={iconButton}
        >
          <SkipBack className="w-4 h-4" />
        </button>
        {playButton}
        <button type="button" onClick={stop} aria-label="Stop music" className={iconButton}>
          <Square className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => skip(1)}
          disabled={tracks.length < 2}
          aria-label="Next song"
          className={iconButton}
        >
          <SkipForward className="w-4 h-4" />
        </button>
      </div>

      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          onClick={toggleMute}
          aria-label={silent ? "Unmute" : "Mute"}
          className="p-1 text-gray-600 hover:text-gray-900 cursor-pointer"
        >
          {silent ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
        <input
          type="range"
          aria-label="Volume"
          min={0}
          max={100}
          value={el.muted ? 0 : volume}
          onChange={(e) => setVolume(Number(e.target.value))}
          className="flex-1 min-w-0 h-1 cursor-pointer"
          style={{ accentColor: "var(--theme-color)" }}
        />
        <label className="flex items-center gap-0.5 text-xs text-gray-600">
          <input
            type="text"
            inputMode="numeric"
            aria-label="Volume percent"
            value={volumeText ?? String(el.muted ? 0 : volume)}
            onChange={(e) => setVolumeText(e.target.value.replace(/\D/g, "").slice(0, 3))}
            onBlur={commitVolume}
            onKeyDown={(e) => e.key === "Enter" && commitVolume()}
            className="w-10 px-1 py-0.5 rounded-md border border-gray-200 text-center tabular-nums outline-none focus:border-[var(--theme-color)]"
          />
          %
        </label>
      </div>

      {(tracks.length > 1 || onMusicChange) && (
        <div className="mt-3 pt-3 border-t border-gray-100">
          {onMusicChange && (
            <p className="mb-1.5 px-2 text-xs text-gray-500">Checked songs are public</p>
          )}
          <div className="max-h-[150px] overflow-y-auto">
            <MusicTrackList
              tracks={tracks}
              currentUrl={track.url}
              disabled={savingVisibility}
              onPlay={(t) => {
                if (t.url !== currentUrl) el.currentTime = 0;
                play(t);
              }}
              onToggle={onMusicChange ? setVisibility : undefined}
            />
          </div>
        </div>
      )}
    </section>
  );
}

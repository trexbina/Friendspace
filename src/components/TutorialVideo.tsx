"use client";

import React, { useRef, useState } from "react";
import { Volume2 } from "lucide-react";
import { pauseProfileMusic } from "@/components/ProfileMusicPlayer";
import { TUTORIAL_CHAPTERS, TUTORIAL_VIDEO } from "@/lib/tutorial-video";

interface TutorialVideoProps {
  /** Seconds to skip, for someone who already watched a part. */
  startAt?: number;
  onTime?: (seconds: number) => void;
  onEnded?: () => void;
}

/** The tutorial video, with buttons that jump to each part. */
export default function TutorialVideo({ startAt = 0, onTime, onEnded }: TutorialVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [time, setTime] = useState(startAt);
  const [muted, setMuted] = useState(false);
  const [failed, setFailed] = useState(false);
  const current = TUTORIAL_CHAPTERS.findLastIndex((c) => c.at <= time + 0.05);

  /** Browsers may block sound on a page nobody has clicked yet. Then it plays muted. */
  const start = (video: HTMLVideoElement) => {
    if (video.currentTime > 0) return;
    if (startAt > 0) video.currentTime = startAt;
    video.play().catch((err: DOMException) => {
      if (err.name !== "NotAllowedError") return;
      video.muted = true;
      video.play().catch(() => {});
    });
  };

  const jump = (at: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = at;
    setTime(at);
    video.play().catch(() => {});
  };

  return (
    <div className="space-y-3">
      <div className="relative">
        <video
          ref={videoRef}
          aria-label="Tutorial video"
          className="w-full aspect-video rounded-xl bg-gray-100"
          poster={TUTORIAL_VIDEO.poster}
          controls
          playsInline
          onLoadedMetadata={(e) => start(e.currentTarget)}
          onPlay={pauseProfileMusic}
          onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
          onEnded={onEnded}
            onTimeUpdate={(e) => {
              setTime(e.currentTarget.currentTime);
              onTime?.(e.currentTarget.currentTime);
            }}
        >
          <source src={TUTORIAL_VIDEO.mp4} type="video/mp4" onError={() => setFailed(true)} />
        </video>
        {muted && (
          <button
            type="button"
            onClick={() => {
              if (videoRef.current) videoRef.current.muted = false;
            }}
            className="absolute top-3 left-3 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gray-900 text-white text-sm font-semibold shadow-lg cursor-pointer hover:bg-gray-700"
          >
            <Volume2 className="w-4 h-4" /> Turn on sound
          </button>
        )}
      </div>
      {failed && (
        <p role="alert" className="text-sm font-medium text-red-600">
          The video could not load. Please try again later.
        </p>
      )}

      <div role="group" aria-label="Parts of the video" className="flex flex-wrap gap-2">
        {TUTORIAL_CHAPTERS.map((chapter, i) => (
          <button
            key={chapter.label}
            type="button"
            aria-current={i === current ? "true" : undefined}
            onClick={() => jump(chapter.at)}
            className="px-3 py-1.5 rounded-full border border-gray-300 text-sm font-medium text-gray-700 cursor-pointer hover:bg-gray-100 aria-[current]:text-white aria-[current]:border-transparent aria-[current]:bg-[var(--theme-color)]"
          >
            {chapter.label}
          </button>
        ))}
      </div>
      {/* The free ElevenLabs plan asks for this credit. */}
      <p className="text-xs text-gray-500">
        Voice by{" "}
        <a
          href="https://elevenlabs.io"
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:text-gray-700"
        >
          elevenlabs.io
        </a>
      </p>
    </div>
  );
}

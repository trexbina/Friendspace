"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { Volume2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { pauseProfileMusic } from "@/components/ProfileMusicPlayer";
import { TUTORIAL_CHAPTERS, TUTORIAL_VIDEO } from "@/lib/tutorial-video";

interface TutorialVideoDialogProps {
  open: boolean;
  onClose: () => void;
  /** True right after sign-up. */
  welcome: boolean;
}

export default function TutorialVideoDialog({ open, onClose, welcome }: TutorialVideoDialogProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [time, setTime] = useState(0);
  const [muted, setMuted] = useState(false);
  const [failed, setFailed] = useState(false);
  const current = TUTORIAL_CHAPTERS.findLastIndex((c) => c.at <= time + 0.05);

  /** Browsers may block sound on a page nobody has clicked yet. Then it plays muted. */
  const start = (video: HTMLVideoElement) => {
    if (video.currentTime > 0) return;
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
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-[900px] max-h-[calc(100dvh-1.5rem)] overflow-y-auto gap-3 p-4 sm:p-5">
        <div className="pr-10">
          <DialogTitle className="text-xl font-bold leading-tight">
            {welcome ? "Welcome to Thinkspace!" : "How to use Thinkspace"}
          </DialogTitle>
          <DialogDescription className="mt-1">
            {welcome
              ? "Watch this short video to see how everything works. You can open it again with the ? icon at the top."
              : "A short video. Press a part below to jump to it."}
          </DialogDescription>
        </div>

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
            onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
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
            The video could not load. Try the demo below instead.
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

        <div className="flex items-center justify-between gap-3">
          <Link
            href="/tutorial"
            onClick={onClose}
            className="text-sm font-semibold hover:underline"
            style={{ color: "var(--theme-color)" }}
          >
            Try it in a demo
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-full text-sm font-semibold text-white cursor-pointer hover:opacity-90"
            style={{ backgroundColor: "var(--theme-color)" }}
          >
            {welcome ? "Go to my profile" : "Close"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

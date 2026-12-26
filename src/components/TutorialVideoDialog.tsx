"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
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
  const [failed, setFailed] = useState(false);
  const current = TUTORIAL_CHAPTERS.findLastIndex((c) => c.at <= time + 0.05);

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

        <video
          ref={videoRef}
          aria-label="Tutorial video"
          className="w-full aspect-video rounded-xl bg-gray-100"
          poster={TUTORIAL_VIDEO.poster}
          controls
          autoPlay
          muted
          playsInline
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        >
          <source src={TUTORIAL_VIDEO.mp4} type="video/mp4" />
          <source src={TUTORIAL_VIDEO.webm} type="video/webm" onError={() => setFailed(true)} />
        </video>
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

"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import TutorialVideo from "@/components/TutorialVideo";

interface TutorialVideoDialogProps {
  open: boolean;
  onClose: () => void;
  /** True right after sign-up. */
  welcome: boolean;
}

export default function TutorialVideoDialog({ open, onClose, welcome }: TutorialVideoDialogProps) {
  const [time, setTime] = useState(0);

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

        <TutorialVideo onTime={setTime} />

        <div className="flex items-center justify-between gap-3">
          <Link
            // The demo starts with this video too, so it goes on from here.
            href={`/tutorial?t=${Math.floor(time)}`}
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

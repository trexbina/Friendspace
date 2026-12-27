import React from "react";
import { shareFontClass, shareSurface } from "@/lib/sharespace";
import type { ThreadDesign } from "@/lib/threads";
import { ShareBanner } from "./ShareEmblem";

/** The designed page of a thread, used for writing and for reading. */
export default function ThreadPaper({
  design,
  coverImage,
  className = "",
  children,
}: {
  design: ThreadDesign;
  coverImage: string | null;
  className?: string;
  children: React.ReactNode;
}) {
  const surface = shareSurface(design);
  const photo = design.cover === "photo" ? coverImage : null;
  return (
    <div
      className={`overflow-clip border shadow-sm ${
        design.corners === "square" ? "rounded-md" : "rounded-3xl"
      } ${
        surface.dark ? "text-slate-100 border-slate-700" : "text-gray-900 border-gray-200"
      } ${shareFontClass(design.fontStyle)} ${className}`}
      style={{ ...surface.style, "--rich-accent": design.accentColor } as React.CSSProperties}
    >
      {(photo || design.cover === "color") && (
        <div className="h-36 sm:h-56">
          <ShareBanner image={photo} design={design} />
        </div>
      )}
      <div className="px-5 sm:px-10 py-6 sm:py-8">{children}</div>
    </div>
  );
}

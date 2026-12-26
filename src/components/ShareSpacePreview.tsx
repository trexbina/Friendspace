"use client";

import React from "react";
import {
  ShareSpaceDesign,
  isDarkColor,
  shareFontClass,
  shareSurface,
} from "@/lib/sharespace";
import { plainShareText } from "@/lib/share-text";
import { ShareBanner, ShareEmblem } from "./ShareEmblem";

const BANNER_HEIGHT = { short: "h-20", medium: "h-28", tall: "h-40" } as const;

/** Small live copy of the published page, shown next to the editor. */
export default function ShareSpacePreview({
  design,
  title,
  tagline,
  description,
  sectionTitles,
  category,
  emblemImage,
  bannerImage,
}: {
  design: ShareSpaceDesign;
  title: string;
  tagline: string;
  description: string;
  sectionTitles: string[];
  category: string;
  emblemImage: string | null;
  bannerImage: string | null;
}) {
  const surface = shareSurface(design);
  const centered = design.headerAlign === "center";
  const square = design.corners === "square";
  const narrow = design.layoutStyle !== "showcase";
  const muted = surface.dark ? "text-slate-300" : "text-gray-600";

  return (
    <div
      className={`overflow-hidden border shadow-lg ${square ? "rounded-md" : "rounded-3xl"} ${
        surface.dark ? "text-slate-100 border-slate-700" : "text-gray-900 border-gray-200"
      } ${shareFontClass(design.fontStyle)}`}
      style={surface.style}
      data-testid="share-preview"
    >
      <div className={`relative ${BANNER_HEIGHT[design.bannerHeight]}`}>
        <ShareBanner image={bannerImage} design={design} />
        <span className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-white/95 text-gray-900 text-[11px] font-bold">
          {category}
        </span>
      </div>

      <div className={`pb-5 ${narrow ? "px-8" : "px-5"}`}>
        <div className={`relative z-10 -mt-7 flex ${centered ? "justify-center" : ""}`}>
          <ShareEmblem
            emblemImage={emblemImage}
            emblemIcon={design.emblemIcon}
            accentColor={design.accentColor}
            title="Icon"
            size="md"
          />
        </div>
        <div className={`mt-3 ${centered ? "text-center" : ""}`}>
          <div className="text-lg font-extrabold leading-tight break-words">
            {title || "Your title"}
          </div>
          <div
            className="mt-1 text-xs font-semibold break-words"
            style={{ color: design.accentColor }}
          >
            {tagline || "Your short tagline"}
          </div>
        </div>

        <div className={`mt-4 flex flex-wrap gap-1.5 ${centered ? "justify-center" : ""}`}>
          {["Overview", ...sectionTitles].slice(0, 5).map((name, i) => (
            <span
              key={`${name}-${i}`}
              className={`px-2.5 py-1 text-[11px] font-bold ${square ? "rounded" : "rounded-full"} ${
                i === 0 ? "" : surface.dark ? "bg-slate-800" : "bg-black/5"
              }`}
              style={
                i === 0
                  ? {
                      backgroundColor: design.accentColor,
                      color: isDarkColor(design.accentColor) ? "#fff" : "#111827",
                    }
                  : undefined
              }
            >
              {name || "Untitled"}
            </span>
          ))}
        </div>

        <p className={`mt-3 text-xs leading-5 whitespace-pre-wrap line-clamp-[9] ${muted}`}>
          {plainShareText(description) || "Your description appears here."}
        </p>
      </div>
    </div>
  );
}

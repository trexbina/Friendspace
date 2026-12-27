"use client";

import React from "react";
import { ChevronDown } from "lucide-react";
import {
  ShareInfobox,
  ShareSpaceDesign,
  isDarkColor,
  shareFontClass,
  shareSectionMenu,
  shareSurface,
} from "@/lib/sharespace";
import { plainShareText } from "@/lib/share-text";
import { ShareBanner, ShareEmblem } from "./ShareEmblem";

const TOP_SPACE = { short: "h-5", medium: "h-12", tall: "h-24" } as const;
const SIDE_SPACE = { showcase: "px-2.5", editorial: "px-6", compact: "px-10" } as const;

/** Small live copy of the published page, shown next to the editor. */
export default function ShareSpacePreview({
  design,
  title,
  tagline,
  description,
  sections,
  infobox,
  category,
  emblemImage,
  bannerImage,
}: {
  design: ShareSpaceDesign;
  title: string;
  tagline: string;
  description: string;
  sections: ReadonlyArray<{ id: string; title: string; parentId?: string }>;
  infobox: ShareInfobox;
  category: string;
  emblemImage: string | null;
  bannerImage: string | null;
}) {
  const surface = shareSurface(design);
  const centered = design.headerAlign === "center";
  const square = design.corners === "square";
  const accent = {
    backgroundColor: design.accentColor,
    color: isDarkColor(design.accentColor) ? "#fff" : "#111827",
  };
  const picture = infobox.image ?? emblemImage;
  const facts = infobox.rows.filter((r) => r.label.trim() && r.value.trim());

  return (
    <div
      className="relative isolate overflow-hidden rounded-xl border border-gray-200 bg-[#f5f7fb] shadow-lg"
      data-testid="share-preview"
    >
      <div
        className={`absolute inset-x-0 top-0 -z-10 ${design.backdrop === "plain" ? "h-32" : "h-full"}`}
      >
        <ShareBanner image={bannerImage} design={design} />
      </div>
      <div className={`pb-4 ${SIDE_SPACE[design.layoutStyle]}`}>
        <div className={TOP_SPACE[design.bannerHeight]} />
        <div
          className={`overflow-hidden shadow-lg ${square ? "" : "rounded-lg"} ${
            surface.dark ? "text-slate-100" : "text-gray-900"
          } ${shareFontClass(design.fontStyle)}`}
          style={surface.style}
        >
          <div
            className={`flex items-center gap-3 p-3 bg-gray-900 text-white ${
              centered ? "flex-col text-center" : ""
            }`}
          >
            <ShareEmblem
              emblemImage={emblemImage}
              emblemIcon={design.emblemIcon}
              accentColor={design.accentColor}
              title="Icon"
              size="md"
            />
            <div className="min-w-0">
              <div className="text-base font-extrabold leading-tight break-words">
                {title || "Your title"}
              </div>
              <div className="mt-0.5 text-xs text-gray-200 break-words">
                {tagline || "Your short tagline"}
              </div>
              <div className="mt-1 text-[11px] font-semibold text-gray-300">{category}</div>
            </div>
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 px-3 py-2 text-[11px] font-bold" style={accent}>
            <span className="underline underline-offset-4">Overview</span>
            {shareSectionMenu(sections).map(({ section, children }) => (
              <span key={section.id} className="inline-flex items-center gap-0.5">
                {section.title || "Untitled"}
                {children.length > 0 && <ChevronDown className="w-3 h-3" />}
              </span>
            ))}
          </div>
          <div className="flow-root px-3 py-3">
            {design.infobox === "show" && (picture || facts.length > 0) && (
              <div
                className={`float-right w-[42%] ml-3 mb-2 border text-[10px] overflow-hidden ${
                  square ? "" : "rounded"
                } ${surface.dark ? "border-slate-700 bg-slate-800" : "border-gray-200 bg-white"}`}
              >
                <div className="px-1.5 py-1 text-center font-bold break-words" style={accent}>
                  {title || "Your title"}
                </div>
                {picture && <img src={picture} alt="" className="w-full max-h-28 object-contain" />}
                {facts.slice(0, 5).map((r, i) => (
                  <div key={i} className="px-1.5 py-1 break-words">
                    <b>{r.label}</b> {plainShareText(r.value)}
                  </div>
                ))}
              </div>
            )}
            <p
              className={`text-xs leading-5 whitespace-pre-wrap break-words max-h-48 overflow-hidden ${
                surface.dark ? "text-slate-300" : "text-gray-700"
              }`}
            >
              {plainShareText(description) || "Your description appears here."}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

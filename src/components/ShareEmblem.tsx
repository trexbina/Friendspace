"use client";

import React from "react";
import {
  BookOpen,
  Camera,
  Code2,
  Compass,
  FileSpreadsheet,
  FileText,
  Film,
  Gamepad2,
  Heart,
  Image as ImageIcon,
  Layers,
  Leaf,
  Lightbulb,
  type LucideIcon,
  Music,
  Paperclip,
  Rocket,
  Sparkles,
  Star,
} from "lucide-react";
import {
  ShareEmblemIcon,
  ShareSpaceDesign,
  getBannerGradientCss,
} from "@/lib/sharespace";

export const EMBLEM_ICONS: Record<ShareEmblemIcon, LucideIcon> = {
  sparkles: Sparkles,
  rocket: Rocket,
  compass: Compass,
  layers: Layers,
  code: Code2,
  file: FileText,
  lightbulb: Lightbulb,
  heart: Heart,
  star: Star,
  music: Music,
  camera: Camera,
  gamepad: Gamepad2,
  book: BookOpen,
  leaf: Leaf,
};

/** The banner photo, or the design's gradient when there is no photo. */
export function ShareBanner({
  image,
  design,
}: {
  image: string | null;
  design: ShareSpaceDesign;
}) {
  if (!image) {
    return (
      <div
        className="w-full h-full"
        style={{ background: getBannerGradientCss(design.bannerPreset) }}
      />
    );
  }
  return (
    <img
      src={image}
      alt=""
      className="w-full h-full object-cover"
      style={{ objectPosition: `50% ${design.bannerPosition}%` }}
    />
  );
}

export function ShareEmblem({
  emblemImage,
  emblemIcon,
  accentColor,
  title,
  size = "md",
}: {
  emblemImage: string | null;
  emblemIcon: ShareEmblemIcon;
  accentColor: string;
  title: string;
  size?: "sm" | "md" | "lg";
}) {
  const boxClass =
    size === "lg"
      ? "w-24 h-24 rounded-[24px] border-4 border-white shadow-xl"
      : size === "md"
      ? "w-14 h-14 rounded-2xl border-2 border-white shadow-md"
      : "w-10 h-10 rounded-xl border border-white shadow";

  const iconSize = size === "lg" ? "w-10 h-10" : size === "md" ? "w-6 h-6" : "w-5 h-5";

  if (emblemImage) {
    return (
      <img
        src={emblemImage}
        alt={title}
        className={`${boxClass} object-cover bg-white shrink-0`}
      />
    );
  }

  const Icon = EMBLEM_ICONS[emblemIcon] ?? Sparkles;

  return (
    <div
      className={`${boxClass} flex items-center justify-center text-white shrink-0`}
      style={{
        background: `linear-gradient(135deg, ${accentColor}, #1e293b)`,
      }}
    >
      <Icon className={iconSize} />
    </div>
  );
}

export function AttachmentKindIcon({ kind }: { kind: string }) {
  switch (kind) {
    case "image":
      return <ImageIcon className="w-4 h-4 text-blue-600" />;
    case "video":
      return <Film className="w-4 h-4 text-purple-600" />;
    case "pdf":
      return <FileText className="w-4 h-4 text-red-600" />;
    case "sheet":
      return <FileSpreadsheet className="w-4 h-4 text-emerald-600" />;
    default:
      return <Paperclip className="w-4 h-4 text-gray-600" />;
  }
}

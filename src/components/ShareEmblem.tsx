"use client";

import React from "react";
import {
  Code2,
  Compass,
  FileSpreadsheet,
  FileText,
  Film,
  Image as ImageIcon,
  Layers,
  Paperclip,
  Rocket,
  Sparkles,
} from "lucide-react";
import { ShareEmblemIcon } from "@/lib/sharespace";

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

  const renderIcon = () => {
    switch (emblemIcon) {
      case "rocket":
        return <Rocket className={iconSize} />;
      case "compass":
        return <Compass className={iconSize} />;
      case "layers":
        return <Layers className={iconSize} />;
      case "code":
        return <Code2 className={iconSize} />;
      case "file":
        return <FileText className={iconSize} />;
      default:
        return <Sparkles className={iconSize} />;
    }
  };

  return (
    <div
      className={`${boxClass} flex items-center justify-center text-white shrink-0`}
      style={{
        background: `linear-gradient(135deg, ${accentColor}, #1e293b)`,
      }}
    >
      {renderIcon()}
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

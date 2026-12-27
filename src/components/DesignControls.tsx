"use client";

import React from "react";
import { ImagePlus } from "lucide-react";
import {
  SHARE_BANNER_PRESETS,
  SHARE_THEMES,
  ShareSpaceDesign,
  shareFontClass,
} from "@/lib/sharespace";

/** Design settings used by both the Share Space editor and the thread editor. */

export const LABEL = "block text-sm font-semibold text-gray-800 mb-1.5";

export const ACCENT_COLORS = [
  "#2b7ddb",
  "#0f766e",
  "#15803d",
  "#b45309",
  "#dc2626",
  "#db2777",
  "#8b5cf6",
  "#334155",
];

export const BACKGROUND_COLORS = [
  "#f8fafc",
  "#fffbf2",
  "#f6fbf4",
  "#fff5fa",
  "#f5f3ff",
  "#1e1b4b",
];

export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: React.ReactNode; className?: string }>;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label}>
      <div className={LABEL}>{label}</div>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-sm font-medium cursor-pointer transition ${
              o.className ?? ""
            } ${
              value === o.value
                ? "border-gray-900 bg-gray-900 text-white"
                : "border-gray-200 bg-white text-gray-700 hover:border-gray-400"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ColorField({
  label,
  value,
  swatches,
  onChange,
}: {
  label: string;
  value: string;
  swatches: string[];
  onChange: (value: string) => void;
}) {
  return (
    <div role="group" aria-label={label}>
      <div className={LABEL}>{label}</div>
      <div className="flex flex-wrap items-center gap-2">
        {swatches.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={c}
            aria-pressed={value.toLowerCase() === c}
            onClick={() => onChange(c)}
            className={`w-8 h-8 rounded-full border border-black/10 cursor-pointer ${
              value.toLowerCase() === c ? "ring-2 ring-offset-2 ring-gray-900" : ""
            }`}
            style={{ backgroundColor: c }}
          />
        ))}
        <label className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full border border-gray-200 text-xs font-semibold text-gray-700 cursor-pointer hover:border-gray-400">
          <input
            type="color"
            aria-label={`Custom ${label.toLowerCase()}`}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-6 h-6 rounded-full border-0 bg-transparent p-0 cursor-pointer"
          />
          Custom
        </label>
      </div>
    </div>
  );
}

export function ImageButton({
  label,
  hasImage,
  onPick,
  onRemove,
}: {
  label: string;
  hasImage: boolean;
  onPick: (file: File) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex items-center gap-3">
      <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-sm font-medium text-gray-700 hover:border-gray-400 cursor-pointer">
        <ImagePlus className="w-4 h-4" />
        {label}
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onPick(file);
            e.target.value = "";
          }}
        />
      </label>
      {hasImage && (
        <button
          type="button"
          onClick={onRemove}
          className="text-sm font-medium text-red-600 hover:underline cursor-pointer"
        >
          Remove photo
        </button>
      )}
    </div>
  );
}

export function ThemePicker({
  design,
  onChange,
}: {
  design: ShareSpaceDesign;
  onChange: (design: Partial<ShareSpaceDesign>) => void;
}) {
  return (
    <div>
      <div className={LABEL}>Theme</div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(84px,1fr))] gap-2.5">
        {SHARE_THEMES.map((t) => {
          const active = Object.entries(t.design).every(
            ([k, v]) => design[k as keyof ShareSpaceDesign] === v
          );
          const css = SHARE_BANNER_PRESETS.find(
            (p) => p.id === t.design.bannerPreset
          )?.css;
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(t.design)}
              className={`rounded-xl border overflow-hidden cursor-pointer transition ${
                active
                  ? "border-gray-900 ring-1 ring-gray-900"
                  : "border-gray-200 hover:border-gray-400"
              }`}
            >
              <div className="h-10" style={{ background: css }} />
              <div
                className={`py-1.5 text-xs font-bold text-gray-800 ${shareFontClass(
                  t.design.fontStyle ?? "modern"
                )}`}
              >
                {t.label}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function GradientPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2.5">
      {SHARE_BANNER_PRESETS.map((p) => (
        <button
          key={p.id}
          type="button"
          title={p.label}
          aria-label={p.label}
          aria-pressed={value === p.id}
          onClick={() => onChange(p.id)}
          className={`w-14 h-9 rounded-lg border border-black/10 cursor-pointer ${
            value === p.id
              ? "ring-2 ring-offset-2 ring-gray-900"
              : ""
          }`}
          style={{ background: p.css }}
        />
      ))}
    </div>
  );
}

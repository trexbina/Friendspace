"use client";

import React from "react";
import { AlignCenter, AlignLeft, Globe, Lock, Users, X } from "lucide-react";
import { DEFAULT_SHARE_DESIGN, SHARE_EMBLEM_ICONS } from "@/lib/sharespace";
import AiAssistant from "./AiAssistant";
import { PRIVACY } from "@/components/Badges";
import {
  ACCENT_COLORS,
  BACKGROUND_COLORS,
  Choice,
  ColorField,
  GradientPicker,
  ImageButton,
  LABEL,
  ThemePicker,
} from "./DesignControls";
import { EMBLEM_ICONS } from "./ShareEmblem";
import type { ContentGroup } from "@/lib/groups";
import type { ShareDraftEditor } from "./useShareDraft";
import { Switch } from "@/components/ui/switch";

export type EditPanel = "design" | "settings" | "ai";

export const EDIT_PANELS: Record<EditPanel, string> = {
  design: "Design",
  settings: "Settings",
  ai: "Write with AI",
};

/** Tools beside the page. The page itself shows every change right away. */
export default function ShareEditPanel({
  panel,
  pageId,
  group,
  edit,
  onClose,
}: {
  panel: EditPanel;
  /** Missing for a new page. */
  pageId?: number;
  /** A page in a group is seen by whoever can see the group. */
  group: ContentGroup | null;
  edit: ShareDraftEditor;
  onClose: () => void;
}) {
  const { draft, emblemUrl, bannerUrl, set, setDesign } = edit;
  const { design } = draft;
  return (
    <aside
      aria-label={EDIT_PANELS[panel]}
      className="fixed inset-x-0 bottom-0 z-[46] h-[58dvh] lg:h-auto lg:sticky lg:inset-auto lg:top-[calc(var(--edit-bar)+12px)] lg:z-10 lg:max-h-[calc(100dvh-var(--edit-bar)-24px)] flex flex-col rounded-t-2xl lg:rounded-2xl border border-gray-200 bg-white text-gray-900 shadow-2xl"
    >
      <div className="flex items-center justify-between gap-3 pl-5 pr-3 py-2.5 border-b border-gray-200">
        <h2 className="text-base font-bold">{EDIT_PANELS[panel]}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={`Close ${EDIT_PANELS[panel]}`}
          className="p-2 rounded-lg text-gray-600 hover:bg-gray-100 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 pt-4 pb-20">
        {panel === "ai" && (
          <>
            <AiAssistant target="page" itemId={pageId} onUse={edit.applyAi} />
            {edit.undoAi && (
              <p className="text-sm text-gray-700">
                The AI draft is on the page now. Check it before you save.{" "}
                <button
                  type="button"
                  onClick={edit.undoAi}
                  className="font-semibold text-gray-900 underline cursor-pointer"
                >
                  Undo
                </button>
              </p>
            )}
          </>
        )}
        {panel === "design" && (
          <div className="space-y-6">
            <ThemePicker design={design} onChange={setDesign} />

            <div role="group" aria-label="Banner" className="space-y-3">
              <div className={`${LABEL} mb-0`}>Banner</div>
              <ImageButton
                label="Upload banner photo"
                hasImage={bannerUrl !== null}
                onPick={(f) => edit.pickBanner(f)}
                onRemove={() => edit.pickBanner(null)}
              />
              {bannerUrl ? (
                <label className="flex items-center gap-3 text-sm text-gray-700">
                  Move photo
                  <span className="text-xs text-gray-500">Top</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    aria-label="Banner photo position"
                    value={design.bannerPosition}
                    onChange={(e) => setDesign({ bannerPosition: Number(e.target.value) })}
                    className="flex-1 max-w-[280px] accent-gray-900"
                  />
                  <span className="text-xs text-gray-500">Bottom</span>
                </label>
              ) : (
                <GradientPicker
                  value={design.bannerPreset}
                  onChange={(bannerPreset) => setDesign({ bannerPreset })}
                />
              )}
            </div>

            <div role="group" aria-label="Icon" id="share-design-icon" className="space-y-3">
              <div className={`${LABEL} mb-0`}>Icon</div>
              <ImageButton
                label="Upload icon photo"
                hasImage={emblemUrl !== null}
                onPick={(f) => edit.pickEmblem(f)}
                onRemove={() => edit.pickEmblem(null)}
              />
              {!emblemUrl && (
                <div className="flex flex-wrap gap-2">
                  {SHARE_EMBLEM_ICONS.map((name) => {
                    const Icon = EMBLEM_ICONS[name];
                    const active = design.emblemIcon === name;
                    return (
                      <button
                        key={name}
                        type="button"
                        title={name}
                        aria-label={name}
                        aria-pressed={active}
                        onClick={() => setDesign({ emblemIcon: name })}
                        className={`w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer ${
                          active
                            ? "border-gray-900 bg-gray-900 text-white"
                            : "border-gray-200 text-gray-600 hover:border-gray-400"
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <ColorField
              label="Accent color"
              value={design.accentColor}
              swatches={ACCENT_COLORS}
              onChange={(accentColor) => setDesign({ accentColor })}
            />

            <Choice
              label="Background"
              value={design.surfaceStyle}
              onChange={(surfaceStyle) => setDesign({ surfaceStyle })}
              options={[
                { value: "clean-light", label: "White" },
                { value: "soft-tint", label: "Color" },
                { value: "grid-paper", label: "Dotted" },
                { value: "dark-studio", label: "Dark" },
              ]}
            />
            {design.surfaceStyle === "soft-tint" && (
              <ColorField
                label="Background color"
                value={design.backgroundColor}
                swatches={BACKGROUND_COLORS}
                onChange={(backgroundColor) => setDesign({ backgroundColor })}
              />
            )}

            <Choice
              label="Font"
              value={design.fontStyle}
              onChange={(fontStyle) => setDesign({ fontStyle })}
              options={[
                { value: "modern", label: "Modern" },
                { value: "rounded", label: "Rounded", className: "fs-font-rounded" },
                { value: "serif", label: "Serif", className: "font-serif" },
                { value: "mono", label: "Mono", className: "font-mono" },
              ]}
            />

            <div className="space-y-6">
              <Choice
                label="Page width"
                value={design.layoutStyle}
                onChange={(layoutStyle) => setDesign({ layoutStyle })}
                options={[
                  { value: "showcase", label: "Full" },
                  { value: "editorial", label: "Article" },
                  { value: "compact", label: "Narrow" },
                ]}
              />
              <Choice
                label="Banner height"
                value={design.bannerHeight}
                onChange={(bannerHeight) => setDesign({ bannerHeight })}
                options={[
                  { value: "short", label: "Short" },
                  { value: "medium", label: "Medium" },
                  { value: "tall", label: "Tall" },
                ]}
              />
              <Choice
                label="Title position"
                value={design.headerAlign}
                onChange={(headerAlign) => setDesign({ headerAlign })}
                options={[
                  {
                    value: "left",
                    label: (
                      <>
                        <AlignLeft className="w-4 h-4" /> Left
                      </>
                    ),
                  },
                  {
                    value: "center",
                    label: (
                      <>
                        <AlignCenter className="w-4 h-4" /> Center
                      </>
                    ),
                  },
                ]}
              />
              <Choice
                label="Corners"
                value={design.corners}
                onChange={(corners) => setDesign({ corners })}
                options={[
                  { value: "round", label: "Round" },
                  { value: "square", label: "Square" },
                ]}
              />
              <Choice
                label="Behind the page"
                value={design.backdrop}
                onChange={(backdrop) => setDesign({ backdrop })}
                options={[
                  { value: "banner", label: "Banner" },
                  { value: "plain", label: "Plain" },
                ]}
              />
              <Choice
                label="Info box"
                value={design.infobox}
                onChange={(infobox) => setDesign({ infobox })}
                options={[
                  { value: "show", label: "Show" },
                  { value: "hide", label: "Hide" },
                ]}
              />
            </div>

            <button
              type="button"
              onClick={() => setDesign(DEFAULT_SHARE_DESIGN)}
              className="text-sm font-medium text-gray-500 hover:text-gray-900 hover:underline cursor-pointer"
            >
              Reset design
            </button>
          </div>
        )}
        {panel === "settings" && (
          <div className="space-y-6">
            {group ? (
              <p className="flex items-start gap-3 px-4 py-3 rounded-xl bg-gray-100 text-sm text-gray-800">
                {group.isPrivate ? (
                  <Lock className={`w-5 h-5 shrink-0 ${PRIVACY.private.text}`} />
                ) : (
                  <Globe className={`w-5 h-5 shrink-0 ${PRIVACY.public.text}`} />
                )}
                <span>
                  This page is in <strong>{group.name}</strong>.{" "}
                  {group.isPrivate ? "Only its members can see it." : "Everyone can see it."}
                </span>
              </p>
            ) : (
            <div role="group" aria-label="Who can see this">
              <div className={LABEL}>Who can see this?</div>
              <div className="space-y-2">
                {(
                  [
                    ["public", "Public", "Anyone can view it", Globe],
                    ["friends", "Friends", "Only your friends", Users],
                    ["private", "Private", "Only you", Lock],
                  ] as const
                ).map(([value, label, hint, Icon]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={draft.visibility === value}
                    onClick={() => set({ visibility: value })}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border text-left cursor-pointer transition ${
                      draft.visibility === value
                        ? "border-gray-900 ring-1 ring-gray-900"
                        : "border-gray-200 hover:border-gray-400"
                    }`}
                  >
                    <Icon className={`w-5 h-5 shrink-0 ${PRIVACY[value].text}`} />
                    <span>
                      <span className={`block text-sm font-bold ${PRIVACY[value].text}`}>{label}</span>
                      <span className="block text-xs text-gray-600 mt-0.5">{hint}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
            )}

            <div className="rounded-2xl border border-gray-200 divide-y divide-gray-200">
              {(
                [
                  ["allowComments", "Comments", "People can leave feedback"],
                  ["allowDownloads", "File downloads", "Show a download button on documents"],
                  ["showAuthor", "Show my name", "Turn off to publish as Anonymous Creator"],
                ] as const
              ).map(([key, label, hint]) => (
                <label
                  key={key}
                  className="flex items-center justify-between gap-4 px-4 py-3.5 cursor-pointer"
                >
                  <span>
                    <span className="block text-sm font-semibold text-gray-900">{label}</span>
                    <span className="block text-xs text-gray-500 mt-0.5">{hint}</span>
                  </span>
                  <Switch
                    aria-label={label}
                    checked={draft[key]}
                    onCheckedChange={(checked) => set({ [key]: checked })}
                  />
                </label>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}

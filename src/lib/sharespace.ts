import { isShareImageUrl } from "./share-text";

export const SHARE_SPACE_MAX_BYTES = 100 * 1024 * 1024; // 100 MB per thread

/** The longest text of one tab, in characters. */
export const SHARE_TEXT_MAX = 100_000;

export type ShareVisibility = "public" | "friends" | "private";
export type ShareSurfaceStyle = "clean-light" | "soft-tint" | "grid-paper" | "dark-studio";
export type ShareLayoutStyle = "editorial" | "showcase" | "compact";
export type ShareFontStyle = "modern" | "serif" | "mono" | "rounded";
export type ShareBannerHeight = "short" | "medium" | "tall";
export type ShareHeaderAlign = "left" | "center";
export type ShareCorners = "round" | "square";

export const SHARE_EMBLEM_ICONS = [
  "sparkles",
  "rocket",
  "compass",
  "layers",
  "code",
  "file",
  "lightbulb",
  "heart",
  "star",
  "music",
  "camera",
  "gamepad",
  "book",
  "leaf",
] as const;
export type ShareEmblemIcon = (typeof SHARE_EMBLEM_ICONS)[number];

export interface ShareSpaceSection {
  id: string;
  title: string;
  content: string;
  /** Shows this section in the drop-down list of another one. */
  parentId?: string;
}

/** The box with quick facts next to the main text. */
export interface ShareInfobox {
  image: string | null;
  rows: Array<{ label: string; value: string }>;
}

export interface ShareSpaceDesign {
  accentColor: string;
  surfaceStyle: ShareSurfaceStyle;
  backgroundColor: string;
  layoutStyle: ShareLayoutStyle;
  fontStyle: ShareFontStyle;
  emblemIcon: ShareEmblemIcon;
  bannerPreset: string;
  /** Which part of a banner photo stays visible, from 0 (top) to 100 (bottom). */
  bannerPosition: number;
  bannerHeight: ShareBannerHeight;
  headerAlign: ShareHeaderAlign;
  corners: ShareCorners;
  /** What fills the page behind the article. */
  backdrop: "banner" | "plain";
  infobox: "show" | "hide";
}

export const SHARE_SPACE_CATEGORIES = [
  "Idea",
  "Project",
  "Design",
  "Docs",
  "Showcase",
  "Tech",
] as const;

export const SHARE_BANNER_PRESETS = [
  { id: "aqua-cobalt", label: "Thinkspace Aqua", css: "linear-gradient(120deg, #90fff9, #1666df)" },
  { id: "sunset-coral", label: "Sunset Coral", css: "linear-gradient(120deg, #ff9a9e, #f6416c)" },
  { id: "violet-glow", label: "Violet Studio", css: "linear-gradient(120deg, #a18cd1, #6366f1)" },
  { id: "mint-wave", label: "Mint Breeze", css: "linear-gradient(120deg, #84fab0, #14b8a6)" },
  { id: "midnight", label: "Midnight Slate", css: "linear-gradient(120deg, #1e293b, #0f172a)" },
  { id: "golden-hour", label: "Golden Hour", css: "linear-gradient(120deg, #fde68a, #f97316)" },
  { id: "berry", label: "Berry Pop", css: "linear-gradient(120deg, #f9a8d4, #be185d)" },
  { id: "forest", label: "Forest", css: "linear-gradient(120deg, #a3e635, #166534)" },
  { id: "aurora", label: "Aurora", css: "linear-gradient(120deg, #22d3ee, #6366f1 55%, #d946ef)" },
  { id: "sand", label: "Warm Sand", css: "linear-gradient(120deg, #fef3c7, #d6b28c)" },
] as const;

export const DEFAULT_SHARE_DESIGN: ShareSpaceDesign = {
  accentColor: "#2b7ddb",
  surfaceStyle: "clean-light",
  backgroundColor: "#ffffff",
  layoutStyle: "showcase",
  fontStyle: "modern",
  emblemIcon: "sparkles",
  bannerPreset: "aqua-cobalt",
  bannerPosition: 50,
  bannerHeight: "medium",
  headerAlign: "left",
  corners: "round",
  backdrop: "banner",
  infobox: "show",
};

/** One-click looks. Each only sets colors and style, never the content. */
export const SHARE_THEMES: ReadonlyArray<{
  id: string;
  label: string;
  design: Partial<ShareSpaceDesign>;
}> = [
  {
    id: "ocean",
    label: "Ocean",
    design: { accentColor: "#2b7ddb", bannerPreset: "aqua-cobalt", surfaceStyle: "clean-light", fontStyle: "modern", corners: "round" },
  },
  {
    id: "magazine",
    label: "Magazine",
    design: { accentColor: "#b45309", bannerPreset: "sand", surfaceStyle: "soft-tint", backgroundColor: "#fffbf2", fontStyle: "serif", corners: "square" },
  },
  {
    id: "studio",
    label: "Studio",
    design: { accentColor: "#8b5cf6", bannerPreset: "aurora", surfaceStyle: "dark-studio", fontStyle: "modern", corners: "round" },
  },
  {
    id: "blueprint",
    label: "Blueprint",
    design: { accentColor: "#0f766e", bannerPreset: "mint-wave", surfaceStyle: "grid-paper", fontStyle: "mono", corners: "square" },
  },
  {
    id: "candy",
    label: "Candy",
    design: { accentColor: "#db2777", bannerPreset: "berry", surfaceStyle: "soft-tint", backgroundColor: "#fff5fa", fontStyle: "rounded", corners: "round" },
  },
  {
    id: "garden",
    label: "Garden",
    design: { accentColor: "#15803d", bannerPreset: "forest", surfaceStyle: "soft-tint", backgroundColor: "#f6fbf4", fontStyle: "rounded", corners: "round" },
  },
];

export function sanitizeShareDesign(raw: unknown): ShareSpaceDesign {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const hex = (val: unknown, fallback: string) =>
    typeof val === "string" && /^#[0-9a-fA-F]{6}$/.test(val.trim()) ? val.trim() : fallback;

  const surfaceSet = new Set<ShareSurfaceStyle>([
    "clean-light",
    "soft-tint",
    "grid-paper",
    "dark-studio",
  ]);
  const layoutSet = new Set<ShareLayoutStyle>(["editorial", "showcase", "compact"]);
  const fontSet = new Set<ShareFontStyle>(["modern", "serif", "mono", "rounded"]);
  const emblemSet = new Set<ShareEmblemIcon>(SHARE_EMBLEM_ICONS);
  const position = Number(obj.bannerPosition ?? DEFAULT_SHARE_DESIGN.bannerPosition);

  return {
    accentColor: hex(obj.accentColor, DEFAULT_SHARE_DESIGN.accentColor),
    surfaceStyle: surfaceSet.has(obj.surfaceStyle as ShareSurfaceStyle)
      ? (obj.surfaceStyle as ShareSurfaceStyle)
      : DEFAULT_SHARE_DESIGN.surfaceStyle,
    backgroundColor: hex(obj.backgroundColor, DEFAULT_SHARE_DESIGN.backgroundColor),
    layoutStyle: layoutSet.has(obj.layoutStyle as ShareLayoutStyle)
      ? (obj.layoutStyle as ShareLayoutStyle)
      : DEFAULT_SHARE_DESIGN.layoutStyle,
    fontStyle: fontSet.has(obj.fontStyle as ShareFontStyle)
      ? (obj.fontStyle as ShareFontStyle)
      : DEFAULT_SHARE_DESIGN.fontStyle,
    emblemIcon: emblemSet.has(obj.emblemIcon as ShareEmblemIcon)
      ? (obj.emblemIcon as ShareEmblemIcon)
      : DEFAULT_SHARE_DESIGN.emblemIcon,
    bannerPreset:
      typeof obj.bannerPreset === "string" &&
      SHARE_BANNER_PRESETS.some((p) => p.id === obj.bannerPreset)
        ? obj.bannerPreset
        : DEFAULT_SHARE_DESIGN.bannerPreset,
    bannerPosition: Number.isFinite(position)
      ? Math.round(Math.min(100, Math.max(0, position)))
      : DEFAULT_SHARE_DESIGN.bannerPosition,
    bannerHeight:
      obj.bannerHeight === "short" || obj.bannerHeight === "tall" ? obj.bannerHeight : "medium",
    headerAlign: obj.headerAlign === "center" ? "center" : "left",
    corners: obj.corners === "square" ? "square" : "round",
    backdrop: obj.backdrop === "plain" ? "plain" : "banner",
    infobox: obj.infobox === "hide" ? "hide" : "show",
  };
}

export function sanitizeShareSections(raw: unknown): ShareSpaceSection[] {
  if (!Array.isArray(raw)) return [];
  const result: ShareSpaceSection[] = [];
  for (let i = 0; i < raw.length && result.length < 20; i++) {
    const entry = raw[i];
    if (!entry || typeof entry !== "object") continue;
    const obj = entry as Record<keyof ShareSpaceSection, unknown>;
    const title = typeof obj.title === "string" ? obj.title.trim().slice(0, 60) : "";
    const content = typeof obj.content === "string" ? obj.content.trim().slice(0, SHARE_TEXT_MAX) : "";
    if (!title) continue;
    const id =
      typeof obj.id === "string" && obj.id.trim()
        ? obj.id.trim().slice(0, 48)
        : `sec_${i + 1}`;
    result.push({
      id,
      title,
      content,
      ...(typeof obj.parentId === "string" && obj.parentId ? { parentId: obj.parentId } : {}),
    });
  }
  // Lists are one level deep, and a section whose parent is gone moves to the top.
  for (const section of result) {
    const parent = result.find((s) => s.id === section.parentId);
    if (!parent || parent === section || parent.parentId) delete section.parentId;
  }
  return result;
}

/** The top sections in order, each with the ones in its drop-down list. */
export function shareSectionMenu<T extends { id: string; parentId?: string }>(
  sections: readonly T[]
): Array<{ section: T; children: T[] }> {
  const isTop = (s: T) => !s.parentId || !sections.some((p) => p.id === s.parentId);
  return sections.filter(isTop).map((section) => ({
    section,
    children: sections.filter((s) => s.parentId === section.id && s !== section),
  }));
}

export const EMPTY_INFOBOX: ShareInfobox = { image: null, rows: [] };
export const INFOBOX_MAX_ROWS = 20;

export function sanitizeInfobox(raw: unknown): ShareInfobox {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const text = (value: unknown, max: number) =>
    typeof value === "string" ? value.trim().slice(0, max) : "";
  return {
    image: isShareImageUrl(obj.image) ? obj.image : null,
    rows: (Array.isArray(obj.rows) ? obj.rows : [])
      .map((r) => ({ label: text(r?.label, 60), value: text(r?.value, 500) }))
      .filter((r) => r.label && r.value)
      .slice(0, INFOBOX_MAX_ROWS),
  };
}

export function sanitizeVisibility(raw: unknown): ShareVisibility {
  if (raw === "friends" || raw === "private") return raw;
  return "public";
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getBannerGradientCss(presetId: string): string {
  return (
    SHARE_BANNER_PRESETS.find((p) => p.id === presetId)?.css ??
    SHARE_BANNER_PRESETS[0].css
  );
}

export function shareFontClass(font: ShareFontStyle): string {
  if (font === "serif") return "font-serif";
  if (font === "mono") return "font-mono";
  if (font === "rounded") return "fs-font-rounded";
  return "";
}

/** True when white text is easier to read on this color than dark text. */
export function isDarkColor(hex: string): boolean {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 < 165;
}

/** Page background for a design, and whether its text should be light. */
export function shareSurface(design: ShareSpaceDesign): {
  dark: boolean;
  style: Record<string, string>;
} {
  if (design.surfaceStyle === "dark-studio") {
    return { dark: true, style: { backgroundColor: "#0f172a" } };
  }
  if (design.surfaceStyle === "soft-tint") {
    if (design.backgroundColor.toLowerCase() === "#ffffff") {
      return {
        dark: false,
        style: { backgroundColor: `color-mix(in srgb, ${design.accentColor} 7%, #ffffff)` },
      };
    }
    return {
      dark: isDarkColor(design.backgroundColor),
      style: { backgroundColor: design.backgroundColor },
    };
  }
  if (design.surfaceStyle === "grid-paper") {
    return {
      dark: false,
      style: {
        backgroundColor: "#ffffff",
        backgroundImage: "radial-gradient(rgba(148,163,184,0.35) 1px, transparent 1px)",
        backgroundSize: "20px 20px",
      },
    };
  }
  return { dark: false, style: { backgroundColor: "#ffffff" } };
}

/** Places on a page that are not one of its own sections. */
export const OVERVIEW_ID = "overview";
export const FILES_TAB = "__files__";

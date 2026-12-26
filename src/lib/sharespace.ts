export const SHARE_SPACE_MAX_BYTES = 100 * 1024 * 1024; // 100 MB per thread

export type ShareVisibility = "public" | "friends" | "private";
export type ShareSurfaceStyle = "clean-light" | "soft-tint" | "grid-paper" | "dark-studio";
export type ShareLayoutStyle = "editorial" | "showcase" | "compact";
export type ShareFontStyle = "modern" | "serif" | "mono";
export type ShareEmblemIcon = "sparkles" | "rocket" | "compass" | "layers" | "code" | "file";

export interface ShareSpaceSection {
  id: string;
  title: string;
  content: string;
}

export interface ShareSpaceDesign {
  accentColor: string;
  surfaceStyle: ShareSurfaceStyle;
  backgroundColor: string;
  layoutStyle: ShareLayoutStyle;
  fontStyle: ShareFontStyle;
  emblemIcon: ShareEmblemIcon;
  bannerPreset: string;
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
] as const;

export const DEFAULT_SHARE_DESIGN: ShareSpaceDesign = {
  accentColor: "#2b7ddb",
  surfaceStyle: "clean-light",
  backgroundColor: "#ffffff",
  layoutStyle: "showcase",
  fontStyle: "modern",
  emblemIcon: "sparkles",
  bannerPreset: "aqua-cobalt",
};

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
  const fontSet = new Set<ShareFontStyle>(["modern", "serif", "mono"]);
  const emblemSet = new Set<ShareEmblemIcon>([
    "sparkles",
    "rocket",
    "compass",
    "layers",
    "code",
    "file",
  ]);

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
  };
}

export function sanitizeShareSections(raw: unknown): ShareSpaceSection[] {
  if (!Array.isArray(raw)) return [];
  const result: ShareSpaceSection[] = [];
  for (let i = 0; i < raw.length && result.length < 20; i++) {
    const entry = raw[i];
    if (!entry || typeof entry !== "object") continue;
    const obj = entry as { id?: unknown; title?: unknown; content?: unknown };
    const title = typeof obj.title === "string" ? obj.title.trim().slice(0, 60) : "";
    const content = typeof obj.content === "string" ? obj.content.trim().slice(0, 20000) : "";
    if (!title) continue;
    const id =
      typeof obj.id === "string" && obj.id.trim()
        ? obj.id.trim().slice(0, 48)
        : `sec_${i + 1}`;
    result.push({ id, title, content });
  }
  return result;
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

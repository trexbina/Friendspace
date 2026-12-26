export interface BioItem {
  label: string;
  value: string;
}

export interface ThemeSettingsData {
  themeColor: string;
  backgroundColor: string;
  bioLabelColor: string;
  bioValueColor: string;
  backgroundImage: string | null;
  backgroundImageMode: "fit" | "tile";
  profileMusic: string | null;
}

export const DEFAULT_CUSTOM_BIOS: BioItem[] = [
  { label: "Custom Bio:", value: "What are your hobbies?" },
  { label: "Custom Bio:", value: "What's your fave food?" },
  { label: "Custom Bio:", value: "Who's your fave artist?" },
  { label: "Custom Bio:", value: "Where do you go to relax?" },
];

export const DEFAULT_THEME_SETTINGS: ThemeSettingsData = {
  themeColor: "#2b7ddb",
  backgroundColor: "#cfcfcf09",
  bioLabelColor: "#d3d3d3",
  bioValueColor: "#6e6e6e",
  backgroundImage: null,
  backgroundImageMode: "fit",
  profileMusic: null,
};

export const THEME_COLOR_PRESETS = ["#2b7ddb", "#8b5cf6", "#ec4899"];
export const BG_COLOR_PRESETS = ["#f5f7fb", "#e5e7eb", "#0d0d0d"];
export const BIO_LABEL_PRESETS = ["#d3d3d3", "#2b7ddb", "#8b5cf6"];
export const BIO_VALUE_PRESETS = ["#6e6e6e", "#333333", "#1a5490"];

export const COUNTRIES = [
  "Philippines",
  "United States",
  "Canada",
  "United Kingdom",
  "Australia",
  "Japan",
  "South Korea",
  "Singapore",
  "Germany",
  "France",
];

export const REPORT_REASONS = [
  { value: "spam", label: "Spam or misleading" },
  { value: "harassment", label: "Harassment or bullying" },
  { value: "inappropriate", label: "Inappropriate content" },
  { value: "misinformation", label: "False information" },
  { value: "other", label: "Other" },
] as const;

export const ALLOWED_REPORT_REASONS = new Set<string>(
  REPORT_REASONS.map((r) => r.value)
);

export const ALLOWED_USER_STATUSES = new Set([
  "active",
  "inactive",
  "banned",
  "suspended",
]);

export const ONLINE_WINDOW_MS = 5 * 60 * 1000;

export function parseCustomBios(raw: unknown): BioItem[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_CUSTOM_BIOS;
  }
  const items = raw
    .map((entry) => {
      if (!entry || typeof entry !== "object") return null;
      const obj = entry as { label?: unknown; value?: unknown };
      const label = typeof obj.label === "string" ? obj.label.trim() : "";
      const value = typeof obj.value === "string" ? obj.value.trim() : "";
      if (!label && !value) return null;
      return { label: label || "Custom Bio:", value };
    })
    .filter((item): item is BioItem => item !== null);
  return items.length > 0 ? items : DEFAULT_CUSTOM_BIOS;
}

export function isUserOnline(lastSeen: Date | string | null | undefined): boolean {
  if (!lastSeen) return false;
  const t = typeof lastSeen === "string" ? new Date(lastSeen).getTime() : lastSeen.getTime();
  if (Number.isNaN(t)) return false;
  return Date.now() - t <= ONLINE_WINDOW_MS;
}

export function formatRelativeTime(dateInput: Date | string | null | undefined): string {
  if (!dateInput) return "a while ago";
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return "a while ago";
  const diffMs = Date.now() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  const shortDate = date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  if (diffMin < 60) return `${diffMin}m · ${shortDate}`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h · ${shortDate}`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d · ${shortDate}`;
  const timeStr = date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${timeStr} · ${shortDate}`;
}

export function formatActivityTime(dateInput: Date | string): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return "";
  const diffMs = Date.now() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} minute${diffMin === 1 ? "" : "s"} ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hour${diffHr === 1 ? "" : "s"} ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return "Yesterday";
  if (diffDay < 7) return `${diffDay} days ago`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

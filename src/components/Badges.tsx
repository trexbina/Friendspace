import React from "react";
import {
  BookOpen,
  Brush,
  Coffee,
  Cpu,
  FileText,
  Gamepad2,
  Globe,
  GraduationCap,
  Hammer,
  HelpCircle,
  Lightbulb,
  Lock,
  type LucideIcon,
  MessageCircle,
  Music,
  Newspaper,
  Palette,
  Star,
  Users,
} from "lucide-react";

/** Who can see something. Public is green and private is red everywhere in the app. */
export type Privacy = "public" | "friends" | "private";

export const PRIVACY: Record<Privacy, { Icon: LucideIcon; text: string; badge: string }> = {
  public: { Icon: Globe, text: "text-green-700", badge: "bg-green-50 text-green-800 ring-green-200" },
  friends: { Icon: Users, text: "text-blue-700", badge: "bg-blue-50 text-blue-800 ring-blue-200" },
  private: { Icon: Lock, text: "text-red-700", badge: "bg-red-50 text-red-700 ring-red-200" },
};

export const groupPrivacy = (group: { isPrivate: boolean }): Privacy =>
  group.isPrivate ? "private" : "public";

/** A page in a group is as visible as its group. */
export const sharePrivacy = (item: {
  visibility: string;
  group: { isPrivate: boolean } | null;
}): Privacy => {
  if (item.group) return groupPrivacy(item.group);
  return item.visibility === "public" || item.visibility === "friends" ? item.visibility : "private";
};

const BADGE =
  "inline-flex items-center gap-1 max-w-full px-2.5 py-1 rounded-full text-xs font-bold leading-4 ring-1 ring-inset";

export function PrivacyBadge({
  privacy,
  children,
}: {
  privacy: Privacy;
  children: React.ReactNode;
}) {
  const { Icon, badge } = PRIVACY[privacy];
  return (
    <span className={`${BADGE} ${badge}`}>
      <Icon aria-hidden className="w-3.5 h-3.5 shrink-0" />
      <span className="truncate">{children}</span>
    </span>
  );
}

const GRAY = "bg-gray-100 text-gray-700 ring-gray-200";
/** Threads topics and Share Space categories. */
const LABELS: Record<string, [LucideIcon, string]> = {
  General: [MessageCircle, GRAY],
  Questions: [HelpCircle, "bg-sky-50 text-sky-800 ring-sky-200"],
  Stories: [BookOpen, "bg-amber-50 text-amber-800 ring-amber-200"],
  News: [Newspaper, "bg-slate-100 text-slate-700 ring-slate-300"],
  Life: [Coffee, "bg-orange-50 text-orange-800 ring-orange-200"],
  School: [GraduationCap, "bg-indigo-50 text-indigo-800 ring-indigo-200"],
  Tech: [Cpu, "bg-cyan-50 text-cyan-800 ring-cyan-200"],
  Games: [Gamepad2, "bg-violet-50 text-violet-800 ring-violet-200"],
  Music: [Music, "bg-fuchsia-50 text-fuchsia-800 ring-fuchsia-200"],
  Art: [Palette, "bg-purple-50 text-purple-800 ring-purple-200"],
  Idea: [Lightbulb, "bg-amber-50 text-amber-800 ring-amber-200"],
  Project: [Hammer, "bg-indigo-50 text-indigo-800 ring-indigo-200"],
  Design: [Brush, "bg-fuchsia-50 text-fuchsia-800 ring-fuchsia-200"],
  Docs: [FileText, "bg-sky-50 text-sky-800 ring-sky-200"],
  Showcase: [Star, "bg-violet-50 text-violet-800 ring-violet-200"],
};

export function LabelIcon({ label, className }: { label: string; className: string }) {
  const [Icon] = LABELS[label] ?? LABELS.General;
  return <Icon aria-hidden className={className} />;
}

export function LabelBadge({ label }: { label: string }) {
  return (
    <span className={`${BADGE} ${(LABELS[label] ?? LABELS.General)[1]}`}>
      <LabelIcon label={label} className="w-3.5 h-3.5 shrink-0" />
      {label}
    </span>
  );
}

/** The top of a main page: its icon from the top bar, a title and one line about it. */
export function PageTitle({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-4 max-w-[760px]">
      <span
        className="shrink-0 w-12 h-12 sm:w-16 sm:h-16 rounded-2xl inline-flex items-center justify-center text-[var(--theme-color)]"
        style={{ backgroundColor: "color-mix(in srgb, var(--theme-color) 13%, white)" }}
      >
        <Icon aria-hidden className="w-6 h-6 sm:w-8 sm:h-8" />
      </span>
      <div className="min-w-0">
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-gray-900">{title}</h1>
        <p className="mt-1.5 text-base text-gray-600">{children}</p>
      </div>
    </div>
  );
}

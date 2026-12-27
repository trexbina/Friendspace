"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUp,
  Bell,
  Bot,
  Camera,
  CircleUserRound,
  type LucideIcon,
  MessageCircle,
  Move,
  Music,
  Pause,
  Play,
  Search,
  Send,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { ShareInfobox, ShareSpaceDesign } from "@/lib/sharespace";
import { AI_CONNECT_STEPS } from "@/lib/ai-connect-steps";
import TutorialVideo from "./TutorialVideo";
import { TUTORIAL_LENGTH } from "@/lib/tutorial-video";
import { EXAMPLE_ACTIVITY, EXAMPLE_PEOPLE, ExampleAvatar, ExamplePerson } from "./Examples";
import ShareSpacePreview from "./ShareSpacePreview";

export interface TutorialExample {
  name: string;
  country: string;
  avatarUrl: string;
  coverUrl: string;
  coverPosition: string;
  /** Null when the example account has no public song. */
  song: { url: string; title: string } | null;
  space: {
    title: string;
    tagline: string;
    description: string;
    category: string;
    sections: Array<{ id: string; title: string; parentId?: string }>;
    infobox: ShareInfobox;
    design: ShareSpaceDesign;
    emblemImage: string | null;
    bannerImage: string | null;
  };
}

type DemoProps = { example: TutorialExample };

// Everything below only changes what is on screen. The demo never saves.

const THEME_COLORS = ["#2b7ddb", "#8b5cf6", "#ec4899", "#0f766e"];
const pill = "px-4 py-2 rounded-full text-sm font-semibold cursor-pointer";

/** Plays only after a click, and stops when the step changes. */
function MusicDemo({ song, color }: { song: TutorialExample["song"]; color: string }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(35);

  useEffect(() => {
    if (!audioRef.current) return;
    audioRef.current.volume = volume / 100;
    audioRef.current.muted = muted;
  }, [volume, muted]);

  const toggle = () => {
    setPlaying(!playing);
    if (playing) audioRef.current?.pause();
    else audioRef.current?.play().catch(() => setPlaying(false));
  };
  const silent = muted || volume === 0;

  return (
    <div className="mt-2.5 sm:mt-5 flex items-center gap-3 p-2 sm:p-3 rounded-2xl border border-gray-200">
      {song && <audio ref={audioRef} src={song.url} preload="none" loop />}
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? "Pause music" : "Play music"}
        className="w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-white cursor-pointer hover:opacity-90"
        style={{ backgroundColor: color }}
      >
        {playing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
      </button>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 text-sm font-bold text-gray-900">
          <Music className="w-4 h-4 shrink-0" style={{ color }} />
          <span className="truncate">{song?.title ?? "My favorite song"}</span>
        </div>
        <div className="text-xs text-gray-500">
          {!playing ? "Press play" : silent ? "Playing, muted" : "Playing"}
        </div>
      </div>
      <button
        type="button"
        onClick={() => {
          if (volume === 0) setVolume(35);
          setMuted(!silent);
        }}
        aria-label={silent ? "Unmute" : "Mute"}
        className="w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-gray-700 hover:bg-gray-100 cursor-pointer"
      >
        {silent ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
      </button>
      <input
        type="range"
        aria-label="Volume"
        min={0}
        max={100}
        value={muted ? 0 : volume}
        onChange={(e) => {
          setVolume(Number(e.target.value));
          setMuted(false);
        }}
        className="hidden sm:block w-24 h-1 cursor-pointer"
        style={{ accentColor: color }}
      />
    </div>
  );
}

function ProfileDemo({ example }: DemoProps) {
  const [color, setColor] = useState(THEME_COLORS[0]);
  return (
    <div>
      <div className="relative h-16 sm:h-52 bg-gray-200">
        <img
          src={example.coverUrl}
          alt=""
          className="w-full h-full object-cover"
          style={{ objectPosition: example.coverPosition }}
        />
        <div className="absolute top-3 right-3 flex gap-2 text-xs font-semibold text-white">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/60">
            <Move className="w-3.5 h-3.5" /> Adjust
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/60">
            <Camera className="w-3.5 h-3.5" /> Change cover
          </span>
        </div>
      </div>
      <div className="px-4 sm:px-5 pb-6">
        <div className="flex items-end gap-3 sm:gap-4">
          <img
            src={example.avatarUrl}
            alt=""
            className="relative -mt-5 sm:-mt-12 w-14 h-14 sm:w-24 sm:h-28 rounded-2xl object-cover border-4 border-white bg-white shadow"
          />
          <div className="pb-1 min-w-0">
            <div className="text-xl font-extrabold text-gray-900 truncate">{example.name}</div>
            <div className="text-sm text-gray-500">{example.country}</div>
          </div>
        </div>
        <MusicDemo song={example.song} color={color} />
        <div className="mt-5 flex flex-wrap items-center gap-3 text-sm font-semibold text-gray-700">
          Pick a theme color
          {THEME_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Use color ${c}`}
              aria-pressed={color === c}
              onClick={() => setColor(c)}
              className={`w-8 h-8 rounded-full cursor-pointer ${
                color === c ? "ring-2 ring-offset-2 ring-gray-900" : ""
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
        <div className="mt-5 p-4 rounded-2xl border border-gray-200">
          <div className="text-gray-500">What&apos;s on your mind?</div>
          <div className="mt-4 flex justify-end">
            <span
              className="px-4 py-1.5 rounded-full text-sm font-semibold text-white"
              style={{ backgroundColor: color }}
            >
              Post
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function ShareSpaceDemo({ example }: DemoProps) {
  const [voted, setVoted] = useState(false);
  return (
    <div className="p-5 sm:p-7">
      <div className="max-w-[440px] mx-auto">
        <ShareSpacePreview {...example.space} />
        <div className="mt-5 text-center">
          <button
            type="button"
            aria-pressed={voted}
            onClick={() => setVoted(!voted)}
            className={`inline-flex items-center gap-2 border-2 ${pill} ${
              voted ? "text-white" : "bg-white"
            }`}
            style={{
              borderColor: "var(--theme-color)",
              ...(voted
                ? { backgroundColor: "var(--theme-color)" }
                : { color: "var(--theme-color)" }),
            }}
          >
            <ArrowUp className="w-4 h-4" /> {voted ? "Upvoted" : "Upvote"} {voted ? 13 : 12}
          </button>
        </div>
      </div>
    </div>
  );
}

function AiDemo() {
  const [stage, setStage] = useState<"off" | "connected" | "draft">("off");
  const [app, setApp] = useState<"ChatGPT" | "Claude">("ChatGPT");
  const button = `text-white ${pill}`;
  const color = { backgroundColor: "var(--theme-color)" };
  return (
    <div className="p-5 sm:p-7 max-w-[560px] mx-auto space-y-4">
      <div className="flex flex-wrap items-center gap-3 p-4 rounded-2xl border border-gray-200 bg-gray-50">
        <Bot className="w-6 h-6" style={{ color: "var(--theme-color)" }} />
        <div className="flex-1 min-w-[140px]">
          <div className="font-bold text-gray-900">Write with AI</div>
          <div className="flex items-center gap-1.5 text-xs text-gray-600">
            <span
              className={`w-2 h-2 rounded-full ${stage === "off" ? "bg-gray-400" : "bg-green-600"}`}
            />
            {stage === "off" ? "Not connected" : `Connected: ${app}`}
          </div>
        </div>
        {stage === "off" && (
          <button type="button" onClick={() => setStage("connected")} className={button} style={color}>
            Connect AI
          </button>
        )}
      </div>
      {stage === "off" && (
        <div className="p-4 rounded-2xl border border-gray-200">
          <div className="font-bold text-gray-900">How to connect</div>
          <div className="mt-2 flex gap-2">
            {(["ChatGPT", "Claude"] as const).map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={app === name}
                onClick={() => setApp(name)}
                className="px-3.5 py-1.5 rounded-full border border-gray-300 text-sm font-semibold cursor-pointer hover:bg-gray-100 aria-pressed:bg-gray-900 aria-pressed:border-gray-900 aria-pressed:text-white"
              >
                {name}
              </button>
            ))}
          </div>
          <ol className="mt-3 pl-5 list-decimal space-y-1.5 text-sm text-gray-700">
            <li>While you write a Share Space, press Write with AI, then Connect AI, and copy your private link.</li>
            {AI_CONNECT_STEPS[app].map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ol>
        </div>
      )}
      {stage !== "off" && (
        <div className="p-4 rounded-2xl border border-gray-200">
          <div className="text-xs font-semibold text-gray-500">You ask {app}</div>
          <p className="mt-1 text-gray-900">Write a Share Space about a school bake sale.</p>
          {stage === "connected" && (
            <button
              type="button"
              onClick={() => setStage("draft")}
              className={`mt-3 ${button}`}
              style={color}
            >
              Ask AI
            </button>
          )}
        </div>
      )}
      {stage === "draft" && (
        <div className="p-4 rounded-2xl border border-green-200 bg-green-50">
          <div className="text-sm font-bold text-gray-900">{app} sent a draft</div>
          <div className="mt-2 text-lg font-extrabold text-gray-900">Bake Sale for Our Library</div>
          <p className="text-sm text-gray-700">Buy a cookie, help us buy new books.</p>
          <p className="mt-2 text-xs font-semibold text-gray-600">
            Tabs: Overview, Menu, How to help
          </p>
        </div>
      )}
    </div>
  );
}

function FriendsDemo() {
  const [added, setAdded] = useState<ExamplePerson[]>([]);
  const people: Array<[ExamplePerson, string, string, string]> = [
    ["leo", "Wants to be your friend", "Accept", "Friends"],
    ["mia", "Found by searching “mia”", "Add Friend", "Request sent"],
    ["kai", "Found by searching “tan”", "Add Friend", "Request sent"],
  ];
  return (
    <div className="p-5 sm:p-7 space-y-3">
      <div className="px-4 py-3 rounded-full border-2 border-gray-200 text-sm text-gray-500">
        Search people by name or email...
      </div>
      {people.map(([who, note, action, done]) => {
        const isDone = added.includes(who);
        return (
          <div
            key={who}
            className="flex flex-wrap items-center gap-3 p-3.5 rounded-2xl border border-gray-200"
          >
            <ExampleAvatar who={who} />
            <div className="flex-1 min-w-[130px]">
              <div className="font-bold text-gray-900">{EXAMPLE_PEOPLE[who].name}</div>
              <div className="text-xs text-gray-500">{note}</div>
            </div>
            <button
              type="button"
              disabled={isDone}
              onClick={() => setAdded([...added, who])}
              className={`${pill} ${
                isDone ? "bg-gray-100 text-gray-600 cursor-default" : "text-white"
              }`}
              style={isDone ? undefined : { backgroundColor: "var(--theme-color)" }}
            >
              {isDone ? done : action}
            </button>
          </div>
        );
      })}
    </div>
  );
}

function MessagesDemo() {
  const [sent, setSent] = useState<string[]>([]);
  const [draft, setDraft] = useState("Yes, see you there!");
  const bubble = "w-fit max-w-[80%] px-4 py-2.5 rounded-2xl text-sm break-words";
  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-3 px-5 py-3 border-b border-gray-100">
        <ExampleAvatar who="mia" size={38} />
        <div>
          <div className="font-bold text-gray-900">{EXAMPLE_PEOPLE.mia.name}</div>
          <div className="text-xs text-green-700">Online now</div>
        </div>
      </div>
      <div className="p-5 space-y-3 min-h-[210px]" aria-live="polite">
        <div className={`${bubble} bg-gray-100 text-gray-800`}>Hi! Welcome to Thinkspace.</div>
        <div className={`${bubble} bg-gray-100 text-gray-800`}>Are you coming on Saturday?</div>
        {sent.map((text, i) => (
          <React.Fragment key={i}>
            <div
              className={`${bubble} ml-auto text-white`}
              style={{ backgroundColor: "var(--theme-color)" }}
            >
              {text}
            </div>
            {i === 0 && <div className={`${bubble} bg-gray-100 text-gray-800`}>Great!</div>}
          </React.Fragment>
        ))}
      </div>
      <form
        className="flex gap-2 p-4 border-t border-gray-100"
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          setSent([...sent.slice(-2), draft.trim()]);
          setDraft("");
        }}
      >
        <input
          aria-label="Message"
          value={draft}
          maxLength={200}
          placeholder="Type a message..."
          onChange={(e) => setDraft(e.target.value)}
          className="flex-1 min-w-0 px-4 py-2.5 rounded-full border border-gray-300 text-sm outline-none focus:border-[var(--theme-color)]"
        />
        <button
          type="submit"
          className={`inline-flex items-center gap-2 text-white ${pill}`}
          style={{ backgroundColor: "var(--theme-color)" }}
        >
          <Send className="w-4 h-4" /> Send
        </button>
      </form>
    </div>
  );
}

function NotificationsDemo() {
  const [read, setRead] = useState<ExamplePerson[]>([]);
  const unread = EXAMPLE_ACTIVITY.length - read.length;
  return (
    <div>
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-gray-100">
        <span className="font-bold text-gray-900">{unread > 0 ? `${unread} new` : "All read"}</span>
        <button
          type="button"
          disabled={unread === 0}
          onClick={() => setRead(EXAMPLE_ACTIVITY.map((a) => a.who))}
          className={`text-white disabled:opacity-50 disabled:cursor-default ${pill}`}
          style={{ backgroundColor: "var(--theme-color)" }}
        >
          Mark all read
        </button>
      </div>
      {EXAMPLE_ACTIVITY.map((a) => {
        const isRead = read.includes(a.who);
        return (
          <button
            key={a.who}
            type="button"
            onClick={() => !isRead && setRead([...read, a.who])}
            className={`w-full flex items-center gap-3 px-5 py-4 text-left border-b border-gray-100 cursor-pointer ${
              isRead ? "" : "bg-blue-50/60"
            }`}
          >
            <ExampleAvatar who={a.who} />
            <span className="flex-1 min-w-0 text-sm text-gray-600">
              <strong className="text-gray-900">{EXAMPLE_PEOPLE[a.who].name}</strong> {a.text}
            </span>
            <span className="text-xs text-gray-500">{a.time}</span>
            <span
              className={`w-2.5 h-2.5 rounded-full ${isRead ? "invisible" : ""}`}
              style={{ backgroundColor: "var(--theme-color)" }}
            />
          </button>
        );
      })}
    </div>
  );
}

function SettingsDemo() {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const found = q
    ? (Object.keys(EXAMPLE_PEOPLE) as ExamplePerson[]).filter((who) =>
        EXAMPLE_PEOPLE[who].name.toLowerCase().includes(q)
      )
    : [];
  return (
    <div className="p-4 sm:p-7 space-y-4 sm:space-y-5">
      <div>
        <div className="relative">
          <Search className="w-4 h-4 text-gray-500 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            aria-label="Search people"
            value={query}
            maxLength={40}
            placeholder="Search..."
            onChange={(e) => setQuery(e.target.value)}
            className="w-full pl-11 pr-4 py-2.5 rounded-full border-2 border-gray-200 text-sm outline-none focus:border-[var(--theme-color)]"
          />
        </div>
        {q && (
          <div className="mt-2 rounded-2xl border border-gray-200 divide-y divide-gray-100" aria-live="polite">
            {found.length === 0 ? (
              <p className="px-4 py-3 text-sm text-gray-500">No users found.</p>
            ) : (
              found.map((who) => (
                <div key={who} className="flex items-center gap-3 px-4 py-2.5">
                  <ExampleAvatar who={who} size={36} />
                  <span className="font-bold text-gray-900">{EXAMPLE_PEOPLE[who].name}</span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
      <div className="rounded-2xl border border-gray-200 divide-y divide-gray-100">
        <div className="flex items-center gap-2 px-4 py-3 font-bold text-gray-900">
          <CircleUserRound className="w-5 h-5" style={{ color: "var(--theme-color)" }} />
          Account settings
        </div>
        {[
          ["Password", "Change it any time"],
          ["Email", "The one you log in with"],
          ["Personal details", "Name, birthdate and country"],
        ].map(([name, note]) => (
          <div key={name} className="px-4 py-3">
            <div className="text-sm font-semibold text-gray-900">{name}</div>
            <div className="text-xs text-gray-500">{note}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

const STEPS: Array<{
  label: string;
  /** Top bar icon. The profile uses the logo, and some steps share another step's icon. */
  Icon?: LucideIcon;
  title: string;
  text: string;
  tryIt: string;
  Demo: React.ComponentType<DemoProps>;
}> = [
  {
    label: "Profile",
    title: "This is your profile",
    text: "Your profile picture, cover and wall posts can be photos or moving GIFs. You can add up to 5 songs. Press the logo to come back here.",
    tryIt: "Press play to hear the music, then press mute.",
    Demo: ProfileDemo,
  },
  {
    label: "Share Space",
    Icon: Sparkles,
    title: "Give your idea its own page",
    text: "Press Create Share Space, choose a template or start empty, and type right on the page. Add section makes a new tab, Add to list makes a drop-down list, and Publish saves it.",
    tryIt: "Upvote this page.",
    Demo: ShareSpaceDemo,
  },
  {
    label: "Write with AI",
    title: "Let AI write the first draft",
    text: "While you write a Share Space, press Write with AI, then Connect AI, and paste your private link into Claude or ChatGPT. You check the draft and publish it yourself.",
    tryIt: "Press Connect AI, then Ask AI.",
    Demo: AiDemo,
  },
  {
    label: "Find Friends",
    Icon: Users,
    title: "Find people you know",
    text: "Search by name or email and send a request. Requests you receive are on the same page.",
    tryIt: "Accept Leo's request.",
    Demo: FriendsDemo,
  },
  {
    label: "Messages",
    Icon: MessageCircle,
    title: "Chat with friends",
    text: "Press Start New Chat and pick a friend. You can send photos too.",
    tryIt: "Send the message.",
    Demo: MessagesDemo,
  },
  {
    label: "Notifications",
    Icon: Bell,
    title: "See what you missed",
    text: "Likes, comments and friend requests arrive here. A red number on the bell means something is new.",
    tryIt: "Click one to mark it read.",
    Demo: NotificationsDemo,
  },
  {
    label: "Search and settings",
    Icon: CircleUserRound,
    title: "Search and settings",
    text: "Both are in the top bar on every page. Search finds people. The person icon opens your password, email and details.",
    tryIt: "Type Mia in the search.",
    Demo: SettingsDemo,
  },
];

/** The step whose top bar icon is lit: Write with AI is inside Share Space. */
const iconStep = (index: number) =>
  STEPS[index].label === "Write with AI" ? index - 1 : index;

export default function Tutorial({
  firstname,
  example,
  videoFrom,
}: {
  firstname: string;
  example: TutorialExample;
  /** Where the video starts, in seconds. */
  videoFrom: number;
}) {
  const router = useRouter();
  // The video comes first, unless they just saw all of it.
  const [watching, setWatching] = useState(videoFrom < TUTORIAL_LENGTH - 2);
  const [index, setIndex] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const step = STEPS[index];
  const last = index === STEPS.length - 1;

  const leave = useCallback(async () => {
    setLeaving(true);
    const saved = await fetch("/api/account/tutorial", { method: "POST" })
      .then((res) => res.ok)
      .catch(() => false);
    router.replace(saved ? "/dashboard" : "/dashboard?from=tutorial");
  }, [router]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === "Escape") leave();
      // In the video, the arrows move the video.
      if (watching) return;
      if (e.key === "ArrowRight") setIndex((i) => Math.min(i + 1, STEPS.length - 1));
      if (e.key === "ArrowLeft") setIndex((i) => Math.max(i - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [leave, watching]);

  return (
    <div className="h-dvh flex flex-col bg-[#eef3fa]">
      <header className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 h-14 bg-white border-b border-gray-200">
        <div className="flex items-center gap-2 min-w-0">
          <img src="/images/smiley-blue.png" alt="" className="w-7 h-7" />
          <span className="font-bold text-gray-900 truncate">Hi {firstname}, here is a quick tour</span>
        </div>
        <button
          type="button"
          disabled={leaving}
          onClick={leave}
          className="shrink-0 px-4 py-2 rounded-full text-sm font-semibold text-gray-700 border border-gray-300 hover:bg-gray-50 cursor-pointer disabled:opacity-60"
        >
          Skip tour
        </button>
      </header>

      {watching ? (
        <main className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-6 flex">
          <section className="m-auto w-full max-w-[900px] p-4 sm:p-6 rounded-2xl bg-white border border-gray-200 shadow-xl">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-gray-900">
              First, watch the video
            </h1>
            <p className="mt-1 mb-4 text-sm sm:text-base text-gray-600">
              Then you can try each part yourself. The demo opens when the video ends.
            </p>
            <TutorialVideo startAt={videoFrom} onEnded={() => setWatching(false)} />
            <button
              type="button"
              onClick={() => setWatching(false)}
              className={`mt-4 w-full sm:w-auto text-white hover:opacity-90 ${pill}`}
              style={{ backgroundColor: "var(--theme-color)" }}
            >
              Start the demo
            </button>
          </section>
        </main>
      ) : (
        <main className="flex-1 min-h-0 w-full max-w-[1160px] mx-auto flex flex-col lg:flex-row lg:items-center gap-4 lg:gap-8 p-3 sm:p-6">
          <div className="flex-1 min-h-0 lg:h-[620px] lg:max-h-full flex flex-col rounded-2xl bg-white border border-gray-200 shadow-xl overflow-hidden">
            <nav
              aria-label="Tour steps"
              className="shrink-0 flex items-center justify-around sm:justify-start sm:gap-2 px-1 sm:px-4 py-2.5 border-b border-gray-200"
            >
              {STEPS.map(({ label, Icon }, i) => {
                if (iconStep(i) !== i) return null;
                const active = iconStep(index) === i;
                const isLast = i === STEPS.length - 1;
                return (
                  <React.Fragment key={label}>
                    {isLast && (
                      <span
                        aria-hidden
                        className="hidden sm:flex items-center gap-2 ml-auto w-36 px-3 py-1.5 rounded-full border-2 border-gray-200 text-xs text-gray-500"
                      >
                        <Search className="w-3.5 h-3.5" /> Search...
                      </span>
                    )}
                    <button
                      type="button"
                      aria-label={label}
                      aria-current={active ? "step" : undefined}
                      onClick={() => setIndex(i)}
                      className={`w-11 h-11 rounded-full flex items-center justify-center cursor-pointer ${
                        active ? (Icon ? "text-white shadow" : "") : "hover:bg-gray-100"
                      }`}
                      style={
                        !active
                          ? { color: "var(--theme-color)" }
                          : Icon
                          ? { backgroundColor: "var(--theme-color)" }
                          : { boxShadow: "inset 0 0 0 3px var(--theme-color)" }
                      }
                    >
                      {Icon ? (
                        <Icon className="w-[22px] h-[22px]" />
                      ) : (
                        <img src="/images/smiley-blue.png" alt="" className="w-7 h-7" />
                      )}
                    </button>
                  </React.Fragment>
                );
              })}
            </nav>
            <div key={index} className="flex-1 min-h-0 overflow-y-auto" data-testid="tour-screen">
              <step.Demo example={example} />
            </div>
          </div>

          <section
            aria-live="polite"
            className="shrink-0 lg:w-[330px] p-5 sm:p-6 rounded-2xl bg-white border border-gray-200 shadow-xl"
          >
            <div className="text-sm font-semibold" style={{ color: "var(--theme-color)" }}>
              {index + 1} of {STEPS.length}: {step.label}
            </div>
            <h1 className="mt-1 text-xl sm:text-2xl font-extrabold tracking-tight text-gray-900">
              {step.title}
            </h1>
            <p className="mt-2 text-sm sm:text-base text-gray-600">{step.text}</p>
            <p className="mt-3 px-3.5 py-2.5 rounded-xl bg-blue-50 text-sm text-gray-800">
              <strong>Try it:</strong> {step.tryIt}
            </p>
            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => (index === 0 ? setWatching(true) : setIndex(index - 1))}
                className={`text-gray-700 hover:bg-gray-100 ${pill}`}
              >
                {index === 0 ? "Video" : "Back"}
              </button>
              <button
                type="button"
                disabled={leaving}
                onClick={() => (last ? leave() : setIndex(index + 1))}
                className={`flex-1 text-white hover:opacity-90 disabled:opacity-60 ${pill}`}
                style={{ backgroundColor: "var(--theme-color)" }}
              >
                {last ? "Go to my profile" : "Next"}
              </button>
            </div>
            <p className="mt-3 text-xs text-gray-500">This is a demo. Nothing you do here is saved.</p>
          </section>
        </main>
      )}
    </div>
  );
}

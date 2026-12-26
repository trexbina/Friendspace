"use client";

import React from "react";

/** Made-up people for the tutorial and for empty pages. Never saved. */
export const EXAMPLE_PEOPLE = {
  mia: { name: "Mia Santos", color: "#db2777" },
  leo: { name: "Leo Reyes", color: "#0f766e" },
  kai: { name: "Kai Tan", color: "#b45309" },
} as const;

export type ExamplePerson = keyof typeof EXAMPLE_PEOPLE;

export const EXAMPLE_ACTIVITY: Array<{ who: ExamplePerson; text: string; time: string }> = [
  { who: "mia", text: "liked your post.", time: "2m" },
  { who: "leo", text: "sent you a friend request.", time: "1h" },
  { who: "kai", text: "commented on your Share Space: \"Great idea!\"", time: "3h" },
];

export function ExampleAvatar({ who, size = 44 }: { who: ExamplePerson; size?: number }) {
  const { name, color } = EXAMPLE_PEOPLE[who];
  return (
    <span
      aria-hidden
      className="shrink-0 rounded-full flex items-center justify-center font-bold text-white"
      style={{ width: size, height: size, backgroundColor: color, fontSize: size * 0.36 }}
    >
      {name
        .split(" ")
        .map((part) => part[0])
        .join("")}
    </span>
  );
}

/** An empty page's message, with a dimmed example of what will be there. */
export function EmptyWithExample({
  title,
  hint,
  children,
}: {
  title: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <div className="px-4 py-10 text-center">
      <p className="text-lg font-bold text-gray-800">{title}</p>
      <p className="mt-1 text-sm text-gray-500">{hint}</p>
      <div className="relative max-w-[560px] mx-auto mt-7 rounded-2xl border-2 border-dashed border-gray-200 text-left">
        <span className="absolute -top-3 left-4 px-2.5 py-0.5 rounded-full bg-gray-700 text-white text-xs font-bold">
          Example
        </span>
        <div className="py-2 divide-y divide-gray-100 opacity-70">{children}</div>
      </div>
    </div>
  );
}

function ExampleRow({
  who,
  time,
  children,
}: {
  who: ExamplePerson;
  time?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <ExampleAvatar who={who} />
      <div className="flex-1 min-w-0">
        <div className="font-bold text-gray-900">{EXAMPLE_PEOPLE[who].name}</div>
        <div className="text-sm text-gray-600">{children}</div>
      </div>
      {time && <span className="text-xs text-gray-500">{time}</span>}
    </div>
  );
}

export function ExampleInbox() {
  return (
    <>
      <ExampleRow who="mia" time="2m">
        See you on Saturday!
      </ExampleRow>
      <ExampleRow who="leo" time="1h">
        Sent a photo
      </ExampleRow>
    </>
  );
}

export function ExampleActivity() {
  return (
    <>
      {EXAMPLE_ACTIVITY.map((a) => (
        <ExampleRow key={a.who} who={a.who} time={a.time}>
          {a.text}
        </ExampleRow>
      ))}
    </>
  );
}

export function ExampleFriends() {
  return (
    <>
      <ExampleRow who="mia">Online now</ExampleRow>
      <ExampleRow who="kai">Last seen today</ExampleRow>
    </>
  );
}

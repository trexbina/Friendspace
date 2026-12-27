"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowBigDown, ArrowBigUp } from "lucide-react";
import type { VoteValue } from "@/lib/threads";

/** Up and down arrows with the score. Pressing the same arrow again takes the vote back. */
export default function VoteButtons({
  url,
  score,
  myVote,
  signedIn,
  vertical = false,
}: {
  url: string;
  score: number;
  myVote: VoteValue;
  signedIn: boolean;
  vertical?: boolean;
}) {
  const router = useRouter();
  const [state, setState] = useState({ score, myVote });
  const [saving, setSaving] = useState(false);

  const vote = async (pressed: 1 | -1) => {
    if (!signedIn) return router.push("/");
    if (saving) return;
    const before = state;
    const value: VoteValue = before.myVote === pressed ? 0 : pressed;
    setState({ score: before.score - before.myVote + value, myVote: value });
    setSaving(true);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value }),
      });
      const data = await res.json();
      setState(data.success ? { score: data.score, myVote: data.myVote } : before);
    } catch {
      setState(before);
    } finally {
      setSaving(false);
    }
  };

  const arrow = (value: 1 | -1) => {
    const active = state.myVote === value;
    const Icon = value === 1 ? ArrowBigUp : ArrowBigDown;
    return (
      <button
        type="button"
        aria-label={value === 1 ? "Upvote" : "Downvote"}
        aria-pressed={active}
        onClick={() => vote(value)}
        className={`p-1.5 rounded-full cursor-pointer hover:bg-black/10 ${
          active ? (value === 1 ? "text-orange-600" : "text-indigo-600") : "text-gray-600"
        }`}
      >
        <Icon className={`w-5 h-5 ${active ? "fill-current" : ""}`} />
      </button>
    );
  };

  return (
    <div
      role="group"
      aria-label="Votes"
      className={`relative z-10 inline-flex items-center shrink-0 rounded-full bg-gray-100 ${
        vertical ? "flex-col" : ""
      }`}
    >
      {arrow(1)}
      <span
        className={`min-w-6 text-center text-sm font-bold tabular-nums ${
          state.myVote === 1
            ? "text-orange-700"
            : state.myVote === -1
            ? "text-indigo-700"
            : "text-gray-900"
        }`}
      >
        {state.score}
      </span>
      {arrow(-1)}
    </div>
  );
}

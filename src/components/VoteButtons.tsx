"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowBigDown, ArrowBigUp } from "lucide-react";
import { type ContentGroup, talkBlock } from "@/lib/groups";
import type { VoteCounts, VoteValue } from "@/lib/threads";

/** Up and down arrows, each with its own number. Pressing the same arrow again takes the vote back. */
export default function VoteButtons({
  url,
  votes,
  myVote,
  signedIn,
  group = null,
  vertical = false,
}: {
  url: string;
  votes: VoteCounts;
  myVote: VoteValue;
  signedIn: boolean;
  /** In a group only members can vote, if their role allows it. */
  group?: ContentGroup | null;
  vertical?: boolean;
}) {
  const router = useRouter();
  const [state, setState] = useState({ votes, myVote });
  const [saving, setSaving] = useState(false);
  const blocked = signedIn ? talkBlock(group) : null;

  const vote = async (pressed: 1 | -1) => {
    if (!signedIn) return router.push("/");
    if (blocked && group) {
      if (!group.isMember) router.push(`/groups/${group.id}`);
      return;
    }
    if (saving) return;
    const before = state;
    const value: VoteValue = before.myVote === pressed ? 0 : pressed;
    const change = (side: 1 | -1) => Number(value === side) - Number(before.myVote === side);
    setState({
      votes: { up: before.votes.up + change(1), down: before.votes.down + change(-1) },
      myVote: value,
    });
    setSaving(true);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value }),
      });
      const data = await res.json();
      setState(data.success ? { votes: data.votes, myVote: data.myVote } : before);
    } catch {
      setState(before);
    } finally {
      setSaving(false);
    }
  };

  const arrow = (value: 1 | -1) => {
    const active = state.myVote === value;
    const count = value === 1 ? state.votes.up : state.votes.down;
    const Icon = value === 1 ? ArrowBigUp : ArrowBigDown;
    return (
      <button
        type="button"
        aria-label={`${value === 1 ? "Upvote" : "Downvote"}, ${count} so far`}
        aria-pressed={active}
        aria-disabled={blocked !== null}
        title={blocked ?? undefined}
        onClick={() => vote(value)}
        className={`inline-flex items-center justify-center gap-0.5 rounded-full text-sm font-bold tabular-nums cursor-pointer ${
          value === 1
            ? "hover:bg-orange-100 hover:text-orange-700"
            : "hover:bg-indigo-100 hover:text-indigo-700"
        } ${
          vertical ? "flex-col min-w-10 px-1.5 py-1.5" : "min-w-12 h-8 px-2"
        } ${active ? (value === 1 ? "bg-orange-100 text-orange-700" : "bg-indigo-100 text-indigo-700") : "text-gray-700"}`}
      >
        <Icon className={`w-5 h-5 ${active ? "fill-current" : ""}`} />
        {count}
      </button>
    );
  };

  return (
    <div
      role="group"
      aria-label="Votes"
      className={`relative z-10 inline-flex items-center shrink-0 bg-gray-100 ${
        vertical ? "flex-col gap-0.5 rounded-2xl" : "rounded-full"
      }`}
    >
      {arrow(1)}
      <span aria-hidden className={vertical ? "h-px w-6 bg-gray-300" : "w-px h-5 bg-gray-300"} />
      {arrow(-1)}
    </div>
  );
}

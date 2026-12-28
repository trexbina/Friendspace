"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Boxes, Clock, Globe, Lock, Plus, Search } from "lucide-react";
import { type GroupSummary, isGroupManager } from "@/lib/groups";
import { changeMembership, uploadGroupCover } from "@/lib/groups-client";
import { PickImageButton } from "./GroupCover";

/** One group. Joining, asking and answering an invite work right here. */
function GroupCard({
  group,
  signedIn,
  onChange,
}: {
  group: GroupSummary;
  signedIn: boolean;
  onChange: (group: GroupSummary) => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const Icon = group.isPrivate ? Lock : Globe;
  const status = group.my?.status;

  const run = async (work: () => Promise<GroupSummary>) => {
    setBusy(true);
    setError("");
    try {
      onChange(await work());
    } catch (err) {
      setError((err instanceof Error && err.message) || "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  const button = (label: string, action: "join" | "leave") => (
    <button
      type="button"
      disabled={busy}
      onClick={() =>
        signedIn ? run(() => changeMembership(group.id, action)) : router.push("/")
      }
      className={`relative z-10 h-9 px-4 rounded-full text-sm font-bold cursor-pointer disabled:opacity-60 ${
        action === "join"
          ? "text-white hover:opacity-90"
          : "bg-gray-100 text-gray-800 hover:bg-gray-200"
      }`}
      style={action === "join" ? { backgroundColor: "var(--theme-color)" } : undefined}
    >
      {label}
    </button>
  );

  return (
    <li className="relative flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm hover:border-gray-400 transition-colors">
      <div className="h-32 flex items-center justify-center bg-gray-100">
        {group.coverImage ? (
          <img
            src={group.coverImage}
            alt=""
            className="w-full h-full object-cover"
            style={{ objectPosition: `50% ${group.coverPosition}%` }}
          />
        ) : isGroupManager(group.my) ? (
          <div className="relative z-10">
            <PickImageButton
              label={busy ? "Uploading..." : "Add image"}
              disabled={busy}
              onPick={(file) => run(() => uploadGroupCover(group.id, file))}
            />
          </div>
        ) : (
          <Boxes className="w-9 h-9 text-gray-400" />
        )}
      </div>
      <div className="flex-1 flex flex-col p-5">
        <h3 className="text-lg font-bold leading-snug text-gray-900 line-clamp-2 break-words">
          {/* Covers the card, so pressing anywhere opens the group. */}
          <Link href={`/groups/${group.id}`} className="after:absolute after:inset-0">
            {group.name}
          </Link>
        </h3>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-gray-600">
          <span className="inline-flex items-center gap-1.5">
            <Icon className="w-4 h-4" /> {group.isPrivate ? "Private" : "Public"}
          </span>
          <span>
            {group.membersCount} {group.membersCount === 1 ? "member" : "members"}
          </span>
        </p>
        {group.description && (
          <p className="mt-2 text-sm leading-6 text-gray-600 line-clamp-2 break-words">
            {group.description}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-2 text-sm font-medium text-red-700">
            {error}
          </p>
        )}
        {status !== "active" && (
          <div className="mt-auto pt-4 flex flex-wrap items-center gap-2">
            {status === "invited" ? (
              <>
                {button("Accept invite", "join")}
                {button("Decline", "leave")}
              </>
            ) : status === "requested" ? (
              <>
                <span className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-amber-100 text-sm font-bold text-amber-900">
                  <Clock className="w-4 h-4" /> Pending
                </span>
                {button("Take back", "leave")}
              </>
            ) : (
              button(!signedIn ? "Log in to join" : group.isPrivate ? "Ask to join" : "Join", "join")
            )}
          </div>
        )}
      </div>
    </li>
  );
}

export default function GroupsList({ signedIn }: { signedIn: boolean }) {
  const [query, setQuery] = useState("");
  const [groups, setGroups] = useState<GroupSummary[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/groups?q=${encodeURIComponent(query.trim())}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!data.success) throw new Error();
        if (!active) return;
        setGroups(data.groups);
        setError("");
      } catch {
        if (active) setError("Could not load groups. Please try again.");
      }
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  const newGroup = (
    <Link
      href={signedIn ? "/groups/new" : "/"}
      className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full text-white font-bold text-sm shadow-md hover:opacity-90 shrink-0"
      style={{ backgroundColor: "var(--theme-color)" }}
    >
      {signedIn && <Plus className="w-4 h-4" />}
      {signedIn ? "New group" : "Log in to join"}
    </Link>
  );
  const list = (title: string, items: GroupSummary[]) =>
    items.length > 0 && (
      <section className="mt-8" aria-label={title}>
        <h2 className="mb-3 text-xl font-bold text-gray-900">{title}</h2>
        <ul className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
          {items.map((g) => (
            <GroupCard
              key={g.id}
              group={g}
              signedIn={signedIn}
              onChange={(next) =>
                setGroups((prev) => (prev ?? []).map((p) => (p.id === next.id ? next : p)))
              }
            />
          ))}
        </ul>
      </section>
    );

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-8 py-8 pb-16">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-5">
        <div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-gray-900">Groups</h1>
          <p className="mt-2 text-base text-gray-600">
            Share ideas and talk with the people you choose.
          </p>
        </div>
        {newGroup}
      </header>
      <div className="relative mt-7">
        <Search className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          aria-label="Search groups"
          placeholder="Search groups to join"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full h-12 pl-12 pr-4 rounded-full border border-gray-200 bg-white text-base text-gray-900 shadow-sm outline-none focus:border-[var(--theme-color)]"
        />
      </div>
      {error && (
        <p role="alert" className="mt-5 text-sm font-medium text-red-600">
          {error}
        </p>
      )}
      {!groups && !error && (
        <div className="mt-8 grid sm:grid-cols-2 xl:grid-cols-3 gap-5" aria-label="Loading">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-[210px] rounded-2xl bg-gray-200/70 animate-pulse" />
          ))}
        </div>
      )}
      {groups?.length === 0 && (
        <div className="mt-8 fs-card rounded-3xl px-6 py-14 text-center">
          <h2 className="text-xl font-bold text-gray-900">
            {query.trim() ? "No groups found" : "Start the first group"}
          </h2>
          <p className="mt-2 mb-6 text-sm text-gray-600">
            {query.trim()
              ? "Try another name."
              : "Make one for your team, your class or your friends."}
          </p>
          {!query.trim() && newGroup}
        </div>
      )}
      {groups && (
        <>
          {list("Invites for you", groups.filter((g) => g.my?.status === "invited"))}
          {list("Your groups", groups.filter((g) => g.my?.status === "active"))}
          {list("Waiting for approval", groups.filter((g) => g.my?.status === "requested"))}
          {list("Find a group", groups.filter((g) => !g.my))}
        </>
      )}
    </div>
  );
}

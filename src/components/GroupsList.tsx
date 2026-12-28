"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Globe, Lock, Plus, Search } from "lucide-react";
import type { GroupSummary } from "@/lib/groups";
import { getBannerGradientCss } from "@/lib/sharespace";

const STATUS = { active: "Joined", invited: "You are invited", requested: "Waiting for approval" };

function GroupCard({ group }: { group: GroupSummary }) {
  const Icon = group.isPrivate ? Lock : Globe;
  return (
    <li className="relative flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm hover:border-gray-400 transition-colors">
      <div className="h-20" style={{ background: getBannerGradientCss(group.coverPreset) }} />
      <div className="flex-1 flex flex-col p-5">
        <h3 className="text-lg font-bold leading-snug text-gray-900 line-clamp-2 break-words">
          {/* Covers the card, so pressing anywhere opens the group. */}
          <Link href={`/groups/${group.id}`} className="after:absolute after:inset-0">
            {group.name}
          </Link>
        </h3>
        {group.description && (
          <p className="mt-1.5 text-sm leading-6 text-gray-600 line-clamp-2 break-words">
            {group.description}
          </p>
        )}
        <div className="mt-auto pt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-gray-600">
          <span className="inline-flex items-center gap-1.5">
            <Icon className="w-4 h-4" /> {group.isPrivate ? "Private" : "Public"}
          </span>
          <span>
            {group.membersCount} {group.membersCount === 1 ? "member" : "members"}
          </span>
          {group.my && (
            <span
              className={`ml-auto px-2.5 py-0.5 rounded-full text-xs font-bold ${
                group.my.status === "active"
                  ? "bg-gray-100 text-gray-700"
                  : "bg-amber-100 text-amber-900"
              }`}
            >
              {STATUS[group.my.status]}
            </span>
          )}
        </div>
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
            <GroupCard key={g.id} group={g} />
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
          placeholder="Search groups"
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
          {list("Your groups", groups.filter((g) => g.my))}
          {list("Find a group", groups.filter((g) => !g.my))}
        </>
      )}
    </div>
  );
}

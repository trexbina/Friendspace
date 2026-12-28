"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Boxes, Check, Clock, LogIn, Plus, Search, UserPlus, Users } from "lucide-react";
import type { GroupSummary } from "@/lib/groups";
import { changeMembership, uploadGroupCover } from "@/lib/groups-client";
import { groupPrivacy, PageTitle, PRIVACY, PrivacyBadge } from "./Badges";
import { PickImageButton } from "./GroupCover";

/** One group. Joining, asking and answering an invite work right here. */
function GroupCard({
  group,
  signedIn,
  showJoined,
  onChange,
}: {
  group: GroupSummary;
  signedIn: boolean;
  showJoined: boolean;
  onChange: (group: GroupSummary) => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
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
  const button = (label: string, action: "join" | "leave", Icon?: typeof UserPlus) => (
    <button
      type="button"
      disabled={busy}
      onClick={() =>
        signedIn ? run(() => changeMembership(group.id, action)) : router.push("/")
      }
      className={`relative z-10 inline-flex items-center gap-1.5 h-9 px-4 rounded-full text-sm font-bold cursor-pointer disabled:opacity-60 ${
        action === "join"
          ? "text-white hover:opacity-90"
          : "bg-gray-100 text-gray-800 hover:bg-gray-200"
      }`}
      style={action === "join" ? { backgroundColor: "var(--theme-color)" } : undefined}
    >
      {Icon && <Icon className="w-4 h-4" />}
      {label}
    </button>
  );

  return (
    <li className="relative flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm hover:border-gray-300 hover:shadow-lg motion-safe:hover:-translate-y-0.5 transition duration-200">
      <div
        className="h-36 flex items-center justify-center"
        style={{
          backgroundImage:
            "linear-gradient(135deg, color-mix(in srgb, var(--theme-color) 9%, white), color-mix(in srgb, var(--theme-color) 26%, white))",
        }}
      >
        {group.coverImage ? (
          <img
            src={group.coverImage}
            alt=""
            className="w-full h-full object-cover"
            style={{ objectPosition: `50% ${group.coverPosition}%` }}
          />
        ) : group.my?.can.includes("settings") ? (
          <div className="relative z-10">
            <PickImageButton
              label={busy ? "Uploading..." : "Add image"}
              disabled={busy}
              onPick={(file) => run(() => uploadGroupCover(group.id, file))}
            />
          </div>
        ) : (
          <Boxes className="w-10 h-10 text-[var(--theme-color)] opacity-70" />
        )}
      </div>
      <div className="flex-1 flex flex-col p-5">
        <h3 className="text-lg font-bold leading-snug text-gray-900 line-clamp-2 break-words">
          {/* Covers the card, so pressing anywhere opens the group. */}
          <Link href={`/groups/${group.id}`} className="after:absolute after:inset-0">
            {group.name}
          </Link>
        </h3>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-gray-600">
          <PrivacyBadge privacy={groupPrivacy(group)}>
            {group.isPrivate ? "Private" : "Public"}
          </PrivacyBadge>
          <span className="inline-flex items-center gap-1.5">
            <Users className="w-4 h-4" />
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
        {status === "active" && showJoined && (
          <p className="mt-auto pt-4 inline-flex items-center gap-1.5 text-sm font-bold text-gray-700">
            <Check className="w-4 h-4" /> Joined
          </p>
        )}
        {status !== "active" && (
          <div className="mt-auto pt-4 flex flex-wrap items-center gap-2">
            {status === "invited" ? (
              <>
                {button("Accept invite", "join", Check)}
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
              button(
                !signedIn ? "Log in to join" : group.isPrivate ? "Ask to join" : "Join",
                "join",
                signedIn ? UserPlus : LogIn
              )
            )}
          </div>
        )}
      </div>
    </li>
  );
}

const TYPES = [
  { value: "", label: "All" },
  { value: "public", label: "Public" },
  { value: "private", label: "Private" },
] as const;

const BLUE_BUTTON =
  "inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full text-white font-bold text-sm shadow-md hover:opacity-90 shrink-0";
const WHITE_BUTTON =
  "inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full border border-gray-300 bg-white text-gray-900 font-bold text-sm hover:border-gray-500 shrink-0";

/** The groups the viewer is in or waits for, or with "find" all groups, to join one. */
export default function GroupsList({ signedIn, find }: { signedIn: boolean; find: boolean }) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState<(typeof TYPES)[number]["value"]>("");
  const [groups, setGroups] = useState<GroupSummary[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams(find ? { q: query.trim(), type } : { mine: "1" });
        const res = await fetch(`/api/groups?${params}`, { cache: "no-store" });
        const data = await res.json();
        if (!data.success) throw new Error();
        if (!active) return;
        const found: GroupSummary[] = data.groups;
        // The ones that can still be joined come first.
        const joined = (g: GroupSummary) => Number(g.my?.status === "active");
        setGroups(find ? found.sort((a, b) => joined(a) - joined(b)) : found);
        setError("");
      } catch {
        if (active) setError("Could not load groups. Please try again.");
      }
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, type, find]);

  const findButton = (
    <Link href="/groups/find" className={WHITE_BUTTON}>
      <Search className="w-4 h-4" /> Find groups
    </Link>
  );
  const mainButton = (
    <Link
      href={signedIn ? "/groups/new" : "/"}
      className={BLUE_BUTTON}
      style={{ backgroundColor: "var(--theme-color)" }}
    >
      {signedIn && <Plus className="w-4 h-4" />}
      {signedIn ? "New group" : "Log in to join"}
    </Link>
  );
  const cards = (items: GroupSummary[]) => (
    <ul className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
      {items.map((g) => (
        <GroupCard
          key={g.id}
          group={g}
          signedIn={signedIn}
          showJoined={find}
          onChange={(next) =>
            setGroups((prev) => (prev ?? []).map((p) => (p.id === next.id ? next : p)))
          }
        />
      ))}
    </ul>
  );
  const list = (title: string, items: GroupSummary[]) =>
    items.length > 0 && (
      <section className="mt-8" aria-label={title}>
        <h2 className="mb-3 text-xl font-bold text-gray-900">{title}</h2>
        {cards(items)}
      </section>
    );
  // Declining an invite or taking back a request takes the group off the own list.
  const shown = groups?.filter((g) => find || g.my);

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-8 py-8 pb-16">
      {find && signedIn && (
        <Link
          href="/groups"
          className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-gray-700 hover:text-gray-900"
        >
          <ArrowLeft className="w-4 h-4" /> Your groups
        </Link>
      )}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-5">
        <PageTitle icon={find ? Search : Boxes} title={find ? "Find groups" : "Groups"}>
          {find
            ? "Anyone can join a public group. A private group has to say yes first."
            : "Groups you joined or asked to join."}
        </PageTitle>
        {find ? (
          !signedIn && mainButton
        ) : (
          <div className="flex flex-wrap gap-3 max-sm:*:flex-1">
            {findButton}
            {mainButton}
          </div>
        )}
      </header>
      {find && (
        <div className="mt-7 mb-6 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Search groups"
              placeholder="Search groups by name"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full h-12 pl-12 pr-4 rounded-full border border-gray-200 bg-white text-base text-gray-900 shadow-sm outline-none focus:border-[var(--theme-color)]"
            />
          </div>
          <div role="group" aria-label="Kind of group" className="flex gap-2">
            {TYPES.map((t) => {
              const kind = t.value ? PRIVACY[t.value] : null;
              return (
              <button
                key={t.value}
                type="button"
                aria-pressed={type === t.value}
                onClick={() => setType(t.value)}
                className={`inline-flex items-center gap-1.5 h-10 px-5 rounded-full border text-sm font-bold cursor-pointer ${
                  type === t.value
                    ? "border-gray-900 bg-gray-900 text-white"
                    : `border-gray-300 bg-white hover:border-gray-500 ${kind?.text ?? "text-gray-800"}`
                }`}
              >
                {kind && <kind.Icon className="w-4 h-4" />}
                {t.label}
              </button>
              );
            })}
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-5 text-sm font-medium text-red-600">
          {error}
        </p>
      )}
      {!shown && !error && (
        <div className="mt-8 grid sm:grid-cols-2 xl:grid-cols-3 gap-5" aria-label="Loading">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-[290px] rounded-2xl bg-gray-200/70 animate-pulse" />
          ))}
        </div>
      )}
      {shown?.length === 0 && (
        <div className="mt-8 fs-card rounded-3xl px-6 py-14 text-center">
          <Boxes className="w-10 h-10 mx-auto mb-3 text-[var(--theme-color)]" />
          <h2 className="text-xl font-bold text-gray-900">
            {find ? "No groups found" : "You are not in a group yet"}
          </h2>
          <p className="mt-2 text-sm text-gray-600">
            {!find
              ? "Find one to join, or make your own."
              : query.trim()
                ? "Try another name."
                : "There are no groups here yet."}
          </p>
          {!find && <div className="mt-6 flex justify-center">{findButton}</div>}
        </div>
      )}
      {shown &&
        (find ? (
          cards(shown)
        ) : (
          <>
            {list("Invites for you", shown.filter((g) => g.my?.status === "invited"))}
            {list("Your groups", shown.filter((g) => g.my?.status === "active"))}
            {list("Waiting for approval", shown.filter((g) => g.my?.status === "requested"))}
          </>
        ))}
    </div>
  );
}

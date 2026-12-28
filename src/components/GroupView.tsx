"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Globe, Lock, Share2, UserPlus } from "lucide-react";
import { type ContentGroup, type GroupDetail, isGroupManager } from "@/lib/groups";
import { getBannerGradientCss } from "@/lib/sharespace";
import GroupForm from "./GroupForm";
import GroupMembers from "./GroupMembers";
import ShareSpaceFeedClient from "./ShareSpaceFeedClient";
import ThreadsFeed from "./ThreadsFeed";

type Tab = "threads" | "spaces" | "members" | "settings";

export default function GroupView({
  initial,
  initialTab,
  viewer,
}: {
  initial: GroupDetail;
  initialTab: string | null;
  viewer: { id: number; role: string } | null;
}) {
  const router = useRouter();
  const [group, setGroup] = useState(initial);
  const [chosen, setChosen] = useState(initialTab);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState<"leave" | "delete" | null>(null);
  const [error, setError] = useState("");

  const { my } = group;
  const isMember = my?.status === "active";
  const canManage = isGroupManager(my);
  const canDelete = my?.role === "owner" || viewer?.role === "admin";
  const inside: ContentGroup = {
    id: group.id,
    name: group.name,
    isPrivate: group.isPrivate,
    canPost: isMember,
    canManage,
  };
  const tabs: Array<{ id: Tab; label: string }> = [
    ...(group.hasThreads ? [{ id: "threads" as const, label: "Threads" }] : []),
    ...(group.hasSpaces ? [{ id: "spaces" as const, label: "Share Spaces" }] : []),
    { id: "members", label: "Members" },
    ...(canManage || canDelete ? [{ id: "settings" as const, label: "Settings" }] : []),
  ];
  const tab = tabs.find((t) => t.id === chosen)?.id ?? tabs[0].id;

  const openTab = (id: Tab) => {
    setChosen(id);
    // So Back from a thread, and a refresh, return to the same tab.
    window.history.replaceState(null, "", `/groups/${group.id}?tab=${id}`);
  };

  const run = async (work: () => Promise<Response>, then: (data: { group: GroupDetail }) => void) => {
    setBusy(true);
    setError("");
    try {
      const data = await (await work()).json();
      if (!data.success) throw new Error(data.error);
      then(data);
    } catch (err) {
      setError((err instanceof Error && err.message) || "Something went wrong. Please try again.");
    } finally {
      setConfirming(null);
      setBusy(false);
    }
  };
  const membership = (action: "join" | "leave") => {
    if (!viewer) return router.push("/");
    run(
      () =>
        fetch(`/api/groups/${group.id}/members`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        }),
      (data) => setGroup(data.group)
    );
  };
  const remove = () =>
    run(
      () => fetch(`/api/groups/${group.id}`, { method: "DELETE" }),
      () => router.push("/groups")
    );
  const share = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/groups/${group.id}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy the link. Copy it from the address bar.");
    }
  };

  const pill =
    "inline-flex items-center gap-2 h-10 px-5 rounded-full bg-gray-100 text-sm font-semibold text-gray-800 hover:bg-gray-200 cursor-pointer disabled:opacity-60";
  const main =
    "inline-flex items-center gap-2 h-10 px-6 rounded-full text-sm font-bold text-white shadow-md hover:opacity-90 cursor-pointer disabled:opacity-60";
  const theme = { backgroundColor: "var(--theme-color)" };
  const button = (label: string, onClick: () => void, className = pill) => (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      className={className}
      style={className === main ? theme : undefined}
    >
      {label}
    </button>
  );

  return (
    <div className="max-w-[1600px] mx-auto px-3 sm:px-8 py-6 pb-16">
      <Link
        href="/groups"
        className="inline-flex items-center gap-1.5 mb-4 text-sm font-semibold text-gray-700 hover:text-gray-900"
      >
        <ArrowLeft className="w-4 h-4" /> All groups
      </Link>

      <header className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm">
        <div className="h-24 sm:h-36" style={{ background: getBannerGradientCss(group.coverPreset) }} />
        <div className="p-5 sm:p-8">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
            <div className="min-w-0">
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-gray-900 break-words">
                {group.name}
              </h1>
              <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold text-gray-600">
                <span className="inline-flex items-center gap-1.5">
                  {group.isPrivate ? <Lock className="w-4 h-4" /> : <Globe className="w-4 h-4" />}
                  {group.isPrivate ? "Private group" : "Public group"}
                </span>
                <span>
                  {group.membersCount} {group.membersCount === 1 ? "member" : "members"}
                </span>
              </p>
              {group.description && (
                <p className="mt-3 max-w-[800px] text-base leading-7 text-gray-700 whitespace-pre-wrap break-words">
                  {group.description}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {!viewer && button("Log in to join", () => router.push("/"), main)}
              {viewer && !my && button(group.isPrivate ? "Ask to join" : "Join group", () => membership("join"), main)}
              {my?.status === "invited" && (
                <>
                  {button("Accept invite", () => membership("join"), main)}
                  {button("Decline", () => membership("leave"))}
                </>
              )}
              {my?.status === "requested" && button("Take back request", () => membership("leave"))}
              {canManage && (
                <button type="button" onClick={() => openTab("members")} className={main} style={theme}>
                  <UserPlus className="w-4 h-4" /> Invite
                </button>
              )}
              <button type="button" onClick={share} className={pill}>
                {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
                {copied ? "Link copied" : "Copy link"}
              </button>
              {isMember &&
                my.role !== "owner" &&
                (confirming === "leave" ? (
                  <>
                    {button("Yes, leave", () => membership("leave"), `${pill} bg-red-600! text-white!`)}
                    {button("Stay", () => setConfirming(null))}
                  </>
                ) : (
                  button("Leave", () => setConfirming("leave"))
                ))}
            </div>
          </div>
          {my?.status === "requested" && (
            <p role="status" className="mt-4 text-sm text-gray-700">
              You asked to join. We will tell you in Activity when an admin says yes.
            </p>
          )}
          {error && (
            <p role="alert" className="mt-4 text-sm font-medium text-red-700">
              {error}
            </p>
          )}
        </div>
        {group.canRead && (
          <nav
            aria-label="Group sections"
            className="flex gap-1 px-3 sm:px-6 border-t border-gray-200 overflow-x-auto"
          >
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-current={tab === t.id ? "page" : undefined}
                onClick={() => openTab(t.id)}
                className={`shrink-0 inline-flex items-center gap-1.5 h-12 px-3 sm:px-4 border-b-[3px] text-sm font-bold cursor-pointer ${
                  tab === t.id
                    ? "border-[var(--theme-color)] text-gray-900"
                    : "border-transparent text-gray-600 hover:text-gray-900"
                }`}
              >
                {t.label}
                {t.id === "members" && group.requestsCount > 0 && (
                  <span className="min-w-5 h-5 px-1.5 rounded-full bg-[#d32f23] text-xs leading-5 text-white">
                    {group.requestsCount}
                  </span>
                )}
              </button>
            ))}
          </nav>
        )}
      </header>

      <div className="mt-6">
        {!group.canRead ? (
          <div className="fs-card rounded-3xl px-6 py-14 text-center">
            <Lock className="w-8 h-8 mx-auto text-gray-500" />
            <h2 className="mt-3 text-xl font-bold text-gray-900">This group is private</h2>
            <p className="mt-2 text-base text-gray-600">Only members can see what is inside.</p>
          </div>
        ) : tab === "threads" ? (
          <ThreadsFeed group={inside} signedIn={viewer !== null} />
        ) : tab === "spaces" ? (
          <ShareSpaceFeedClient group={inside} currentUserId={viewer?.id ?? null} />
        ) : tab === "members" ? (
          <GroupMembers group={group} viewerId={viewer?.id ?? null} onChange={setGroup} />
        ) : (
          <div className="max-w-[760px] space-y-6">
            {canManage && (
              <GroupForm
                groupId={group.id}
                initial={group}
                onSaved={() => {
                  // The page reads the group again, with its new tabs.
                  window.location.assign(`/groups/${group.id}`);
                }}
              />
            )}
            {canDelete && (
              <section className="p-5 sm:p-8 rounded-3xl border border-red-200 bg-white">
                <h2 className="text-lg font-bold text-gray-900">Delete group</h2>
                <p className="mt-1 mb-4 text-sm text-gray-700">
                  This deletes the group with all its threads, Share Spaces and files. It cannot be undone.
                </p>
                <div className="flex flex-wrap gap-2">
                  {confirming === "delete" ? (
                    <>
                      {button("Yes, delete everything", remove, `${pill} bg-red-600! text-white!`)}
                      {button("Keep group", () => setConfirming(null))}
                    </>
                  ) : (
                    button("Delete group", () => setConfirming("delete"))
                  )}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

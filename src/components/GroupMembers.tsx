"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Search, UserPlus } from "lucide-react";
import {
  type GroupDetail,
  type GroupMemberItem,
  isStaff,
  rolePermissions,
} from "@/lib/groups";

interface Person {
  id: number;
  fullName: string;
  avatarUrl: string;
}

const PILL =
  "h-9 px-4 rounded-full bg-gray-100 text-sm font-semibold text-gray-800 hover:bg-gray-200 cursor-pointer disabled:opacity-60";
const MAIN = "h-9 px-4 rounded-full text-sm font-bold text-white hover:opacity-90 cursor-pointer disabled:opacity-60";

export default function GroupMembers({
  group,
  viewerId,
  onChange,
}: {
  group: GroupDetail;
  viewerId: number | null;
  onChange: (group: GroupDetail) => void;
}) {
  const [members, setMembers] = useState<GroupMemberItem[] | null>(null);
  const [query, setQuery] = useState("");
  const [people, setPeople] = useState<Person[]>([]);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [error, setError] = useState("");
  const canManage = group.my?.can.includes("members") ?? false;
  const isOwner = group.my?.role === "owner";
  const url = `/api/groups/${group.id}/members`;

  const load = useCallback(async () => {
    try {
      const data = await (await fetch(url, { cache: "no-store" })).json();
      if (!data.success) throw new Error();
      setMembers(data.members);
    } catch {
      setError("Could not load the members. Please refresh the page.");
    }
  }, [url]);
  useEffect(() => {
    load();
  }, [load]);

  // With no words typed yet, friends are the likely people to invite.
  useEffect(() => {
    if (!canManage) return;
    let active = true;
    const timer = setTimeout(async () => {
      const q = query.trim();
      try {
        const res = await fetch(
          q ? `/api/friends?action=search&q=${encodeURIComponent(q)}` : "/api/friends?action=friends",
          { cache: "no-store" }
        );
        const data = await res.json();
        if (active) setPeople(data.users ?? data.friends ?? []);
      } catch {
        // Typing again tries again.
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, canManage]);

  const act = async (action: string, userId: number, role?: string) => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, userId, role }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      onChange(data.group);
      await load();
    } catch (err) {
      setError((err instanceof Error && err.message) || "Something went wrong. Please try again.");
    } finally {
      setConfirming(null);
      setBusy(false);
    }
  };

  const profile = (id: number) => (viewerId === null ? "/" : `/profile/${id}`);
  const person = (p: Person, extra: React.ReactNode, note?: string) => (
    <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
      {/* The name next to it is the same link for the keyboard and screen readers. */}
      <Link href={profile(p.id)} tabIndex={-1} aria-hidden>
        <img
          src={p.avatarUrl}
          alt=""
          className="w-11 h-11 rounded-full object-cover hover:opacity-85 transition-opacity"
        />
      </Link>
      <div className="flex-1 min-w-[120px]">
        <Link
          href={profile(p.id)}
          className="font-bold text-gray-900 hover:underline break-words"
        >
          {p.fullName}
        </Link>
        {note && <div className="text-sm text-gray-600">{note}</div>}
      </div>
      <div className="flex flex-wrap gap-2">{extra}</div>
    </li>
  );
  /** Asks once more before it happens. */
  const confirmButton = (key: string, label: string, sure: string, run: () => void) =>
    confirming === key ? (
      <>
        <button type="button" disabled={busy} onClick={run} className={`${MAIN} bg-red-600`}>
          {sure}
        </button>
        <button type="button" disabled={busy} onClick={() => setConfirming(null)} className={PILL}>
          Cancel
        </button>
      </>
    ) : (
      <button type="button" disabled={busy} onClick={() => setConfirming(key)} className={PILL}>
        {label}
      </button>
    );
  const theme = { backgroundColor: "var(--theme-color)" };
  const card = "p-5 sm:p-7 rounded-3xl border border-gray-200 bg-white shadow-sm";

  const active = members?.filter((m) => m.status === "active") ?? [];
  const requests = members?.filter((m) => m.status === "requested") ?? [];
  const invited = members?.filter((m) => m.status === "invited") ?? [];
  const canInvite = people.filter((p) => !members?.some((m) => m.id === p.id)).slice(0, 8);

  return (
    <div className="max-w-[900px] space-y-5">
      {error && (
        <p role="alert" className="px-4 py-2.5 rounded-xl bg-red-50 text-sm font-medium text-red-700">
          {error}
        </p>
      )}

      {requests.length > 0 && (
        <section aria-label="Requests" className={card}>
          <h2 className="text-lg font-bold text-gray-900">Asking to join ({requests.length})</h2>
          <ul className="mt-2 divide-y divide-gray-100">
            {requests.map((m) =>
              person(
                m,
                <>
                  <button type="button" disabled={busy} onClick={() => act("approve", m.id)} className={MAIN} style={theme}>
                    Approve
                  </button>
                  <button type="button" disabled={busy} onClick={() => act("remove", m.id)} className={PILL}>
                    Decline
                  </button>
                </>
              )
            )}
          </ul>
        </section>
      )}

      {canManage && (
        <section aria-label="Invite people" className={card}>
          <h2 className="text-lg font-bold text-gray-900">Invite people</h2>
          <div className="relative mt-3">
            <Search className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Find people to invite"
              placeholder="Type a name"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full h-11 pl-12 pr-4 rounded-full border border-gray-300 bg-white text-base text-gray-900 outline-none focus:border-[var(--theme-color)]"
            />
          </div>
          {members && canInvite.length > 0 && (
            <ul className="mt-2 divide-y divide-gray-100">
              {canInvite.map((p) =>
                person(
                  p,
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => act("invite", p.id)}
                    className={`${MAIN} inline-flex items-center gap-1.5`}
                    style={theme}
                  >
                    <UserPlus className="w-4 h-4" /> Invite
                  </button>
                )
              )}
            </ul>
          )}
          {members && canInvite.length === 0 && (
            <p className="mt-3 text-sm text-gray-600">
              {query.trim() ? "No one else found." : "Type a name to find someone."}
            </p>
          )}
        </section>
      )}

      {invited.length > 0 && (
        <section aria-label="Invited" className={card}>
          <h2 className="text-lg font-bold text-gray-900">Invited ({invited.length})</h2>
          <ul className="mt-2 divide-y divide-gray-100">
            {invited.map((m) =>
              person(
                m,
                <button type="button" disabled={busy} onClick={() => act("remove", m.id)} className={PILL}>
                  Take back
                </button>,
                "Has not answered yet"
              )
            )}
          </ul>
        </section>
      )}

      <section aria-label="Members" className={card}>
        <h2 className="text-lg font-bold text-gray-900">
          {members ? `Members (${group.membersCount})` : "Members"}
        </h2>
        {isOwner && (
          <p className="mt-1 text-sm text-gray-600">
            {active.length > 1
              ? "Pick a role for each person. What a role can do is in Settings."
              : "When someone joins, you can pick their role here. What a role can do is in Settings."}
          </p>
        )}
        {!members && !error && <p className="mt-3 text-sm text-gray-600">Loading members...</p>}
        <ul className="mt-2 divide-y divide-gray-100">
          {active.map((m) =>
            person(
              m,
              m.id !== viewerId && (
                <>
                  {isOwner && (
                    <select
                      aria-label={`Role of ${m.fullName}`}
                      disabled={busy}
                      value={m.role}
                      onChange={(e) => act("role", m.id, e.target.value)}
                      className="h-9 px-3 rounded-full border border-gray-300 bg-white text-sm font-semibold text-gray-800 cursor-pointer"
                    >
                      {group.roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  )}
                  {isOwner &&
                    m.role === "admin" &&
                    confirmButton(`owner-${m.id}`, "Make owner", "Yes, give the group away", () =>
                      act("role", m.id, "owner")
                    )}
                  {canManage &&
                    m.role !== "owner" &&
                    (isOwner || !isStaff(rolePermissions(group.roles, m.role))) &&
                    confirmButton(`remove-${m.id}`, "Remove", "Yes, remove", () => act("remove", m.id))}
                </>
              ),
              m.role === "owner" ? "Owner" : group.roles.find((r) => r.id === m.role)?.name
            )
          )}
        </ul>
      </section>
    </div>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Search, UserCheck, UserMinus, UserPlus } from "lucide-react";
import { EmptyWithExample, ExampleFriends } from "./Examples";

interface FriendItem {
  id: number;
  fullName: string;
  email: string;
  avatarUrl: string;
  isOnline: boolean;
}

interface RequestItem {
  requestId: number;
  senderId: number;
  fullName: string;
  email: string;
  avatarUrl: string;
}

interface SearchItem {
  id: number;
  fullName: string;
  email: string;
  avatarUrl: string;
  isOnline: boolean;
  relationship: "friends" | "request_sent" | "request_received" | "none";
}

export default function FriendsClient() {
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<SearchItem[]>([]);
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [friends, setFriends] = useState<FriendItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    try {
      const [frRes, reqRes] = await Promise.all([
        fetch("/api/friends?action=friends", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/friends?action=requests", { cache: "no-store" }).then((r) => r.json()),
      ]);
      if (frRes.success) setFriends(frRes.friends || []);
      if (reqRes.success) setRequests(reqRes.requests || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const q = search.trim();
    if (!q) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      const res = await fetch(`/api/friends?action=search&q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (data.success) setResults(data.users || []);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const performAction = async (
    type: "send_request" | "cancel_request" | "accept" | "decline" | "unfriend",
    userId: number
  ) => {
    const res = await fetch("/api/friends", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, userId }),
    });
    const data = await res.json();
    if (!data.success) {
      alert(data.error || "Action failed.");
      return;
    }
    await loadData();
    if (search.trim()) {
      const sRes = await fetch(
        `/api/friends?action=search&q=${encodeURIComponent(search.trim())}`
      );
      const sData = await sRes.json();
      if (sData.success) setResults(sData.users || []);
    }
  };

  return (
    <div className="max-w-[740px] mx-auto px-4 py-12">
      <div className="bg-white rounded-[16px] shadow-2xl p-8 sm:p-10 space-y-10">
        {/* Find Friends */}
        <section>
          <h1
            className="text-3xl font-bold mb-4"
            style={{ color: "var(--theme-color)" }}
          >
            Find Friends
          </h1>
          <div className="relative">
            <Search className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search people by name or email..."
              className="w-full pl-11 pr-4 py-3 rounded-full border-2 border-gray-200 outline-none text-sm focus:border-[var(--theme-color)] transition"
            />
          </div>

          {search.trim() && (
            <div className="mt-4 space-y-3">
              {results.length === 0 ? (
                <p className="text-sm text-gray-500">No matching users found.</p>
              ) : (
                results.map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between gap-4 p-3.5 rounded-xl border border-gray-200 bg-gray-50/70"
                  >
                    <Link
                      href={`/profile/${u.id}`}
                      className="flex items-center gap-3 min-w-0"
                    >
                      <div className="relative shrink-0">
                        <img
                          src={u.avatarUrl}
                          alt={u.fullName}
                          className="w-[52px] h-[52px] rounded-full object-cover border border-white shadow"
                        />
                        {u.isOnline && <span className="fs-online-dot" />}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-gray-900 truncate">
                          {u.fullName}
                        </div>
                        <div className="text-xs text-gray-500 truncate">{u.email}</div>
                      </div>
                    </Link>

                    <div className="shrink-0">
                      {u.relationship === "none" && (
                        <button
                          type="button"
                          onClick={() => performAction("send_request", u.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold text-white cursor-pointer hover:opacity-90"
                          style={{ backgroundColor: "var(--theme-color)" }}
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          Add Friend
                        </button>
                      )}
                      {u.relationship === "request_sent" && (
                        <button
                          type="button"
                          onClick={() => performAction("cancel_request", u.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold bg-gray-200 text-gray-700 cursor-pointer hover:bg-gray-300"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                          Cancel Request
                        </button>
                      )}
                      {u.relationship === "request_received" && (
                        <button
                          type="button"
                          onClick={() => performAction("accept", u.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold bg-green-600 text-white cursor-pointer hover:bg-green-700"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          Accept
                        </button>
                      )}
                      {u.relationship === "friends" && (
                        <span className="text-xs font-semibold text-green-700 px-3 py-1 bg-green-50 rounded-full">
                          Friends
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </section>

        {/* Friend Requests */}
        <section id="requests" className="pt-4 border-t border-gray-100">
          <h2
            className="text-2xl font-bold mb-4"
            style={{ color: "var(--theme-color)" }}
          >
            Friend Requests ({requests.length})
          </h2>
          {loading ? (
            <p className="text-sm text-gray-500">Loading...</p>
          ) : requests.length === 0 ? (
            <p className="text-sm text-gray-500">No pending friend requests.</p>
          ) : (
            <div className="space-y-3">
              {requests.map((r) => (
                <div
                  key={r.requestId}
                  className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl border border-gray-200"
                >
                  <Link
                    href={`/profile/${r.senderId}`}
                    className="flex items-center gap-3 min-w-0"
                  >
                    <img
                      src={r.avatarUrl}
                      alt={r.fullName}
                      className="w-[56px] h-[56px] rounded-full object-cover border border-gray-200"
                    />
                    <div>
                      <div className="font-bold text-gray-900">{r.fullName}</div>
                      <div className="text-xs text-gray-500">{r.email}</div>
                    </div>
                  </Link>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => performAction("accept", r.senderId)}
                      className="px-4 py-1.5 rounded-full text-xs font-semibold text-white cursor-pointer hover:opacity-90"
                      style={{ backgroundColor: "var(--theme-color)" }}
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => performAction("decline", r.senderId)}
                      className="px-4 py-1.5 rounded-full text-xs font-semibold text-white bg-[#b8404c] hover:bg-[#9c303b] cursor-pointer"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* My Friends */}
        <section id="friends" className="pt-4 border-t border-gray-100">
          <h2
            className="text-2xl font-bold mb-4"
            style={{ color: "var(--theme-color)" }}
          >
            My Friends ({friends.length})
          </h2>
          {loading ? (
            <p className="text-sm text-gray-500">Loading...</p>
          ) : friends.length === 0 ? (
            <EmptyWithExample
              title="No friends yet"
              hint="Search for someone above and add them. Your friends will look like this:"
            >
              <ExampleFriends />
            </EmptyWithExample>
          ) : (
            <div className="space-y-3">
              {friends.map((f) => (
                <div
                  key={f.id}
                  className="flex items-center justify-between gap-4 p-4 rounded-xl border border-gray-200"
                >
                  <Link
                    href={`/profile/${f.id}`}
                    className="flex items-center gap-3 min-w-0"
                  >
                    <div className="relative shrink-0">
                      <img
                        src={f.avatarUrl}
                        alt={f.fullName}
                        className="w-[56px] h-[56px] rounded-full object-cover border border-gray-200"
                      />
                      {f.isOnline && <span className="fs-online-dot" />}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-gray-900 truncate">
                        {f.fullName}
                      </div>
                      <div className="text-xs text-gray-500">
                        {f.isOnline ? "Online now" : f.email}
                      </div>
                    </div>
                  </Link>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/messages?with=${f.id}`}
                      className="px-4 py-1.5 rounded-full text-xs font-semibold border hover:bg-gray-50"
                      style={{
                        borderColor: "var(--theme-color)",
                        color: "var(--theme-color)",
                      }}
                    >
                      Message
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`Remove ${f.fullName} from friends?`)) {
                          performAction("unfriend", f.id);
                        }
                      }}
                      className="px-4 py-1.5 rounded-full text-xs font-semibold bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                    >
                      Unfriend
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

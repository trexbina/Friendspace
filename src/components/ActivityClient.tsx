"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { formatActivityTime } from "@/lib/constants";

interface ActivityItem {
  id: number;
  type: string;
  message: string;
  createdAt: string;
  isRead: boolean;
  referenceId: number | null;
  actor: {
    id: number;
    name: string;
    profilePic: string;
  };
  target: string;
}

export default function ActivityClient() {
  const router = useRouter();
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = () =>
      fetch("/api/activity?limit=100", { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => {
          if (active && d.success) setItems(d.data || []);
        })
        .catch(() => {});
    load().finally(() => {
      if (active) setLoading(false);
    });
    // Fallback for hosts without live events (Vercel)
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 15000);

    const es = new EventSource("/api/activity/stream");
    es.addEventListener("notification", (ev) => {
      try {
        const next: ActivityItem = JSON.parse((ev as MessageEvent).data);
        setItems((prev) =>
          prev.some((i) => i.id === next.id) ? prev : [next, ...prev]
        );
      } catch {
        // ignore
      }
    });

    return () => {
      active = false;
      clearInterval(timer);
      es.close();
    };
  }, []);

  const handleClickItem = async (item: ActivityItem) => {
    if (!item.isRead) {
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, isRead: true } : i))
      );
      await fetch("/api/activity/mark-read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationIds: [item.id] }),
      });
      window.dispatchEvent(new Event("fs:refresh-badges"));
    }
    if (item.target) {
      router.push(item.target);
    }
  };

  const handleMarkAllRead = async () => {
    setItems((prev) => prev.map((i) => ({ ...i, isRead: true })));
    await fetch("/api/activity/mark-read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    window.dispatchEvent(new Event("fs:refresh-badges"));
  };

  const hasUnread = items.some((i) => !i.isRead);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1
          className="text-4xl sm:text-5xl font-bold"
          style={{ color: "var(--theme-color)" }}
        >
          Activity
        </h1>
        {hasUnread && (
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold text-white cursor-pointer hover:opacity-90 shadow"
            style={{ backgroundColor: "var(--theme-color)" }}
          >
            <CheckCheck className="w-4 h-4" />
            Mark all read
          </button>
        )}
      </div>

      <div className="bg-white rounded-[20px] shadow-xl border border-gray-200 overflow-hidden min-h-[600px]">
        {loading ? (
          <div className="p-16 text-center text-gray-500">Loading activity...</div>
        ) : items.length === 0 ? (
          <div className="p-20 flex flex-col items-center justify-center text-gray-400">
            <Bell className="w-12 h-12 mb-3 opacity-40" />
            <p className="text-lg font-medium">No activity yet</p>
            <p className="text-sm mt-1">
              Likes, comments, wall posts, and friend requests will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {items.map((item) => (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={() => handleClickItem(item)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleClickItem(item);
                  }
                }}
                className={`relative flex items-center gap-4 px-6 py-4 transition cursor-pointer hover:bg-gray-50 ${
                  item.isRead ? "bg-white" : "bg-[#f5f5f5c0]"
                }`}
              >
                {!item.isRead && (
                  <span
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: "var(--theme-color)" }}
                  />
                )}
                <img
                  src={item.actor.profilePic}
                  alt={item.actor.name}
                  className="w-[62px] h-[62px] rounded-full object-cover border border-gray-200 shrink-0 ml-2"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-bold text-gray-900">{item.actor.name}</span>
                    <span className="text-xs text-gray-400">
                      {formatActivityTime(item.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 mt-0.5">{item.message}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

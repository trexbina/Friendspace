"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { MessageCircle, X } from "lucide-react";
import MessagesClient, { type ChatPartner, type Conversation, chatHiddenKey } from "./MessagesClient";

/** Keeps the small chat open while moving to another page. */
const OPEN_KEY = "fs:chat-open";

/**
 * A round button in the lower left corner with the face of the latest chat.
 * It opens a small chat window. Once hidden, it comes back with a new message.
 */
export default function ChatBubble({ raised }: { raised: boolean }) {
  const [userId, setUserId] = useState<number | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [hidden, setHidden] = useState(false);
  /** Null while closed. A null partner shows the list of chats. */
  const [open, setOpenState] = useState<{ partner: ChatPartner | null } | null>(null);

  const restored = useRef(false);

  const setOpen = useCallback(
    (next: { partner: ChatPartner | null } | null) => {
      setOpenState(next);
      if (!next) return sessionStorage.removeItem(OPEN_KEY);
      // Only what the window needs, without the words of the last message.
      const p = next.partner;
      const partner = p && {
        userId: p.userId,
        fullName: p.fullName,
        avatarUrl: p.avatarUrl,
        lastSeen: p.lastSeen,
        isOnline: p.isOnline,
      };
      sessionStorage.setItem(OPEN_KEY, JSON.stringify({ userId, partner }));
    },
    [userId]
  );
  const onPartner = useCallback((partner: ChatPartner | null) => setOpen({ partner }), [setOpen]);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/messages/conversations", { cache: "no-store" });
      const data = await res.json();
      if (!data.success) return;
      const list: Conversation[] = data.conversations;
      const key = chatHiddenKey(data.userId);
      const hiddenAt = localStorage.getItem(key);
      const isNew = list.some((c) => c.unreadCount > 0 && c.lastMessageTime > (hiddenAt ?? ""));
      if (hiddenAt !== null && isNew) localStorage.removeItem(key);
      setHidden(hiddenAt !== null && !isNew);
      setConversations(list);
      setUserId(data.userId);
      if (!restored.current) {
        restored.current = true;
        const saved = JSON.parse(sessionStorage.getItem(OPEN_KEY) ?? "null");
        // Someone else may have logged in on this tab since.
        if (saved?.userId === data.userId) setOpenState({ partner: saved.partner });
        else sessionStorage.removeItem(OPEN_KEY);
      }
    } catch {
      // offline; the next change of the unread count tries again
    }
  }, []);

  useEffect(() => {
    load();
    // The top bar counts unread messages and tells when the number changes.
    window.addEventListener("fs:messages-unread", load);
    return () => window.removeEventListener("fs:messages-unread", load);
  }, [load]);

  if (userId === null) return null;

  const place = raised ? "bottom-[116px]" : "bottom-4";
  if (open) {
    return (
      <section
        aria-label="Chat"
        className={`fixed left-2 right-2 sm:left-4 sm:right-auto sm:w-[380px] z-[47] ${place} ${
          raised ? "h-[min(540px,calc(100dvh-190px))]" : "h-[min(540px,calc(100dvh-90px))]"
        }`}
      >
        <MessagesClient
          currentUserId={userId}
          mini={{
            partner: open.partner,
            onPartner,
            onClose: () => {
              setOpen(null);
              load();
            },
          }}
        />
      </section>
    );
  }
  if (hidden) return null;

  const latest = conversations.find((c) => c.unreadCount > 0) ?? conversations[0];
  const unread = conversations.reduce((sum, c) => sum + c.unreadCount, 0);
  return (
    <div className={`group/bubble fixed left-4 z-[44] ${place}`}>
      <button
        type="button"
        onClick={() => setOpen({ partner: latest ?? null })}
        aria-label={`${latest ? `Chat with ${latest.fullName}` : "Open chat"}${
          unread > 0 ? `, ${unread} unread` : ""
        }`}
        title={latest ? latest.fullName : "Chat"}
        className="relative block w-14 h-14 rounded-full border-2 border-white shadow-lg cursor-pointer hover:scale-105 transition-transform"
        style={{ backgroundColor: "var(--theme-color)" }}
      >
        {latest ? (
          <img src={latest.avatarUrl} alt="" className="w-full h-full rounded-full object-cover" />
        ) : (
          <MessageCircle className="w-6 h-6 m-auto text-white" />
        )}
        {latest?.isOnline && <span className="fs-online-dot" />}
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 inline-flex items-center justify-center min-w-[20px] h-[20px] px-1 rounded-full text-[11px] font-bold text-white bg-[#d32f24] ring-2 ring-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      <button
        type="button"
        onClick={() => {
          localStorage.setItem(chatHiddenKey(userId), conversations[0]?.lastMessageTime ?? "");
          setHidden(true);
        }}
        aria-label="Hide chat icon"
        title="Hide until a new message"
        className="absolute -top-1.5 -left-1.5 w-6 h-6 inline-flex items-center justify-center rounded-full bg-gray-800 text-white shadow cursor-pointer hover:bg-black focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 group-hover/bubble:opacity-100"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

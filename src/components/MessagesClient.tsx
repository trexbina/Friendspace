"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, MessageSquarePlus, Paperclip, Send, Trash2, X } from "lucide-react";
import { formatRelativeTime } from "@/lib/constants";
import { sendForm } from "@/lib/upload-client";

interface Conversation {
  userId: number;
  fullName: string;
  avatarUrl: string;
  lastSeen: string | null;
  isOnline: boolean;
  lastMessageText: string;
  lastMessageImage: string | null;
  lastMessageTime: string;
  lastSenderId: number;
  unreadCount: number;
}

interface ChatMessage {
  id: number;
  senderId: number;
  receiverId: number;
  messageText: string;
  imagePath: string | null;
  isRead: boolean;
  createdAt: string;
}

interface FriendOption {
  userId: number;
  fullName: string;
  avatarUrl: string;
  lastSeen: string | null;
  isOnline: boolean;
}

export default function MessagesClient({ currentUserId }: { currentUserId: number }) {
  const searchParams = useSearchParams();
  const initialWith = Number(searchParams.get("with")) || null;

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activePartner, setActivePartner] = useState<{
    userId: number;
    fullName: string;
    avatarUrl: string;
    lastSeen: string | null;
    isOnline: boolean;
  } | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [attachmentPath, setAttachmentPath] = useState<string | null>(null);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [sending, setSending] = useState(false);
  const [showNewModal, setShowNewModal] = useState(false);
  const [friends, setFriends] = useState<FriendOption[]>([]);
  const [friendSearch, setFriendSearch] = useState("");

  const activePartnerRef = useRef(activePartner);
  activePartnerRef.current = activePartner;
  const chatEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadConversations = useCallback(async () => {
    const res = await fetch("/api/messages/conversations", { cache: "no-store" });
    const data = await res.json();
    if (data.success) setConversations(data.conversations || []);
  }, []);

  const openChat = useCallback(
    async (partner: {
      userId: number;
      fullName: string;
      avatarUrl: string;
      lastSeen: string | null;
      isOnline: boolean;
    }) => {
      setActivePartner(partner);
      const res = await fetch(`/api/messages?with=${partner.userId}`, { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        setMessages(data.messages || []);
      }
      await loadConversations();
      window.dispatchEvent(new Event("fs:refresh-badges"));
    },
    [loadConversations]
  );

  useEffect(() => {
    loadConversations();
    fetch("/api/messages/friends", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          const list: FriendOption[] = d.friends || [];
          setFriends(list);
          if (initialWith) {
            const found = list.find((f) => f.userId === initialWith);
            if (found) openChat(found);
          }
        }
      })
      .catch(() => {});
  }, [loadConversations, initialWith, openChat]);

  // Real-time SSE chat stream
  useEffect(() => {
    const es = new EventSource("/api/messages/stream");
    es.addEventListener("message", (ev) => {
      try {
        const msg: ChatMessage = JSON.parse((ev as MessageEvent).data);
        const partner = activePartnerRef.current;
        if (
          partner &&
          ((msg.senderId === partner.userId && msg.receiverId === currentUserId) ||
            (msg.senderId === currentUserId && msg.receiverId === partner.userId))
        ) {
          setMessages((prev) =>
            prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
          );
          if (msg.senderId === partner.userId) {
            fetch(`/api/messages?with=${partner.userId}`, { cache: "no-store" }).then(() => {
              window.dispatchEvent(new Event("fs:refresh-badges"));
            });
          }
        }
        loadConversations();
      } catch {
        // ignore
      }
    });

    es.addEventListener("read_receipt", (ev) => {
      try {
        const data: { withUserId: number; messageIds: number[] } = JSON.parse(
          (ev as MessageEvent).data
        );
        if (activePartnerRef.current?.userId === data.withUserId) {
          const idSet = new Set(data.messageIds);
          setMessages((prev) =>
            prev.map((m) => (idSet.has(m.id) ? { ...m, isRead: true } : m))
          );
        }
      } catch {
        // ignore
      }
    });

    return () => es.close();
  }, [currentUserId, loadConversations]);

  // Fallback for hosts without live events (Vercel): refresh the open chat
  useEffect(() => {
    const timer = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      const partner = activePartnerRef.current;
      try {
        if (partner) {
          const res = await fetch(`/api/messages?with=${partner.userId}`, { cache: "no-store" });
          const data = await res.json();
          if (data.success && activePartnerRef.current?.userId === partner.userId) {
            setMessages(data.messages || []);
          }
        }
        await loadConversations();
      } catch {
        // offline; try again on the next tick
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [loadConversations]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const handleUploadImage = async (file: File) => {
    setUploadingImg(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await sendForm("/api/messages/upload", fd, { image: "chat" });
      const data = await res.json();
      if (data.success && data.path) {
        setAttachmentPath(data.path);
      } else {
        alert(data.error || "Image upload failed.");
      }
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!activePartner || (!draft.trim() && !attachmentPath) || sending) return;
    setSending(true);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          receiverId: activePartner.userId,
          messageText: draft.trim(),
          imagePath: attachmentPath,
        }),
      });
      const data = await res.json();
      if (data.success && data.message) {
        setMessages((prev) =>
          prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message]
        );
        setDraft("");
        setAttachmentPath(null);
        loadConversations();
      }
    } finally {
      setSending(false);
    }
  };

  const handleDeleteConversation = async (partnerId: number) => {
    if (!confirm("Delete this entire conversation?")) return;
    const res = await fetch(`/api/messages?with=${partnerId}`, { method: "DELETE" });
    const data = await res.json();
    if (data.success) {
      if (activePartner?.userId === partnerId) {
        setActivePartner(null);
        setMessages([]);
      }
      loadConversations();
      window.dispatchEvent(new Event("fs:refresh-badges"));
    }
  };

  const filteredFriends = friends.filter((f) =>
    f.fullName.toLowerCase().includes(friendSearch.trim().toLowerCase())
  );

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-8 py-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1
          className="text-4xl sm:text-5xl font-bold"
          style={{ color: "var(--theme-color)" }}
        >
          {activePartner ? activePartner.fullName : "Messages"}
        </h1>
        <button
          type="button"
          onClick={() => setShowNewModal(true)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold text-white cursor-pointer hover:opacity-90 shadow"
          style={{ backgroundColor: "var(--theme-color)" }}
        >
          <MessageSquarePlus className="w-4 h-4" />
          Start New Chat
        </button>
      </div>

      {/* Main White Container */}
      <div className="bg-white rounded-[20px] shadow-xl border border-gray-200 overflow-hidden h-[650px] flex flex-col">
        {!activePartner ? (
          /* Inbox View */
          <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
            {conversations.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-gray-400 p-8 text-center">
                <MessageSquarePlus className="w-12 h-12 mb-3 opacity-40" />
                <p className="text-lg font-medium">No conversations yet</p>
                <p className="text-sm mt-1">
                  Click &quot;Start New Chat&quot; to message a friend!
                </p>
              </div>
            ) : (
              conversations.map((c) => {
                const preview = c.lastMessageImage
                  ? c.lastSenderId === currentUserId
                    ? "You sent a photo"
                    : "Sent a photo"
                  : c.lastMessageText.slice(0, 80);
                return (
                  <div
                    key={c.userId}
                    className="flex items-center gap-4 px-6 py-4 hover:bg-gray-50 transition cursor-pointer"
                    onClick={() => openChat(c)}
                  >
                    <div className="relative shrink-0">
                      <img
                        src={c.avatarUrl}
                        alt={c.fullName}
                        className="w-[62px] h-[62px] rounded-full object-cover border border-gray-200"
                      />
                      {c.isOnline && <span className="fs-online-dot" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-gray-900 text-lg truncate">
                          {c.fullName}
                        </span>
                        {c.unreadCount > 0 && (
                          <span className="inline-flex items-center justify-center min-w-[20px] h-[20px] px-1.5 rounded-full text-xs font-bold text-white bg-[#e33b2f]">
                            {c.unreadCount}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-gray-500 truncate mt-0.5">{preview}</p>
                    </div>
                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <span className="text-xs text-gray-400">
                        {formatRelativeTime(c.lastMessageTime)}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteConversation(c.userId);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          /* Active Chat View */
          <>
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-200 bg-gray-50">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setActivePartner(null);
                    setMessages([]);
                  }}
                  className="p-2 rounded-full hover:bg-gray-200 text-gray-700 cursor-pointer"
                  aria-label="Back to inbox"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <div className="relative">
                  <img
                    src={activePartner.avatarUrl}
                    alt={activePartner.fullName}
                    className="w-10 h-10 rounded-full object-cover"
                  />
                  {activePartner.isOnline && <span className="fs-online-dot" />}
                </div>
                <div>
                  <div className="font-bold text-gray-900">{activePartner.fullName}</div>
                  <div className="text-xs text-gray-500">
                    {activePartner.isOnline
                      ? "Online now"
                      : `Last seen ${formatRelativeTime(activePartner.lastSeen)}`}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-white">
              {messages.map((m) => {
                const isMine = m.senderId === currentUserId;
                return (
                  <div
                    key={m.id}
                    className={`flex items-end gap-2.5 ${
                      isMine ? "justify-end" : "justify-start"
                    }`}
                  >
                    {!isMine && (
                      <img
                        src={activePartner.avatarUrl}
                        alt={activePartner.fullName}
                        className="w-9 h-9 rounded-full object-cover shrink-0"
                      />
                    )}
                    <div
                      className={`max-w-[70%] rounded-[18px] px-4 py-2.5 text-sm shadow-sm ${
                        isMine ? "text-white" : "bg-[#f0f2f5] text-gray-800"
                      }`}
                      style={isMine ? { backgroundColor: "var(--theme-color)" } : undefined}
                    >
                      {m.imagePath && (
                        <img
                          src={m.imagePath}
                          alt="Chat attachment"
                          className="max-w-[280px] max-h-[280px] rounded-xl mb-1.5 object-cover"
                        />
                      )}
                      {m.messageText && (
                        <p className="whitespace-pre-wrap break-words">{m.messageText}</p>
                      )}
                      <div
                        className={`text-[10px] mt-1 flex items-center gap-1.5 ${
                          isMine ? "text-white/80 justify-end" : "text-gray-400"
                        }`}
                      >
                        <span>{formatRelativeTime(m.createdAt)}</span>
                        {isMine && m.isRead && <span>· Seen</span>}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={chatEndRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSend}
              className="p-4 border-t border-gray-200 bg-gray-50 flex flex-col gap-2"
            >
              {attachmentPath && (
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <img
                      src={attachmentPath}
                      alt="Attachment preview"
                      className="w-14 h-14 rounded-lg object-cover border border-gray-300"
                    />
                    <button
                      type="button"
                      onClick={() => setAttachmentPath(null)}
                      className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-end gap-2.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadImage(f);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  disabled={uploadingImg}
                  onClick={() => fileInputRef.current?.click()}
                  className="p-2.5 rounded-full bg-white border border-gray-300 text-gray-600 hover:bg-gray-100 cursor-pointer"
                  title="Attach image"
                >
                  <Paperclip className="w-5 h-5" />
                </button>
                <textarea
                  rows={1}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder="Type a message..."
                  className="flex-1 px-4 py-2.5 rounded-2xl border border-gray-300 bg-white text-sm outline-none resize-none max-h-[120px] focus:border-[var(--theme-color)]"
                />
                <button
                  type="submit"
                  disabled={sending || (!draft.trim() && !attachmentPath)}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-sm font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-50"
                  style={{ backgroundColor: "var(--theme-color)" }}
                >
                  <Send className="w-4 h-4" />
                  Send
                </button>
              </div>
            </form>
          </>
        )}
      </div>

      {/* Start New Chat Modal */}
      {showNewModal && (
        <div
          className="fixed inset-0 z-[2000] bg-black/50 flex items-center justify-center p-4"
          onClick={() => setShowNewModal(false)}
        >
          <div
            className="bg-white rounded-[18px] w-full max-w-[480px] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-gray-900">Start New Chat</h2>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="p-1 text-gray-500 hover:text-gray-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              value={friendSearch}
              onChange={(e) => setFriendSearch(e.target.value)}
              placeholder="Search friends..."
              className="w-full px-4 py-2.5 rounded-full border border-gray-300 text-sm outline-none focus:border-[var(--theme-color)] mb-4"
            />
            <div className="max-h-[340px] overflow-y-auto space-y-2">
              {filteredFriends.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-6">
                  No friends found.
                </p>
              ) : (
                filteredFriends.map((f) => (
                  <button
                    key={f.userId}
                    type="button"
                    onClick={() => {
                      setShowNewModal(false);
                      openChat(f);
                    }}
                    className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-gray-50 transition text-left cursor-pointer"
                  >
                    <div className="relative">
                      <img
                        src={f.avatarUrl}
                        alt={f.fullName}
                        className="w-11 h-11 rounded-full object-cover"
                      />
                      {f.isOnline && <span className="fs-online-dot" />}
                    </div>
                    <div>
                      <div className="font-semibold text-gray-900">{f.fullName}</div>
                      <div className="text-xs text-gray-500">
                        {f.isOnline
                          ? "Online"
                          : `Last seen ${formatRelativeTime(f.lastSeen)}`}
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

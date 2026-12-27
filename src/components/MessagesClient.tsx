"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, LoaderCircle, Maximize2, MessageSquarePlus, Minus, Paperclip, Reply, Send, Trash2, X } from "lucide-react";
import { EmptyWithExample, ExampleInbox } from "./Examples";
import { formatRelativeTime } from "@/lib/constants";
import {
  CHAT_ACCEPT,
  chatFileError,
  chatFileKind,
  isChatImage,
} from "@/lib/chat-files";
import { formatBytes } from "@/lib/sharespace";
import type { QuotedMessage } from "@/lib/realtime";
import { sendForm } from "@/lib/upload-client";
import { AttachmentKindIcon } from "./ShareEmblem";

/** Holds the time of the newest message when the chat bubble was hidden. */
export const chatHiddenKey = (userId: number) => `fs:chat-hidden:${userId}`;

export interface ChatPartner {
  userId: number;
  fullName: string;
  avatarUrl: string;
  lastSeen: string | null;
  isOnline: boolean;
}

export interface Conversation extends ChatPartner {
  lastMessageText: string;
  lastMessageImage: string | null;
  lastMessageFile: string | null;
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
  filePath: string | null;
  fileName: string | null;
  fileSize: number | null;
  replyTo: QuotedMessage | null;
  isRead: boolean;
  createdAt: string;
}

const quoteText = (m: QuotedMessage) =>
  m.messageText || (m.imagePath ? "Photo" : m.fileName ?? "Message");

/** The Messages page, or with "mini" the small chat window of the chat bubble. */
export default function MessagesClient({
  currentUserId,
  initialWith = null,
  mini,
}: {
  currentUserId: number;
  initialWith?: number | null;
  mini?: {
    partner: ChatPartner | null;
    onPartner: (partner: ChatPartner | null) => void;
    onClose: () => void;
  };
}) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activePartner, setActivePartner] = useState<ChatPartner | null>(mini?.partner ?? null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [attachment, setAttachment] = useState<{
    path: string;
    name: string;
    size: number;
  } | null>(null);
  const [uploadingName, setUploadingName] = useState<string | null>(null);
  const [uploadPercent, setUploadPercent] = useState(0);
  const uploadAbortRef = useRef<AbortController | null>(null);
  const [error, setError] = useState("");
  const [replyingTo, setReplyingTo] = useState<QuotedMessage | null>(null);
  const [highlightId, setHighlightId] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [sending, setSending] = useState(false);
  const [showNewModal, setShowNewModal] = useState(false);
  const [friends, setFriends] = useState<ChatPartner[]>([]);
  const [friendSearch, setFriendSearch] = useState("");

  const activePartnerRef = useRef(activePartner);
  activePartnerRef.current = activePartner;
  const miniRef = useRef(mini);
  miniRef.current = mini;
  const chatRef = useRef<HTMLDivElement>(null);
  const shownChat = useRef<number | null>(null);
  const [bubbleHidden, setBubbleHidden] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  const loadConversations = useCallback(async () => {
    const res = await fetch("/api/messages/conversations", { cache: "no-store" });
    const data = await res.json();
    const list: Conversation[] = data.conversations || [];
    if (data.success) setConversations(list);
    return list;
  }, []);

  const openChat = useCallback(
    async (partner: ChatPartner) => {
      setActivePartner(partner);
      activePartnerRef.current = partner;
      miniRef.current?.onPartner(partner);
      setMessages([]);
      setDraft("");
      setAttachment(null);
      setReplyingTo(null);
      setError("");
      const res = await fetch(`/api/messages?with=${partner.userId}`, { cache: "no-store" });
      const data = await res.json();
      // They may have opened another chat while this one was loading.
      if (activePartnerRef.current?.userId !== partner.userId) return;
      if (data.success) setMessages(data.messages || []);
      await loadConversations();
      window.dispatchEvent(new Event("fs:refresh-badges"));
    },
    [loadConversations]
  );

  useEffect(() => {
    const load = async () => {
      const [chats, found] = await Promise.all([
        loadConversations(),
        fetch("/api/messages/friends", { cache: "no-store" }).then((r) => r.json()),
      ]);
      const list: ChatPartner[] = found.friends || [];
      setFriends(list);
      const partner =
        miniRef.current?.partner ?? [...list, ...chats].find((f) => f.userId === initialWith);
      if (partner) await openChat(partner);
    };
    load().catch(() => {});
  }, [loadConversations, initialWith, openChat]);

  useEffect(() => {
    setBubbleHidden(localStorage.getItem(chatHiddenKey(currentUserId)) !== null);
  }, [currentUserId]);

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
    const chat = chatRef.current;
    if (!chat || messages.length === 0) return;
    // A chat that was just opened starts at its newest message.
    const partnerId = activePartnerRef.current?.userId ?? null;
    const behavior = shownChat.current === partnerId ? "smooth" : "instant";
    shownChat.current = partnerId;
    chat.scrollTo({ top: chat.scrollHeight, behavior });
  }, [messages.length, activePartner?.userId]);

  useEffect(() => {
    if (highlightId === null) return;
    const timer = setTimeout(() => setHighlightId(null), 1600);
    return () => clearTimeout(timer);
  }, [highlightId]);

  const showOriginal = (id: number) => {
    const el = document.getElementById(`message-${id}`);
    if (!el) return;
    // Scrolls only the chat, never the page behind the small window.
    const chat = chatRef.current;
    if (chat) {
      const top = el.getBoundingClientRect().top - chat.getBoundingClientRect().top;
      const middle = (chat.clientHeight - el.clientHeight) / 2;
      chat.scrollTo({ top: chat.scrollTop + top - middle, behavior: "smooth" });
    }
    setHighlightId(id);
  };

  const attachFile = async (file: File) => {
    if (uploadingName) return;
    const problem = chatFileError(file.name, file.size);
    setError(problem ?? "");
    if (problem) return;
    const partnerId = activePartnerRef.current?.userId;
    const abort = new AbortController();
    uploadAbortRef.current = abort;
    setUploadPercent(0);
    setUploadingName(file.name);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await sendForm("/api/messages/upload", fd, { file: "chat" }, "POST", {
        onProgress: setUploadPercent,
        signal: abort.signal,
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      // They may have opened another chat while it was uploading.
      if (activePartnerRef.current?.userId === partnerId) {
        setAttachment({ path: data.path, name: file.name, size: file.size });
      }
    } catch (err) {
      if (!abort.signal.aborted) {
        setError((err instanceof Error && err.message) || "Could not upload the file.");
      }
    } finally {
      setUploadingName(null);
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!activePartner || (!draft.trim() && !attachment) || sending || uploadingName) return;
    setSending(true);
    setError("");
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          receiverId: activePartner.userId,
          messageText: draft.trim(),
          attachmentPath: attachment?.path,
          fileName: attachment?.name,
          replyToId: replyingTo?.id,
        }),
      });
      const data = await res.json();
      if (data.success && data.message) {
        setMessages((prev) =>
          prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message]
        );
        setDraft("");
        setAttachment(null);
        setReplyingTo(null);
        loadConversations();
      } else {
        setError(data.error || "Could not send the message.");
      }
    } catch {
      setError("Could not send the message. Check your internet and try again.");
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
        closeChat();
      }
      loadConversations();
      window.dispatchEvent(new Event("fs:refresh-badges"));
    }
  };

  const closeChat = () => {
    setActivePartner(null);
    setMessages([]);
    mini?.onPartner(null);
  };

  const windowButton = "p-2 rounded-full text-gray-700 hover:bg-gray-200 cursor-pointer";
  const windowButtons = mini && (
    <>
      <Link
        href={activePartner ? `/messages?with=${activePartner.userId}` : "/messages"}
        aria-label="Open full view"
        title="Full view"
        className={windowButton}
      >
        <Maximize2 className="w-4.5 h-4.5" />
      </Link>
      <button
        type="button"
        onClick={mini.onClose}
        aria-label="Close chat"
        title="Close"
        className={windowButton}
      >
        <Minus className="w-5 h-5" />
      </button>
    </>
  );

  const filteredFriends = friends.filter((f) =>
    f.fullName.toLowerCase().includes(friendSearch.trim().toLowerCase())
  );

  return (
    <div className={mini ? "h-full" : "h-[calc(100dvh-105px)] sm:h-[calc(100dvh-69px)] min-h-[420px] p-2 sm:p-4"}>
      {/* Main White Container */}
      <div
        className="relative h-full flex bg-white rounded-[20px] shadow-xl border border-gray-200 overflow-hidden"
        onDragOver={(e) => {
          if (!activePartner || !e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
        }}
        onDrop={(e) => {
          setDragging(false);
          const file = e.dataTransfer.files[0];
          if (!activePartner || !file) return;
          e.preventDefault();
          attachFile(file);
        }}
      >
        {dragging && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/90 text-lg font-bold text-gray-900 pointer-events-none">
            Drop your file here
          </div>
        )}
        {uploadingName && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 p-6 bg-white/90 text-center">
            <LoaderCircle className="w-12 h-12 animate-spin text-[var(--theme-color)]" />
            <div className="max-w-full">
              <p role="status" className="text-lg font-bold text-gray-900">
                Uploading...
              </p>
              <p className="text-sm text-gray-600 truncate">{uploadingName}</p>
            </div>
            {uploadPercent > 0 && (
              <div className="w-full max-w-[260px]">
                <div
                  role="progressbar"
                  aria-label="Upload"
                  aria-valuenow={uploadPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-2 rounded-full bg-gray-200 overflow-hidden"
                >
                  <div
                    className="h-full bg-[var(--theme-color)] transition-[width]"
                    style={{ width: `${uploadPercent}%` }}
                  />
                </div>
                <p className="mt-1.5 text-sm font-semibold text-gray-700">{uploadPercent}%</p>
              </div>
            )}
            <button
              type="button"
              onClick={() => uploadAbortRef.current?.abort()}
              className="px-5 py-2 rounded-full border border-gray-300 text-sm font-semibold text-gray-700 hover:bg-gray-100 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}
        {/* The list of chats. On a wide Messages page it stays beside the open chat. */}
        <div
          className={`min-w-0 flex-col ${activePartner ? "hidden" : "flex flex-1"} ${
            mini ? "" : "lg:flex lg:flex-none lg:w-[360px] xl:w-[400px] lg:border-r lg:border-gray-200"
          }`}
        >
          <div
            className={`flex flex-wrap items-center gap-2 border-b border-gray-200 bg-gray-50 ${
              mini ? "pl-4 pr-2 py-2" : "px-5 py-3.5"
            }`}
          >
            <h1
              className={`mr-auto font-bold ${mini ? "text-lg" : "text-2xl"}`}
              style={{ color: "var(--theme-color)" }}
            >
              Messages
            </h1>
            {mini ? (
              <button
                type="button"
                onClick={() => setShowNewModal(true)}
                aria-label="Start New Chat"
                title="Start New Chat"
                className={windowButton}
              >
                <MessageSquarePlus className="w-5 h-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowNewModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold text-white cursor-pointer hover:opacity-90"
                style={{ backgroundColor: "var(--theme-color)" }}
              >
                <MessageSquarePlus className="w-4 h-4" />
                Start New Chat
              </button>
            )}
            {windowButtons}
            {!mini && bubbleHidden && (
              <button
                type="button"
                onClick={() => {
                  localStorage.removeItem(chatHiddenKey(currentUserId));
                  setBubbleHidden(false);
                }}
                className="w-full text-left text-sm font-semibold text-gray-700 underline underline-offset-2 cursor-pointer"
              >
                Show the chat icon on other pages again
              </button>
            )}
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
            {conversations.length === 0 ? (
              <EmptyWithExample
                title="No conversations yet"
                hint='Click "Start New Chat" to message a friend. Your chats will look like this:'
              >
                <ExampleInbox />
              </EmptyWithExample>
            ) : (
              conversations.map((c) => {
                const preview = c.lastMessageImage
                  ? c.lastSenderId === currentUserId
                    ? "You sent a photo"
                    : "Sent a photo"
                  : c.lastMessageFile
                  ? `${c.lastSenderId === currentUserId ? "You sent" : "Sent"} ${c.lastMessageFile}`
                  : c.lastMessageText.slice(0, 80);
                return (
                  <div
                    key={c.userId}
                    className={`flex items-center gap-3 px-4 py-3 transition cursor-pointer ${
                      activePartner?.userId === c.userId ? "bg-gray-100" : "hover:bg-gray-50"
                    }`}
                    onClick={() => openChat(c)}
                  >
                    <Link
                      href={`/profile/${c.userId}`}
                      onClick={(e) => e.stopPropagation()}
                      aria-label={`View ${c.fullName}'s profile`}
                      title="View profile"
                      className="relative shrink-0 rounded-full hover:opacity-85"
                    >
                      <img
                        src={c.avatarUrl}
                        alt=""
                        className="w-[52px] h-[52px] rounded-full object-cover border border-gray-200"
                      />
                      {c.isOnline && <span className="fs-online-dot" />}
                    </Link>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-gray-900 truncate">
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
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className="text-xs text-gray-400">
                        {formatRelativeTime(c.lastMessageTime)}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteConversation(c.userId);
                        }}
                        aria-label={`Delete chat with ${c.fullName}`}
                        title="Delete"
                        className="p-1.5 rounded-full text-gray-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
        {!activePartner ? (
          !mini && (
            <div className="hidden lg:flex flex-1 items-center justify-center p-8 text-gray-600">
              Pick a chat to read it here.
            </div>
          )
        ) : (
          /* Active Chat View */
          <div className="flex-1 min-w-0 flex flex-col">
            <div
              className={`flex items-center justify-between gap-2 border-b border-gray-200 bg-gray-50 ${
                mini ? "px-2 py-2" : "px-4 py-3"
              }`}
            >
              <div className={`flex items-center min-w-0 ${mini ? "gap-1" : "gap-3"}`}>
                <button
                  type="button"
                  onClick={closeChat}
                  className={`p-2 rounded-full hover:bg-gray-200 text-gray-700 cursor-pointer ${
                    mini ? "" : "lg:hidden"
                  }`}
                  aria-label="Back to inbox"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <Link
                  href={`/profile/${activePartner.userId}`}
                  title="View profile"
                  className="group flex items-center gap-3 min-w-0 rounded-xl"
                >
                  <div className="relative shrink-0">
                    <img
                      src={activePartner.avatarUrl}
                      alt=""
                      className="w-10 h-10 rounded-full object-cover"
                    />
                    {activePartner.isOnline && <span className="fs-online-dot" />}
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-gray-900 truncate group-hover:underline">
                      {activePartner.fullName}
                    </div>
                    <div className="text-xs text-gray-500">
                      {activePartner.isOnline
                        ? "Online now"
                        : `Last seen ${formatRelativeTime(activePartner.lastSeen)}`}
                    </div>
                  </div>
                </Link>
              </div>
              <div className="flex items-center shrink-0">{windowButtons}</div>
            </div>

            <div
              ref={chatRef}
              className={`flex-1 overflow-y-auto space-y-3 bg-white ${mini ? "p-3" : "p-4 sm:p-6"}`}
            >
              {messages.map((m) => {
                const isMine = m.senderId === currentUserId;
                return (
                  <div
                    key={m.id}
                    id={`message-${m.id}`}
                    className={`group/message flex items-end gap-2.5 rounded-2xl transition-colors duration-500 ${
                      isMine ? "flex-row-reverse" : ""
                    } ${highlightId === m.id ? "bg-amber-100" : ""}`}
                  >
                    {!isMine && (
                      <Link
                        href={`/profile/${activePartner.userId}`}
                        aria-label={`View ${activePartner.fullName}'s profile`}
                        title="View profile"
                        className="shrink-0 rounded-full hover:opacity-85"
                      >
                        <img
                          src={activePartner.avatarUrl}
                          alt=""
                          className="w-9 h-9 rounded-full object-cover"
                        />
                      </Link>
                    )}
                    <div
                      className={`min-w-0 max-w-[80%] sm:max-w-[70%] rounded-[18px] px-4 py-2.5 text-sm shadow-sm ${
                        isMine ? "text-white" : "bg-[#f0f2f5] text-gray-800"
                      }`}
                      style={isMine ? { backgroundColor: "var(--theme-color)" } : undefined}
                    >
                      {m.replyTo && (
                        <button
                          type="button"
                          onClick={() => m.replyTo && showOriginal(m.replyTo.id)}
                          title="Show the message"
                          className={`block w-full mb-1.5 pl-2.5 pr-2 py-1.5 rounded-lg border-l-4 text-left text-xs cursor-pointer ${
                            isMine
                              ? "bg-black/15 border-white/70 text-white"
                              : "bg-white border-gray-400 text-gray-600"
                          }`}
                        >
                          <span className="block font-bold">
                            {m.replyTo.senderId === currentUserId ? "You" : activePartner.fullName}
                          </span>
                          <span className="line-clamp-2 break-words">{quoteText(m.replyTo)}</span>
                        </button>
                      )}
                      {m.imagePath && (
                        <a href={m.imagePath} target="_blank" rel="noopener noreferrer" title="Open picture">
                          <img
                            src={m.imagePath}
                            alt="Chat picture"
                            className="max-w-full sm:max-w-[280px] max-h-[280px] rounded-xl mb-1.5 object-cover"
                          />
                        </a>
                      )}
                      {m.filePath && (
                        <a
                          href={
                            // "download" is ignored across domains; Blob uses ?download=1
                            m.filePath.startsWith("http") ? `${m.filePath}?download=1` : m.filePath
                          }
                          download={m.fileName ?? true}
                          title="Download"
                          className="flex items-center gap-3 p-2.5 mb-1 rounded-xl bg-white text-gray-900 border border-gray-200 hover:bg-gray-50"
                        >
                          <span className="w-9 h-9 rounded-lg border border-gray-200 flex items-center justify-center shrink-0">
                            <AttachmentKindIcon kind={chatFileKind(m.fileName ?? "")} />
                          </span>
                          <span className="min-w-0">
                            <span className="block font-semibold truncate">{m.fileName}</span>
                            <span className="block text-xs text-gray-500">
                              {formatBytes(m.fileSize ?? 0)}
                            </span>
                          </span>
                          <Download className="w-4 h-4 shrink-0 text-gray-500" />
                        </a>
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
                    <button
                      type="button"
                      onClick={() => {
                        setReplyingTo(m);
                        textRef.current?.focus();
                      }}
                      aria-label={`Reply to: ${quoteText(m).slice(0, 60)}`}
                      title="Reply"
                      className="shrink-0 self-center p-2 rounded-full text-gray-500 hover:bg-gray-100 cursor-pointer focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 group-hover/message:opacity-100"
                    >
                      <Reply className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSend}
              className={`border-t border-gray-200 bg-gray-50 flex flex-col gap-2 ${mini ? "p-2.5" : "p-4"}`}
            >
              {replyingTo && (
                <div className="flex items-center gap-3 pl-3 pr-2 py-2 rounded-lg border-l-4 border-[var(--theme-color)] bg-white">
                  <div className="flex-1 min-w-0 text-sm">
                    <div className="font-bold text-gray-900 truncate">
                      Replying to{" "}
                      {replyingTo.senderId === currentUserId ? "yourself" : activePartner.fullName}
                    </div>
                    <div className="text-gray-600 truncate">{quoteText(replyingTo)}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyingTo(null)}
                    aria-label="Cancel reply"
                    className="p-1.5 rounded-full text-gray-500 hover:bg-gray-100 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
              {attachment && (
                <div className="flex items-center gap-3 w-fit max-w-full p-2 pr-3 rounded-xl bg-white border border-gray-200">
                  {isChatImage(attachment.name) ? (
                    <img
                      src={attachment.path}
                      alt=""
                      className="w-12 h-12 rounded-lg object-cover shrink-0"
                    />
                  ) : (
                    <span className="w-9 h-9 rounded-lg border border-gray-200 flex items-center justify-center shrink-0">
                      <AttachmentKindIcon kind={chatFileKind(attachment.name)} />
                    </span>
                  )}
                  <div className="min-w-0 text-sm">
                    <div className="font-semibold text-gray-900 truncate">{attachment.name}</div>
                    <div className="text-xs text-gray-500">{formatBytes(attachment.size)}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAttachment(null)}
                    aria-label="Remove file"
                    className="p-1.5 rounded-full text-gray-500 hover:bg-gray-100 hover:text-red-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
              {error && (
                <p role="alert" className="text-sm font-medium text-red-600">
                  {error}
                </p>
              )}

              <div className="flex items-end gap-2.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={CHAT_ACCEPT}
                  aria-label="Picture or document"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) attachFile(f);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  disabled={uploadingName !== null}
                  onClick={() => fileInputRef.current?.click()}
                  className="p-2.5 rounded-full bg-white border border-gray-300 text-gray-600 hover:bg-gray-100 cursor-pointer"
                  aria-label="Send a picture or document"
                  title="Send a picture or document, up to 20 MB"
                >
                  <Paperclip className="w-5 h-5" />
                </button>
                <textarea
                  ref={textRef}
                  rows={1}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onPaste={(e) => {
                    const file = e.clipboardData.files[0];
                    // Copied Word or Excel text also carries a picture of itself.
                    if (!file || e.clipboardData.getData("text/plain")) return;
                    e.preventDefault();
                    attachFile(file);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setReplyingTo(null);
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder="Type a message..."
                  className="flex-1 min-w-0 px-4 py-2.5 rounded-2xl border border-gray-300 bg-white text-sm outline-none resize-none max-h-[120px] focus:border-[var(--theme-color)]"
                />
                <button
                  type="submit"
                  disabled={sending || uploadingName !== null || (!draft.trim() && !attachment)}
                  aria-label="Send"
                  className={`inline-flex items-center gap-1.5 rounded-full text-sm font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-50 ${
                    mini ? "p-3" : "px-5 py-2.5"
                  }`}
                  style={{ backgroundColor: "var(--theme-color)" }}
                >
                  <Send className="w-4 h-4" />
                  {!mini && "Send"}
                </button>
              </div>
            </form>
          </div>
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

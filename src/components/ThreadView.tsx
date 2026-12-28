"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, MessageSquare, Pencil, Share2, Trash2 } from "lucide-react";
import { formatRelativeTime } from "@/lib/constants";
import { isDarkColor, shareSurface } from "@/lib/sharespace";
import type { ThreadDetail } from "@/lib/threads";
import { RichText } from "./RichText";
import ThreadComments from "./ThreadComments";
import ThreadPaper from "./ThreadPaper";
import { groupPrivacy, LabelIcon, PrivacyBadge } from "./Badges";
import VoteButtons from "./VoteButtons";

export default function ThreadView({
  thread,
  viewer,
}: {
  thread: ThreadDetail;
  viewer: { id: number; role: string } | null;
}) {
  const router = useRouter();
  const { design, author } = thread;
  const { dark } = shareSurface(design);
  const centered = design.headerAlign === "center";
  const { group } = thread;
  const backHref = group ? `/groups/${group.id}?tab=threads` : "/threads";
  const isAuthor = viewer?.id === author.id;
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const share = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/threads/${thread.id}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy the link. Copy it from the address bar.");
    }
  };

  const remove = async () => {
    setDeleting(true);
    setError("");
    try {
      const res = await fetch(`/api/threads/${thread.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      router.push(backHref);
    } catch (err) {
      setError((err instanceof Error && err.message) || "Could not delete the thread.");
      setDeleting(false);
    }
  };

  const pill =
    "inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-gray-100 text-sm font-semibold text-gray-800 hover:bg-gray-200 cursor-pointer disabled:opacity-60";

  return (
    <div className="max-w-[2200px] mx-auto px-2 sm:px-6 lg:px-10 py-5 pb-16">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1.5 mb-4 text-sm font-semibold text-gray-700 hover:text-gray-900"
      >
        <ArrowLeft className="w-4 h-4" /> {group ? group.name : "All threads"}
      </Link>

      <ThreadPaper
        design={design}
        coverImage={thread.coverImage}
        className="flex flex-col sm:min-h-[calc(100vh-150px)]"
      >
        <article className="flex-1 flex flex-col">
          <header className={centered ? "text-center" : ""}>
            <Link
              href={group ? backHref : `/threads?topic=${encodeURIComponent(thread.topic)}`}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold hover:opacity-90"
              style={{
                backgroundColor: design.accentColor,
                color: isDarkColor(design.accentColor) ? "#fff" : "#111827",
              }}
            >
              <LabelIcon label={thread.topic} className="w-3.5 h-3.5" />
              {thread.topic}
            </Link>
            {group && (
              <span className="ml-2 inline-flex align-top">
                <PrivacyBadge privacy={groupPrivacy(group)}>
                  {group.isPrivate ? "Private group" : "Public group"}
                </PrivacyBadge>
              </span>
            )}
            <h1 className="mt-4 text-3xl sm:text-5xl font-extrabold leading-tight tracking-tight break-words">
              {thread.title}
            </h1>
            <div
              className={`mt-4 flex flex-wrap items-center gap-2.5 text-sm ${
                centered ? "justify-center" : ""
              } ${dark ? "text-slate-300" : "text-gray-600"}`}
            >
              <img src={author.avatarUrl} alt="" className="w-9 h-9 rounded-full object-cover" />
              <Link
                href={viewer ? `/profile/${author.id}` : "/"}
                className={`font-bold hover:underline ${dark ? "text-white" : "text-gray-900"}`}
              >
                {author.fullName}
              </Link>
              <span suppressHydrationWarning>
                {formatRelativeTime(thread.createdAt)}
                {thread.editedAt && " (edited)"}
              </span>
            </div>
          </header>

          <RichText doc={thread.content} className="mt-8 text-[17px] sm:text-[19px]" />

          <footer className="mt-auto pt-10 flex flex-wrap items-center gap-2 font-sans">
            <VoteButtons
              url={`/api/threads/${thread.id}/vote`}
              votes={thread.votes}
              myVote={thread.myVote}
              signedIn={viewer !== null}
              group={group}
            />
            <a href="#comments" className={pill}>
              <MessageSquare className="w-4 h-4" /> Comments
            </a>
            <button type="button" onClick={share} className={pill}>
              {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
              {copied ? "Link copied" : "Share"}
            </button>
            {isAuthor && (
              <Link href={`/threads/${thread.id}/edit`} className={pill}>
                <Pencil className="w-4 h-4" /> Edit
              </Link>
            )}
            {(isAuthor || group?.can.includes("moderate") || viewer?.role === "admin") &&
              (confirming ? (
                <>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={remove}
                    className={`${pill} bg-red-600! text-white! hover:bg-red-700!`}
                  >
                    {deleting ? "Deleting..." : "Yes, delete thread"}
                  </button>
                  <button type="button" disabled={deleting} onClick={() => setConfirming(false)} className={pill}>
                    Keep
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => setConfirming(true)} className={pill}>
                  <Trash2 className="w-4 h-4" /> Delete
                </button>
              ))}
          </footer>
          {error && (
            <p role="alert" className="mt-3 w-fit px-3 py-1.5 rounded-lg bg-red-50 text-sm font-medium text-red-700">
              {error}
            </p>
          )}
        </article>
      </ThreadPaper>

      <ThreadComments
        threadId={thread.id}
        threadAuthorId={author.id}
        allowComments={thread.allowComments}
        group={group}
        viewer={viewer}
      />
    </div>
  );
}

"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Reply, Trash2 } from "lucide-react";
import { formatRelativeTime } from "@/lib/constants";
import { type ContentGroup, talkBlock } from "@/lib/groups";
import { THREAD_COMMENT_MAX, ThreadCommentItem } from "@/lib/threads";
import VoteButtons from "./VoteButtons";

/** Replies deeper than this line up with their parent, so phones keep room for text. */
const MAX_INDENT = 5;

function CommentForm({
  threadId,
  parentId,
  autoFocus,
  onPosted,
  onCancel,
}: {
  threadId: number;
  parentId: number | null;
  autoFocus?: boolean;
  onPosted: (comment: ThreadCommentItem) => void;
  onCancel?: () => void;
}) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const send = async () => {
    if (!text.trim() || sending) return;
    setSending(true);
    setError("");
    try {
      const res = await fetch(`/api/threads/${threadId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, parentId }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      setText("");
      onPosted(data.comment);
    } catch (err) {
      setError((err instanceof Error && err.message) || "Could not post the comment.");
    } finally {
      setSending(false);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <textarea
        rows={parentId ? 2 : 3}
        autoFocus={autoFocus}
        maxLength={THREAD_COMMENT_MAX}
        aria-label={parentId ? "Your reply" : "Your comment"}
        placeholder={parentId ? "Write a reply" : "What do you think?"}
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="w-full px-4 py-3 rounded-2xl border border-gray-300 bg-white text-base sm:text-lg text-gray-900 outline-none focus:border-[var(--theme-color)] [field-sizing:content] max-h-[50vh]"
      />
      {error && (
        <p role="alert" className="mt-1 text-sm font-medium text-red-600">
          {error}
        </p>
      )}
      <div className="mt-2 flex justify-end gap-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="h-9 px-4 rounded-full text-sm font-semibold text-gray-700 hover:bg-gray-100 cursor-pointer"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={!text.trim() || sending}
          className="h-9 px-5 rounded-full text-sm font-bold text-white cursor-pointer disabled:opacity-50 disabled:cursor-default"
          style={{ backgroundColor: "var(--theme-color)" }}
        >
          {sending ? "Posting..." : parentId ? "Reply" : "Comment"}
        </button>
      </div>
    </form>
  );
}

export default function ThreadComments({
  threadId,
  threadAuthorId,
  allowComments,
  group,
  viewer,
}: {
  threadId: number;
  threadAuthorId: number;
  allowComments: boolean;
  group: ContentGroup | null;
  viewer: { id: number; role: string } | null;
}) {
  const blocked = talkBlock(group);
  const [comments, setComments] = useState<ThreadCommentItem[] | null>(null);
  const [sort, setSort] = useState<"best" | "new">("best");
  const [replyTo, setReplyTo] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/threads/${threadId}/comments`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (!data.success) throw new Error();
        if (active) setComments(data.comments);
      })
      .catch(() => active && setError("Could not load comments. Please refresh the page."));
    return () => {
      active = false;
    };
  }, [threadId]);

  const byParent = useMemo(() => {
    const map = new Map<number | null, ThreadCommentItem[]>();
    for (const c of comments ?? []) map.set(c.parentId, [...(map.get(c.parentId) ?? []), c]);
    for (const list of map.values()) {
      list.sort((a, b) => (sort === "best" && b.score - a.score) || b.id - a.id);
    }
    return map;
  }, [comments, sort]);

  const add = (comment: ThreadCommentItem) => {
    setComments((prev) => [...(prev ?? []), comment]);
    setReplyTo(null);
  };

  const remove = async (id: number) => {
    setConfirmDelete(null);
    setError("");
    try {
      const res = await fetch(`/api/threads/comments/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      setComments((prev) =>
        (prev ?? []).flatMap((c) =>
          c.id !== id ? [c] : data.kept ? [{ ...c, author: null, text: "" }] : []
        )
      );
    } catch (err) {
      setError((err instanceof Error && err.message) || "Could not delete the comment.");
    }
  };

  const count = (comments ?? []).filter((c) => c.author).length;
  const action =
    "inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-sm font-semibold text-gray-600 hover:bg-gray-100 cursor-pointer";

  const renderList = (parentId: number | null, depth: number): React.ReactNode => {
    const list = byParent.get(parentId);
    if (!list) return null;
    return (
      <ul
        className={
          depth === 0
            ? "space-y-8"
            : depth <= MAX_INDENT
            ? "mt-6 space-y-6 pl-3 sm:pl-6 border-l-2 border-gray-200"
            : "mt-6 space-y-6"
        }
      >
        {list.map((c) => (
          <li key={c.id}>
            {c.author ? (
              <>
                <div className="flex flex-wrap items-center gap-2.5 text-sm text-gray-600">
                  <img src={c.author.avatarUrl} alt="" className="w-9 h-9 rounded-full object-cover" />
                  <Link
                    href={viewer ? `/profile/${c.author.id}` : "/"}
                    className="text-base sm:text-lg font-bold text-gray-900 hover:underline"
                  >
                    {c.author.fullName}
                  </Link>
                  {c.author.id === threadAuthorId && (
                    <span className="px-2 py-0.5 rounded-full bg-blue-100 text-xs font-bold text-blue-800">
                      Author
                    </span>
                  )}
                  <span>{formatRelativeTime(c.createdAt)}</span>
                </div>
                {/* Every reply keeps this size, and lines stay short enough to follow. */}
                <p className="mt-2 max-w-[1000px] text-[17px] sm:text-[19px] leading-relaxed text-gray-900 whitespace-pre-wrap break-words">
                  {c.text}
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-1">
                  <VoteButtons
                    url={`/api/threads/comments/${c.id}/vote`}
                    votes={c.votes}
                    myVote={c.myVote}
                    signedIn={viewer !== null}
                    group={group}
                  />
                  {viewer && allowComments && !blocked && (
                    <button
                      type="button"
                      onClick={() => setReplyTo(replyTo === c.id ? null : c.id)}
                      className={action}
                    >
                      <Reply className="w-4 h-4" /> Reply
                    </button>
                  )}
                  {viewer &&
                    ([c.author.id, threadAuthorId].includes(viewer.id) ||
                      group?.can.includes("moderate") ||
                      viewer.role === "admin") &&
                    (confirmDelete === c.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => remove(c.id)}
                          className={`${action} text-red-700 bg-red-50 hover:bg-red-100`}
                        >
                          Yes, delete
                        </button>
                        <button type="button" onClick={() => setConfirmDelete(null)} className={action}>
                          Keep
                        </button>
                      </>
                    ) : (
                      <button type="button" onClick={() => setConfirmDelete(c.id)} className={action}>
                        <Trash2 className="w-4 h-4" /> Delete
                      </button>
                    ))}
                </div>
                {replyTo === c.id && (
                  <div className="mt-3">
                    <CommentForm
                      threadId={threadId}
                      parentId={c.id}
                      autoFocus
                      onPosted={add}
                      onCancel={() => setReplyTo(null)}
                    />
                  </div>
                )}
              </>
            ) : (
              <p className="text-base italic text-gray-600">This comment was deleted.</p>
            )}
            {renderList(c.id, depth + 1)}
          </li>
        ))}
      </ul>
    );
  };

  return (
    <section id="comments" className="mt-6 scroll-mt-6 p-5 sm:p-8 rounded-3xl border border-gray-200 bg-white shadow-sm">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="text-xl sm:text-2xl font-bold text-gray-900">
          {comments ? `${count} ${count === 1 ? "comment" : "comments"}` : "Comments"}
        </h2>
        {count > 1 && (
          <select
            aria-label="Sort comments"
            value={sort}
            onChange={(e) => setSort(e.target.value as "best" | "new")}
            className="h-9 px-3 rounded-full border border-gray-200 bg-white text-sm font-semibold text-gray-700 cursor-pointer"
          >
            <option value="best">Best first</option>
            <option value="new">Newest first</option>
          </select>
        )}
      </div>

      {!allowComments ? (
        <p className="mb-5 text-base text-gray-600">The author turned off comments.</p>
      ) : viewer && group?.isMember && blocked ? (
        <p className="mb-6 text-base text-gray-700">{blocked}</p>
      ) : viewer && group && blocked ? (
        <p className="mb-6 text-base text-gray-700">
          <Link
            href={`/groups/${group.id}`}
            className="font-bold text-[var(--theme-color)] hover:underline"
          >
            Join {group.name}
          </Link>{" "}
          to comment and vote.
        </p>
      ) : viewer ? (
        <div className="mb-7">
          <CommentForm threadId={threadId} parentId={null} onPosted={add} />
        </div>
      ) : (
        <p className="mb-6 text-base text-gray-700">
          <Link href="/" className="font-bold text-[var(--theme-color)] hover:underline">
            Log in
          </Link>{" "}
          to comment and vote.
        </p>
      )}

      {error && (
        <p role="alert" className="mb-4 text-sm font-medium text-red-600">
          {error}
        </p>
      )}
      {comments === null && !error && <p className="text-base text-gray-600">Loading comments...</p>}
      {comments?.length === 0 && allowComments && (
        <p className="text-base text-gray-600">No comments yet. Write the first one.</p>
      )}
      {renderList(null, 0)}
    </section>
  );
}

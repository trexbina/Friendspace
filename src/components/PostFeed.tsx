"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Flag, MoreVertical, ThumbsUp, Trash2, X } from "lucide-react";
import { REPORT_REASONS, formatRelativeTime } from "@/lib/constants";

export interface FeedPost {
  id: number;
  wallOwnerId: number;
  wallOwnerName: string;
  authorId: number;
  authorName: string;
  authorAvatar: string;
  content: string;
  image: string | null;
  videoPath: string | null;
  createdAt: string;
  likesCount: number;
  commentsCount: number;
  liked: boolean;
}

interface FeedComment {
  id: number;
  postId: number;
  userId: number;
  userName: string;
  userAvatar: string;
  commentText: string;
  createdAt: string;
}

interface PostFeedProps {
  posts: FeedPost[];
  setPosts: React.Dispatch<React.SetStateAction<FeedPost[]>>;
  /** Null for a visitor who is not logged in. */
  currentUserId: number | null;
  currentUserRole: string;
  /** Whether this person may delete posts and comments of others. */
  canModerate?: boolean;
  /** Why this person can't like or comment, or null when they can. */
  blocked?: string | null;
  highlightPostId?: number | null;
}

const DEFAULT_VISIBLE_COMMENTS = 3;
const SEE_MORE_CHUNK = 5;

export default function PostFeed({
  posts,
  setPosts,
  currentUserId,
  currentUserRole,
  canModerate = currentUserRole === "admin",
  blocked = null,
  highlightPostId,
}: PostFeedProps) {
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [commentsByPost, setCommentsByPost] = useState<Record<number, FeedComment[]>>({});
  const [expandedPosts, setExpandedPosts] = useState<Record<number, boolean>>({});
  const [visibleCount, setVisibleCount] = useState<Record<number, number>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<number, string>>({});
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [reportPostId, setReportPostId] = useState<number | null>(null);
  const [reportReason, setReportReason] = useState<string>("spam");
  const [reportFeedback, setReportFeedback] = useState<string | null>(null);

  // Highlight deep-linked post
  useEffect(() => {
    if (!highlightPostId) return;
    const el = document.getElementById(`post-${highlightPostId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [highlightPostId, posts.length]);

  // Close menus on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxSrc(null);
        setOpenMenuId(null);
        setReportPostId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const toggleLike = async (postId: number) => {
    try {
      const res = await fetch(`/api/posts/${postId}/like`, { method: "POST" });
      const data = await res.json();
      if (data.success) {
        setPosts((prev) =>
          prev.map((p) =>
            p.id === postId
              ? { ...p, liked: data.liked, likesCount: data.likesCount }
              : p
          )
        );
      } else {
        alert(data.error || "Could not like this post.");
      }
    } catch {
      // ignore
    }
  };

  const deletePost = async (postId: number) => {
    if (!confirm("Delete this post?")) return;
    setOpenMenuId(null);
    try {
      const res = await fetch(`/api/posts/${postId}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        setPosts((prev) => prev.filter((p) => p.id !== postId));
      } else {
        alert(data.error || "Could not delete post.");
      }
    } catch {
      alert("Failed to delete post.");
    }
  };

  const loadComments = async (postId: number) => {
    const res = await fetch(`/api/posts/${postId}/comments`, { cache: "no-store" });
    const data = await res.json();
    if (data.success) {
      setCommentsByPost((prev) => ({ ...prev, [postId]: data.comments }));
    }
  };

  const toggleComments = async (postId: number) => {
    const isOpen = expandedPosts[postId];
    if (isOpen) {
      setExpandedPosts((prev) => ({ ...prev, [postId]: false }));
      return;
    }
    setExpandedPosts((prev) => ({ ...prev, [postId]: true }));
    setVisibleCount((prev) => ({
      ...prev,
      [postId]: prev[postId] || DEFAULT_VISIBLE_COMMENTS,
    }));
    await loadComments(postId);
  };

  const submitComment = async (postId: number, e?: React.FormEvent) => {
    e?.preventDefault();
    const text = (commentDrafts[postId] || "").trim();
    if (!text) return;

    try {
      const res = await fetch(`/api/posts/${postId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ commentText: text }),
      });
      const data = await res.json();
      if (data.success && data.comment) {
        setCommentDrafts((prev) => ({ ...prev, [postId]: "" }));
        setCommentsByPost((prev) => ({
          ...prev,
          [postId]: [data.comment, ...(prev[postId] || [])],
        }));
        setExpandedPosts((prev) => ({ ...prev, [postId]: true }));
        setVisibleCount((prev) => ({
          ...prev,
          [postId]: Math.max(prev[postId] || DEFAULT_VISIBLE_COMMENTS, DEFAULT_VISIBLE_COMMENTS),
        }));
        setPosts((prev) =>
          prev.map((p) =>
            p.id === postId ? { ...p, commentsCount: p.commentsCount + 1 } : p
          )
        );
      } else {
        alert(data.error || "Failed to add comment.");
      }
    } catch {
      alert("Failed to add comment.");
    }
  };

  const deleteComment = async (postId: number, commentId: number) => {
    try {
      const res = await fetch(`/api/comments/${commentId}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        setCommentsByPost((prev) => ({
          ...prev,
          [postId]: (prev[postId] || []).filter((c) => c.id !== commentId),
        }));
        setPosts((prev) =>
          prev.map((p) =>
            p.id === postId
              ? { ...p, commentsCount: Math.max(0, p.commentsCount - 1) }
              : p
          )
        );
      }
    } catch {
      // ignore
    }
  };

  const submitReport = async () => {
    if (!reportPostId) return;
    setReportFeedback(null);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId: reportPostId, reason: reportReason }),
      });
      const data = await res.json();
      if (data.success) {
        setReportFeedback(data.message);
        setTimeout(() => {
          setReportPostId(null);
          setReportFeedback(null);
        }, 1200);
      } else {
        setReportFeedback(data.error || "Could not submit report.");
      }
    } catch {
      setReportFeedback("Failed to submit report.");
    }
  };

  const profile = (id: number) => (currentUserId === null ? "/" : `/profile/${id}`);

  if (posts.length === 0) {
    return (
      <div className="fs-card rounded-[30px] p-10 text-center text-gray-500 max-w-[820px] w-full mx-auto">
        No posts yet. Be the first to share something!
      </div>
    );
  }

  return (
    <div className="w-full max-w-[820px] mx-auto space-y-6 pb-16">
      {posts.map((post) => {
        const canDelete =
          currentUserId === post.wallOwnerId ||
          currentUserId === post.authorId ||
          canModerate ||
          currentUserRole === "admin";
        const isHighlighted = highlightPostId === post.id;
        const comments = commentsByPost[post.id] || [];
        const isExpanded = Boolean(expandedPosts[post.id]);
        const limit = visibleCount[post.id] || DEFAULT_VISIBLE_COMMENTS;
        const visibleComments = comments.slice(0, limit);
        const remaining = comments.length - visibleComments.length;

        return (
          <article
            key={post.id}
            id={`post-${post.id}`}
            className={`fs-card rounded-[30px] p-6 transition ${
              isHighlighted ? "fs-highlight" : ""
            }`}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <Link href={profile(post.authorId)}>
                  <img
                    src={post.authorAvatar}
                    alt={post.authorName}
                    className="w-[56px] h-[56px] rounded-full object-cover border border-gray-200"
                  />
                </Link>
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Link
                      href={profile(post.authorId)}
                      className="font-bold text-gray-900 hover:underline text-[1.05rem]"
                    >
                      {post.authorName}
                    </Link>
                    {post.authorId !== post.wallOwnerId && (
                      <span className="text-sm text-gray-500">
                        ▸{" "}
                        <Link
                          href={`/profile/${post.wallOwnerId}`}
                          className="font-medium hover:underline"
                          style={{ color: "var(--theme-color)" }}
                        >
                          {post.wallOwnerName}
                        </Link>
                      </span>
                    )}
                  </div>
                  <div
                    className="text-xs font-medium mt-0.5"
                    style={{ color: "var(--theme-color)" }}
                  >
                    {formatRelativeTime(post.createdAt)}
                  </div>
                </div>
              </div>

              {currentUserId !== null && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenMenuId(openMenuId === post.id ? null : post.id)
                    }
                    className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500 cursor-pointer"
                    aria-label="Post actions"
                  >
                    <MoreVertical className="w-5 h-5" />
                  </button>
                  {openMenuId === post.id && (
                    <div className="absolute right-0 mt-1 w-36 bg-white rounded-xl shadow-xl border border-gray-200 py-1 z-20">
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => deletePost(post.id)}
                          className="w-full px-3.5 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                          Delete
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuId(null);
                          setReportPostId(post.id);
                          setReportReason("spam");
                          setReportFeedback(null);
                        }}
                        className="w-full px-3.5 py-2 text-left text-sm text-amber-700 hover:bg-amber-50 flex items-center gap-2 cursor-pointer"
                      >
                        <Flag className="w-4 h-4" />
                        Report
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Body */}
            {post.content && (
              <p className="mt-4 text-gray-800 text-[1rem] leading-relaxed whitespace-pre-wrap break-words">
                {post.content}
              </p>
            )}

            {post.image && (
              <div className="mt-4 flex justify-center">
                <img
                  src={post.image}
                  alt="Post attachment"
                  onClick={() => setLightboxSrc(post.image)}
                  className="max-w-full w-[520px] max-h-[520px] object-cover rounded-[18px] cursor-pointer hover:opacity-95 transition border border-gray-200"
                />
              </div>
            )}

            {post.videoPath && (
              <div className="mt-4 flex justify-center">
                <video
                  controls
                  playsInline
                  src={post.videoPath}
                  className="max-w-full w-[520px] rounded-[18px] border border-gray-200 bg-black"
                />
              </div>
            )}

            {/* Footer Controls */}
            <div className="mt-5 pt-3 border-t border-gray-100 flex flex-wrap items-center gap-3">
              {blocked ? (
                <p className="flex-1 min-w-[200px] text-sm text-gray-600">{blocked}</p>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => toggleLike(post.id)}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-semibold transition cursor-pointer border"
                    style={
                      post.liked
                        ? {
                            backgroundColor: "var(--theme-color)",
                            borderColor: "var(--theme-color)",
                            color: "#fff",
                          }
                        : {
                            backgroundColor: "#fff",
                            borderColor: "#d1d5db",
                            color: "var(--theme-color)",
                          }
                    }
                  >
                    <ThumbsUp className="w-4 h-4" />
                    {post.liked ? "Unlike" : "Like"}
                  </button>

                  <form
                    onSubmit={(e) => submitComment(post.id, e)}
                    className="flex-1 min-w-[200px] flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={commentDrafts[post.id] || ""}
                      onChange={(e) =>
                        setCommentDrafts((prev) => ({
                          ...prev,
                          [post.id]: e.target.value,
                        }))
                      }
                      placeholder="Write a comment..."
                      className="flex-1 min-w-0 px-4 py-1.5 rounded-full border border-gray-300 text-sm outline-none focus:border-[var(--theme-color)]"
                    />
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-full text-sm font-semibold text-white cursor-pointer hover:opacity-90 transition"
                      style={{ backgroundColor: "var(--theme-color)" }}
                    >
                      Post
                    </button>
                  </form>
                </>
              )}

              <button
                type="button"
                onClick={() => toggleComments(post.id)}
                className="text-xs font-semibold text-gray-500 hover:underline cursor-pointer"
              >
                {post.likesCount} {post.likesCount === 1 ? "like" : "likes"},{" "}
                {post.commentsCount}{" "}
                {post.commentsCount === 1 ? "comment" : "comments"}
              </button>
            </div>

            {/* Comments List */}
            {isExpanded && (
              <div className="mt-4 pt-3 border-t border-gray-100 space-y-3">
                {comments.length === 0 ? (
                  <p className="text-sm text-gray-400">No comments yet.</p>
                ) : (
                  visibleComments.map((c) => {
                    const canDeleteComment =
                      currentUserId === c.userId ||
                      currentUserId === post.wallOwnerId ||
                      canModerate ||
                      currentUserRole === "admin";
                    return (
                      <div key={c.id} className="flex items-start gap-2.5 group">
                        <Link href={profile(c.userId)}>
                          <img
                            src={c.userAvatar}
                            alt={c.userName}
                            className="w-[42px] h-[42px] rounded-full object-cover shrink-0 border border-gray-200"
                          />
                        </Link>
                        <div className="flex-1 bg-gray-100 rounded-[18px] px-4 py-2.5 relative">
                          <div className="flex items-center justify-between gap-2">
                            <Link
                              href={profile(c.userId)}
                              className="text-sm font-bold hover:underline"
                              style={{ color: "var(--theme-color)" }}
                            >
                              {c.userName}
                            </Link>
                            <div className="flex items-center gap-2">
                              <span
                                className="text-[11px]"
                                style={{ color: "var(--theme-color)" }}
                              >
                                {formatRelativeTime(c.createdAt)}
                              </span>
                              {canDeleteComment && (
                                <button
                                  type="button"
                                  onClick={() => deleteComment(post.id, c.id)}
                                  className="text-gray-400 hover:text-red-600 cursor-pointer"
                                  title="Delete comment"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                          <p className="text-sm text-gray-800 mt-0.5 whitespace-pre-wrap">
                            {c.commentText}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}

                {remaining > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setVisibleCount((prev) => ({
                        ...prev,
                        [post.id]: (prev[post.id] || DEFAULT_VISIBLE_COMMENTS) + SEE_MORE_CHUNK,
                      }))
                    }
                    className="text-xs font-semibold hover:underline cursor-pointer"
                    style={{ color: "var(--theme-color)" }}
                  >
                    See more comments ({remaining})
                  </button>
                )}
                {comments.length > DEFAULT_VISIBLE_COMMENTS && remaining <= 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setVisibleCount((prev) => ({
                        ...prev,
                        [post.id]: DEFAULT_VISIBLE_COMMENTS,
                      }))
                    }
                    className="text-xs font-semibold text-gray-500 hover:underline cursor-pointer"
                  >
                    See less comments
                  </button>
                )}
              </div>
            )}
          </article>
        );
      })}

      {/* Fullscreen Image Lightbox */}
      {lightboxSrc && (
        <div
          className="fixed inset-0 z-[2000] bg-black/85 flex items-center justify-center p-4"
          onClick={() => setLightboxSrc(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxSrc(null)}
            className="absolute top-5 right-5 text-white bg-black/50 hover:bg-black/80 rounded-full p-2 cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={lightboxSrc}
            alt="Full view"
            onClick={(e) => e.stopPropagation()}
            className="max-w-[95vw] max-h-[92vh] object-contain rounded-lg"
          />
        </div>
      )}

      {/* Report Modal */}
      {reportPostId !== null && (
        <div
          className="fixed inset-0 z-[2000] bg-black/50 flex items-center justify-center p-4"
          onClick={() => setReportPostId(null)}
        >
          <div
            className="bg-white rounded-[16px] w-full max-w-[420px] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-gray-900">Report Post</h3>
            <p className="text-sm text-gray-500 mt-1 mb-4">
              Why are you reporting this post?
            </p>
            <div className="space-y-2.5">
              {REPORT_REASONS.map((r) => (
                <label
                  key={r.value}
                  className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer"
                >
                  <input
                    type="radio"
                    name="reportReason"
                    value={r.value}
                    checked={reportReason === r.value}
                    onChange={() => setReportReason(r.value)}
                    style={{ accentColor: "var(--theme-color)" }}
                  />
                  {r.label}
                </label>
              ))}
            </div>
            {reportFeedback && (
              <p className="mt-3 text-sm font-medium text-blue-700">
                {reportFeedback}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportPostId(null)}
                className="px-4 py-2 rounded-full text-sm font-semibold text-gray-600 hover:bg-gray-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submitReport}
                className="px-5 py-2 rounded-full text-sm font-semibold text-white bg-amber-600 hover:bg-amber-700 cursor-pointer"
              >
                Submit Report
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

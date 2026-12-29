"use client";

import React, { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { type ContentGroup, talkBlock } from "@/lib/groups";
import PostComposer from "./PostComposer";
import PostFeed, { type FeedPost } from "./PostFeed";

export interface WallViewer {
  id: number;
  role: string;
  fullName: string;
  avatarUrl: string;
}

/** Short posts of a group, with likes and comments, like the wall on a profile. */
export default function GroupWall({
  group,
  viewer,
}: {
  group: ContentGroup;
  viewer: WallViewer | null;
}) {
  const highlight = Number(useSearchParams().get("highlight_post")) || null;
  const [posts, setPosts] = useState<FeedPost[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/posts?group=${group.id}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!data.success) throw new Error();
        if (active) setPosts(data.posts);
      })
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [group.id]);

  return (
    <div className="space-y-4">
      {viewer && (
        <div className="max-w-[820px] mx-auto">
          <PostComposer
            user={viewer}
            compact
            target={{ groupId: group.id }}
            placeholder={`Share something with ${group.name}...`}
            blocked={
              group.can.includes("threads")
                ? null
                : group.isMember
                  ? "Your role in this group can't post on the wall."
                  : "Join the group to post on its wall."
            }
            onPosted={(post) => setPosts((prev) => [post, ...(prev ?? [])])}
          />
        </div>
      )}
      {failed ? (
        <p role="alert" className="text-center text-sm font-medium text-red-700">
          Could not load the wall. Please refresh the page.
        </p>
      ) : !posts ? (
        <div aria-label="Loading" className="max-w-[820px] mx-auto space-y-6">
          {[0, 1].map((i) => (
            <div key={i} className="h-[200px] rounded-[30px] bg-gray-200/70 animate-pulse" />
          ))}
        </div>
      ) : (
        <PostFeed
          posts={posts}
          setPosts={(next) =>
            setPosts((prev) => (typeof next === "function" ? next(prev ?? []) : next))
          }
          currentUserId={viewer?.id ?? null}
          currentUserRole={viewer?.role ?? ""}
          canModerate={group.can.includes("moderate")}
          blocked={viewer ? talkBlock(group) : "Log in to like and comment."}
          highlightPostId={highlight}
        />
      )}
    </div>
  );
}

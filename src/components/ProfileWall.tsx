"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Camera, MessageSquare, UserCheck, UserMinus, UserPlus } from "lucide-react";
import { BioItem } from "@/lib/constants";
import ProfileCover from "./ProfileCover";
import PostComposer from "./PostComposer";
import PostFeed, { FeedPost } from "./PostFeed";
import { sendForm } from "@/lib/upload-client";

interface ProfileData {
  id: number;
  fullName: string;
  gender: string;
  birthdate: string;
  country: string;
  avatarUrl: string;
  coverUrl: string;
  coverX: number;
  coverY: number;
  customBios: BioItem[];
  isOnline: boolean;
  relationship: "self" | "friends" | "request_sent" | "request_received" | "none";
  profileViews?: number;
}

interface FriendConnection {
  id: number;
  fullName: string;
  avatarUrl: string;
  isOnline: boolean;
}

interface ProfileWallProps {
  currentUserId: number;
  currentUserName: string;
  currentUserAvatar: string;
  currentUserRole: string;
  profileUserId: number;
}

export default function ProfileWall({
  currentUserId,
  currentUserName,
  currentUserAvatar,
  currentUserRole,
  profileUserId,
}: ProfileWallProps) {
  const searchParams = useSearchParams();
  const highlightPostId = searchParams.get("highlight_post")
    ? Number(searchParams.get("highlight_post"))
    : null;

  const isSelf = currentUserId === profileUserId;

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [friends, setFriends] = useState<FriendConnection[]>([]);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(true);

  // Bio editing
  const [editingBio, setEditingBio] = useState(false);
  const [bioDraft, setBioDraft] = useState<BioItem[]>([]);
  const [savingBio, setSavingBio] = useState(false);

  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      fetch(`/api/profile/${profileUserId}`, { cache: "no-store" }).then((r) => r.json()),
      fetch(`/api/friends?action=friends&userId=${profileUserId}`, { cache: "no-store" }).then((r) => r.json()),
      fetch(`/api/posts?userId=${profileUserId}`, { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(([profRes, frRes, postRes]) => {
        if (!active) return;
        if (profRes.success && profRes.profile) {
          setProfile(profRes.profile);
          setBioDraft(profRes.profile.customBios);
        }
        if (frRes.success) setFriends(frRes.friends || []);
        if (postRes.success) setPosts(postRes.posts || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    if (!isSelf) {
      fetch("/api/profile/views", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileUserId }),
      }).catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [profileUserId, isSelf]);

  const handlePhotoUpload = async (file: File, kind: "avatar" | "cover") => {
    const fd = new FormData();
    fd.append(kind === "avatar" ? "profile_photo" : "cover_photo", file);
    const endpoint = kind === "avatar" ? "/api/profile/photo" : "/api/profile/cover";
    try {
      const res = await sendForm(endpoint, fd, {
        profile_photo: "profile_photos",
        cover_photo: "cover_photos",
      });
      const data = await res.json();
      if (data.success && data.url) {
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                ...(kind === "avatar" ? { avatarUrl: data.url } : { coverUrl: data.url, coverX: 50, coverY: 50 }),
              }
            : prev
        );
        return true;
      }
      alert(data.error || "Upload failed.");
    } catch {
      alert("Upload failed.");
    }
    return false;
  };

  const handleSaveBio = async () => {
    setSavingBio(true);
    try {
      const res = await fetch("/api/profile/bio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: bioDraft }),
      });
      const data = await res.json();
      if (data.success && data.items) {
        setProfile((prev) => (prev ? { ...prev, customBios: data.items } : prev));
        setBioDraft(data.items);
        setEditingBio(false);
      }
    } finally {
      setSavingBio(false);
    }
  };

  const handleFriendAction = async (
    type: "send_request" | "cancel_request" | "accept" | "unfriend"
  ) => {
    const res = await fetch("/api/friends", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, userId: profileUserId }),
    });
    const data = await res.json();
    if (data.success) {
      const nextRel =
        type === "send_request"
          ? "request_sent"
          : type === "accept"
          ? "friends"
          : "none";
      setProfile((prev) => (prev ? { ...prev, relationship: nextRel } : prev));
    } else {
      alert(data.error || "Action failed.");
    }
  };

  if (loading) {
    return (
      <div className="max-w-[1280px] mx-auto px-6 py-20 text-center text-gray-500">
        Loading profile...
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="max-w-[600px] mx-auto px-6 py-20 text-center">
        <div className="fs-card rounded-[24px] p-10">
          <h2 className="text-2xl font-bold text-gray-800">Profile not found</h2>
          <Link
            href="/dashboard"
            className="inline-block mt-4 px-5 py-2 rounded-full text-white font-semibold"
            style={{ backgroundColor: "var(--theme-color)" }}
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const canPostOnWall = isSelf || profile.relationship === "friends";

  return (
    <div className="w-full">
      <ProfileCover
        url={profile.coverUrl}
        x={profile.coverX}
        y={profile.coverY}
        canEdit={isSelf}
        onUpload={(file) => handlePhotoUpload(file, "cover")}
        onMoved={(coverX, coverY) =>
          setProfile((prev) => (prev ? { ...prev, coverX, coverY } : prev))
        }
      />

      {/* Overlapping Profile Photo + Bio Strip + CTA Buttons */}
      <div className="max-w-[1340px] mx-auto px-6">
        <div className="flex flex-col lg:flex-row items-center lg:items-end justify-between gap-6 -mt-[120px] relative z-10">
          {/* Portrait Profile Photo */}
          <div className="relative w-[210px] h-[260px] rounded-[20px] overflow-hidden shadow-xl border-4 border-white bg-gray-100 shrink-0 group">
            <img
              src={profile.avatarUrl}
              alt={profile.fullName}
              className="w-full h-full object-cover"
            />
            {isSelf && (
              <>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handlePhotoUpload(f, "avatar");
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  className="absolute inset-0 bg-black/50 text-white flex flex-col items-center justify-center gap-1.5 opacity-0 group-hover:opacity-100 transition cursor-pointer text-sm font-semibold"
                >
                  <Camera className="w-5 h-5" />
                  Change Photo
                </button>
                {typeof profile.profileViews === "number" && (
                  <div className="absolute bottom-2.5 right-2.5 px-3 py-1 rounded-xl bg-black/60 backdrop-blur text-white text-xs font-semibold shadow">
                    {profile.profileViews}{" "}
                    {profile.profileViews === 1 ? "view" : "views"}
                  </div>
                )}
              </>
            )}
          </div>

          {/* 4-Column Bio Strip */}
          <div className="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-4 text-center py-4 px-2 w-full bg-white/80 backdrop-blur rounded-[24px] lg:bg-transparent lg:backdrop-blur-none">
            <div>
              <div
                className="text-sm font-bold uppercase tracking-wide mb-1.5"
                style={{ color: "var(--bio-label-color)" }}
              >
                Name
              </div>
              <div
                className="text-lg font-medium"
                style={{ color: "var(--bio-value-color)" }}
              >
                {profile.fullName}
              </div>
            </div>
            <div>
              <div
                className="text-sm font-bold uppercase tracking-wide mb-1.5"
                style={{ color: "var(--bio-label-color)" }}
              >
                Gender
              </div>
              <div
                className="text-lg font-medium capitalize"
                style={{ color: "var(--bio-value-color)" }}
              >
                {profile.gender || "—"}
              </div>
            </div>
            <div>
              <div
                className="text-sm font-bold uppercase tracking-wide mb-1.5"
                style={{ color: "var(--bio-label-color)" }}
              >
                Birthdate
              </div>
              <div
                className="text-lg font-medium"
                style={{ color: "var(--bio-value-color)" }}
              >
                {profile.birthdate || "—"}
              </div>
            </div>
            <div>
              <div
                className="text-sm font-bold uppercase tracking-wide mb-1.5"
                style={{ color: "var(--bio-label-color)" }}
              >
                Country
              </div>
              <div
                className="text-lg font-medium"
                style={{ color: "var(--bio-value-color)" }}
              >
                {profile.country || "—"}
              </div>
            </div>
          </div>

          {/* Photos & Relationship Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 pb-4 shrink-0">
            <Link
              href={isSelf ? "/photos" : `/photos?userId=${profile.id}`}
              className="inline-flex items-center justify-center px-7 h-[46px] rounded-[30px] text-white font-semibold border-2 transition hover:bg-white cursor-pointer"
              style={{
                backgroundColor: "var(--theme-color)",
                borderColor: "var(--theme-color)",
              }}
            >
              Photos
            </Link>

            {!isSelf && profile.relationship === "none" && (
              <button
                type="button"
                onClick={() => handleFriendAction("send_request")}
                className="inline-flex items-center gap-1.5 px-5 h-[46px] rounded-[30px] bg-white font-semibold border-2 cursor-pointer hover:opacity-80"
                style={{
                  borderColor: "var(--theme-color)",
                  color: "var(--theme-color)",
                }}
              >
                <UserPlus className="w-4 h-4" />
                Add Friend
              </button>
            )}
            {!isSelf && profile.relationship === "request_sent" && (
              <button
                type="button"
                onClick={() => handleFriendAction("cancel_request")}
                className="inline-flex items-center gap-1.5 px-5 h-[46px] rounded-[30px] bg-gray-100 text-gray-700 font-semibold border border-gray-300 cursor-pointer hover:bg-gray-200"
              >
                <UserMinus className="w-4 h-4" />
                Cancel Request
              </button>
            )}
            {!isSelf && profile.relationship === "request_received" && (
              <button
                type="button"
                onClick={() => handleFriendAction("accept")}
                className="inline-flex items-center gap-1.5 px-5 h-[46px] rounded-[30px] bg-green-600 text-white font-semibold cursor-pointer hover:bg-green-700"
              >
                <UserCheck className="w-4 h-4" />
                Accept Request
              </button>
            )}
            {!isSelf && profile.relationship === "friends" && (
              <>
                <Link
                  href={`/messages?with=${profile.id}`}
                  className="inline-flex items-center gap-1.5 px-5 h-[46px] rounded-[30px] bg-white font-semibold border-2 hover:opacity-80"
                  style={{
                    borderColor: "var(--theme-color)",
                    color: "var(--theme-color)",
                  }}
                >
                  <MessageSquare className="w-4 h-4" />
                  Message
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    if (confirm(`Unfriend ${profile.fullName}?`)) {
                      handleFriendAction("unfriend");
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 h-[46px] rounded-[30px] bg-red-50 text-red-600 font-semibold hover:bg-red-100 cursor-pointer text-sm"
                >
                  Unfriend
                </button>
              </>
            )}
          </div>
        </div>

        {/* 3-Column Upper Wall */}
        <section className="grid grid-cols-1 lg:grid-cols-[340px_1fr_320px] gap-6 mt-8 mb-10">
          {/* LEFT: About Me */}
          <div className="fs-card rounded-[30px] p-6 flex flex-col min-h-[250px]">
            <div className="flex items-center justify-between mb-4">
              <h2
                className="text-lg font-bold"
                style={{ color: "var(--theme-color)" }}
              >
                About Me
              </h2>
              {isSelf && (
                <button
                  type="button"
                  disabled={savingBio}
                  onClick={() => (editingBio ? handleSaveBio() : setEditingBio(true))}
                  className="px-4 py-1 rounded-full text-xs font-semibold text-white cursor-pointer hover:opacity-90"
                  style={{ backgroundColor: "var(--theme-color)" }}
                >
                  {editingBio ? (savingBio ? "Saving..." : "Save") : "Edit"}
                </button>
              )}
            </div>
            <div className="space-y-2.5 flex-1">
              {(editingBio ? bioDraft : profile.customBios).map((item, idx) =>
                editingBio ? (
                  <div key={idx} className="grid grid-cols-[110px_1fr] gap-2">
                    <input
                      type="text"
                      value={item.label}
                      onChange={(e) => {
                        const copy = [...bioDraft];
                        copy[idx] = { ...copy[idx], label: e.target.value };
                        setBioDraft(copy);
                      }}
                      className="px-2.5 py-1 rounded-lg border border-gray-300 text-xs font-semibold"
                    />
                    <input
                      type="text"
                      value={item.value}
                      onChange={(e) => {
                        const copy = [...bioDraft];
                        copy[idx] = { ...copy[idx], value: e.target.value };
                        setBioDraft(copy);
                      }}
                      className="px-2.5 py-1 rounded-lg border border-gray-300 text-xs"
                    />
                  </div>
                ) : (
                  <div key={idx} className="text-sm text-gray-700 leading-snug">
                    <span
                      className="font-bold mr-1"
                      style={{ color: "var(--theme-color)" }}
                    >
                      {item.label}
                    </span>
                    {item.value}
                  </div>
                )
              )}
            </div>
          </div>

          {/* MIDDLE: Post Composer */}
          <PostComposer
            key={profileUserId}
            user={{ fullName: currentUserName, avatarUrl: currentUserAvatar }}
            target={{ targetUserId: profileUserId }}
            placeholder={
              isSelf ? "What's on your mind?" : `Post on ${profile.fullName}'s wall...`
            }
            blocked={
              canPostOnWall ? null : `Add ${profile.fullName} as a friend to post on their wall.`
            }
            onPosted={(post) => setPosts((prev) => [post, ...prev])}
          />

          {/* RIGHT: My Connections */}
          <div className="fs-card rounded-[30px] p-6 flex flex-col min-h-[250px]">
            <div className="flex items-center justify-between mb-4">
              <h2
                className="text-lg font-bold"
                style={{ color: "var(--theme-color)" }}
              >
                My Connections
              </h2>
              <Link
                href="/friends"
                className="px-3.5 py-1 rounded-full text-xs font-semibold text-white hover:opacity-90"
                style={{ backgroundColor: "var(--theme-color)" }}
              >
                See more
              </Link>
            </div>
            {friends.length === 0 ? (
              <p className="text-sm text-gray-400">No connections yet.</p>
            ) : (
              <div className="flex flex-wrap gap-3.5">
                {friends.slice(0, 12).map((f) => (
                  <Link
                    key={f.id}
                    href={`/profile/${f.id}`}
                    className="relative group"
                    title={f.fullName}
                  >
                    <img
                      src={f.avatarUrl}
                      alt={f.fullName}
                      className="w-[56px] h-[56px] rounded-full object-cover border-2 border-white shadow group-hover:scale-105 transition"
                    />
                    {f.isOnline && <span className="fs-online-dot" />}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Wall Posts Feed */}
        <PostFeed
          posts={posts}
          setPosts={setPosts}
          currentUserId={currentUserId}
          currentUserRole={currentUserRole}
          highlightPostId={highlightPostId}
        />
      </div>
    </div>
  );
}

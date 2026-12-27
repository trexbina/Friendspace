"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { CircleHelp, CircleUserRound, Newspaper, Search } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import TutorialVideoDialog from "@/components/TutorialVideoDialog";
import { Users } from "@/components/animate-ui/icons/users";
import { MessageCircle } from "@/components/animate-ui/icons/message-circle";
import { Bell } from "@/components/animate-ui/icons/bell";
import { Settings } from "@/components/animate-ui/icons/settings";
import { LogOut } from "@/components/animate-ui/icons/log-out";
import { Sparkles } from "@/components/animate-ui/icons/sparkles";

interface NavbarProps {
  role: string;
  /** Opens the tutorial video right away, for new sign-ups. */
  welcome?: boolean;
}

interface SearchUser {
  id: number;
  fullName: string;
  email: string;
  avatarUrl: string;
}

export default function Navbar({ role, welcome = false }: NavbarProps) {
  const [tutorial, setTutorial] = useState<"welcome" | "again" | null>(welcome ? "welcome" : null);
  const closeTutorial = () => {
    if (tutorial === "welcome") {
      // If this fails, the video simply opens again next time.
      fetch("/api/account/tutorial", { method: "POST", keepalive: true }).catch(() => {});
    }
    setTutorial(null);
  };
  const router = useRouter();
  const pathname = usePathname();
  const [activityUnread, setActivityUnread] = useState(0);
  const [messagesUnread, setMessagesUnread] = useState(0);
  const [hovered, setHovered] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchUser[]>([]);
  const [showResults, setShowResults] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Initial unread counts + SSE live listeners
  useEffect(() => {
    let active = true;

    const loadCounts = async () => {
      try {
        const [actRes, msgRes] = await Promise.all([
          fetch("/api/activity?limit=1", { cache: "no-store" }),
          fetch("/api/messages/unread", { cache: "no-store" }),
        ]);
        if (actRes.ok && active) {
          const data = await actRes.json();
          setActivityUnread(Number(data.unreadCount || 0));
        }
        if (msgRes.ok && active) {
          const data = await msgRes.json();
          setMessagesUnread(Number(data.unreadTotal || 0));
        }
      } catch {
        // ignore network errors
      }
    };
    loadCounts();

    const actSource = new EventSource("/api/activity/stream");
    actSource.addEventListener("notification", () => {
      if (active) setActivityUnread((c) => c + 1);
    });

    const msgSource = new EventSource("/api/messages/stream");
    msgSource.addEventListener("message", () => {
      fetch("/api/messages/unread", { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => {
          if (active && d.success) setMessagesUnread(Number(d.unreadTotal || 0));
        })
        .catch(() => {});
    });

    const onRefreshBadges = () => loadCounts();
    window.addEventListener("fs:refresh-badges", onRefreshBadges);

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") loadCounts();
    }, 30000);

    return () => {
      active = false;
      actSource.close();
      msgSource.close();
      clearInterval(interval);
      window.removeEventListener("fs:refresh-badges", onRefreshBadges);
    };
  }, [pathname]);

  // Debounced live user search
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setShowResults(false);
      return;
    }

    const timer = setTimeout(async () => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      try {
        const res = await fetch(
          `/api/friends?action=search&q=${encodeURIComponent(trimmed)}`,
          { signal: ctrl.signal }
        );
        if (!res.ok) return;
        const data = await res.json();
        setResults(Array.isArray(data.users) ? data.users.slice(0, 8) : []);
        setShowResults(true);
      } catch {
        // aborted or failed
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query]);

  // Close search dropdown on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowResults(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/");
      router.refresh();
    }
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setShowResults(false);
    } else if (e.key === "Enter" && results.length > 0) {
      e.preventDefault();
      setShowResults(false);
      setQuery("");
      router.push(`/profile/${results[0].id}`);
    }
  };

  const badgeText = (n: number) => (n > 99 ? "99+" : String(n));

  const iconBtnClass = (isActive: boolean) =>
    cn(
      buttonVariants({ variant: "ghost", size: "icon" }),
      "relative w-9 h-10 sm:w-11 sm:h-11 [&_svg]:size-[22px]! sm:[&_svg]:size-6! rounded-full transition-colors hover:bg-black/5 cursor-pointer",
      isActive && "bg-black/5 ring-1 ring-black/10"
    );

  return (
    <header className="relative z-40 w-full bg-white/90 backdrop-blur border-b border-gray-200/70">
      <div className="px-3 sm:px-5 py-2 sm:py-0 sm:h-[68px] flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-0 gap-y-2 sm:gap-3 lg:gap-5">
        <Link
          href="/dashboard"
          className="flex items-center gap-2 shrink-0 hover:opacity-80 transition"
        >
          <img
            src="/images/smiley-blue.png"
            alt="Thinkspace"
            width={28}
            height={28}
            className="w-7 h-7 object-contain"
          />
          <span
            className="font-bold text-lg tracking-tight hidden lg:inline"
            style={{ color: "var(--theme-color)" }}
          >
            Thinkspace
          </span>
        </Link>

        <TooltipProvider delay={150}>
          {/* Left: the pages */}
          <nav aria-label="Pages" className="contents sm:flex sm:items-center sm:gap-1.5">
            {/* Share Space */}
            <Tooltip>
              <TooltipTrigger
                render={
                  <Link
                    href="/sharespace"
                    aria-label="Share Space"
                    className={iconBtnClass(pathname?.startsWith("/sharespace"))}
                    style={{ color: "var(--theme-color)" }}
                    onMouseEnter={() => setHovered("sharespace")}
                    onMouseLeave={() => setHovered(null)}
                  />
                }
              >
                <Sparkles size={20} animate={hovered === "sharespace"} />
              </TooltipTrigger>
              <TooltipContent side="bottom">Share Space</TooltipContent>
            </Tooltip>

            {/* Threads */}
            <Tooltip>
              <TooltipTrigger
                render={
                  <Link
                    href="/threads"
                    aria-label="Threads"
                    className={iconBtnClass(pathname?.startsWith("/threads"))}
                    style={{ color: "var(--theme-color)" }}
                  />
                }
              >
                <Newspaper />
              </TooltipTrigger>
              <TooltipContent side="bottom">Threads</TooltipContent>
            </Tooltip>

            {/* Find Friends */}
            <Tooltip>
              <TooltipTrigger
                render={
                  <Link
                    href="/friends"
                    aria-label="Find Friends"
                    className={iconBtnClass(pathname === "/friends")}
                    style={{ color: "var(--theme-color)" }}
                    onMouseEnter={() => setHovered("friends")}
                    onMouseLeave={() => setHovered(null)}
                  />
                }
              >
                <Users size={20} animate={hovered === "friends"} />
              </TooltipTrigger>
              <TooltipContent side="bottom">Find Friends</TooltipContent>
            </Tooltip>

            {/* Messages */}
            <Tooltip>
              <TooltipTrigger
                render={
                  <Link
                    href="/messages"
                    aria-label="Messages"
                    className={iconBtnClass(pathname === "/messages")}
                    style={{ color: "var(--theme-color)" }}
                    onMouseEnter={() => setHovered("messages")}
                    onMouseLeave={() => setHovered(null)}
                  />
                }
              >
                <MessageCircle size={20} animate={hovered === "messages"} />
                {messagesUnread > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold text-white bg-[#e33b2f] ring-2 ring-white">
                    {badgeText(messagesUnread)}
                  </span>
                )}
              </TooltipTrigger>
              <TooltipContent side="bottom">Messages</TooltipContent>
            </Tooltip>

            {/* Activity */}
            <Tooltip>
              <TooltipTrigger
                render={
                  <Link
                    href="/activity"
                    aria-label="Activity"
                    className={iconBtnClass(pathname === "/activity")}
                    style={{ color: "var(--theme-color)" }}
                    onMouseEnter={() => setHovered("activity")}
                    onMouseLeave={() => setHovered(null)}
                  />
                }
              >
                <Bell size={20} animate={hovered === "activity"} />
                {activityUnread > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold text-white bg-[#e33b2f] ring-2 ring-white">
                    {badgeText(activityUnread)}
                  </span>
                )}
              </TooltipTrigger>
              <TooltipContent side="bottom">Activity</TooltipContent>
            </Tooltip>

          </nav>

          {/* Right: search and settings. On phones the search gets its own row. */}
          <div className="contents sm:flex sm:items-center sm:gap-1.5 sm:ml-auto">
          {/* Live User Search */}
          <div ref={searchRef} className="relative order-last basis-[calc(100%-2.75rem)] sm:order-none sm:basis-auto">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => results.length > 0 && setShowResults(true)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search..."
                className="w-full sm:w-[120px] md:w-[170px] lg:w-[230px] pl-9 pr-3 py-2 rounded-full border-2 border-[#cececebe] bg-white text-sm text-gray-700 outline-none focus:border-[var(--theme-color)] transition"
              />
            </div>

            {showResults && (
              <div className="absolute right-0 mt-2 w-[300px] max-h-[360px] overflow-y-auto bg-white rounded-[14px] shadow-xl border border-gray-200 py-1.5 z-50">
                {results.length === 0 ? (
                  <div className="px-4 py-3 text-sm text-gray-500">
                    No users found.
                  </div>
                ) : (
                  results.map((u) => (
                    <Link
                      key={u.id}
                      href={`/profile/${u.id}`}
                      onClick={() => {
                        setShowResults(false);
                        setQuery("");
                      }}
                      className="flex items-center gap-3 px-3 py-2 hover:bg-gray-50 transition"
                    >
                      <img
                        src={u.avatarUrl}
                        alt={u.fullName}
                        className="w-[40px] h-[40px] rounded-full object-cover shrink-0 border border-gray-200"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-gray-800 truncate">
                          {u.fullName}
                        </div>
                        <div className="text-xs text-gray-500 truncate">
                          {u.email}
                        </div>
                      </div>
                    </Link>
                  ))
                )}
              </div>
            )}
          </div>

            {/* Tutorial video. On phones it sits next to the search. */}
            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    type="button"
                    onClick={() => setTutorial("again")}
                    aria-label="Watch the tutorial"
                    className={cn(iconBtnClass(false), "order-last sm:order-none")}
                    style={{ color: "var(--theme-color)" }}
                  />
                }
              >
                <CircleHelp />
              </TooltipTrigger>
              <TooltipContent side="bottom">Watch the tutorial</TooltipContent>
            </Tooltip>

            {/* Account */}
            <Tooltip>
              <TooltipTrigger
                render={
                  <Link
                    href="/settings"
                    aria-label="Account settings"
                    className={iconBtnClass(pathname === "/settings")}
                    style={{ color: "var(--theme-color)" }}
                  />
                }
              >
                <CircleUserRound />
              </TooltipTrigger>
              <TooltipContent side="bottom">Account settings</TooltipContent>
            </Tooltip>

            {/* Admin */}
            {role === "admin" && (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Link
                      href="/admin"
                      aria-label="Admin Portal"
                      className={iconBtnClass(pathname === "/admin")}
                      style={{ color: "var(--theme-color)" }}
                      onMouseEnter={() => setHovered("admin")}
                      onMouseLeave={() => setHovered(null)}
                    />
                  }
                >
                  <Settings size={20} animate={hovered === "admin"} />
                </TooltipTrigger>
                <TooltipContent side="bottom">Admin Portal</TooltipContent>
              </Tooltip>
            )}

            {/* Logout */}
            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    type="button"
                    onClick={handleLogout}
                    aria-label="Logout"
                    className={cn(
                      iconBtnClass(false),
                      "hover:text-red-600 hover:bg-red-50"
                    )}
                    style={{ color: "var(--theme-color)" }}
                    onMouseEnter={() => setHovered("logout")}
                    onMouseLeave={() => setHovered(null)}
                  />
                }
              >
                <LogOut size={20} animate={hovered === "logout"} />
              </TooltipTrigger>
              <TooltipContent side="bottom">Logout</TooltipContent>
            </Tooltip>
          </div>
        </TooltipProvider>
        <TutorialVideoDialog
          open={tutorial !== null}
          onClose={closeTutorial}
          welcome={tutorial === "welcome"}
        />
      </div>
    </header>
  );
}

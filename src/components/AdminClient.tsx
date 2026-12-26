"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BarChart3, FileText, Flag, Settings, Users } from "lucide-react";

type Tab = "dashboard" | "users" | "posts" | "reports" | "settings";

interface OverviewData {
  totalUsers: number;
  totalPosts: number;
  totalReports: number;
  activeToday: number;
  newUsersThisWeek: number;
}

interface AdminUser {
  id: number;
  name: string;
  email: string;
  role: string;
  status: string;
  createdAt: string;
  lastActive: string | null;
}

interface AdminPost {
  id: number;
  authorId: number;
  author: string;
  content: string;
  likes: number;
  comments: number;
  createdAt: string;
}

interface AdminReport {
  id: number;
  reason: string;
  status: string;
  reportedBy: string;
  reportedUser: string;
  reportedPostId: number | null;
  createdAt: string;
}

const SETTING_LABELS: Array<{ key: string; label: string; desc: string }> = [
  { key: "push-notifications", label: "Push Notifications", desc: "Send instant browser notifications for activity" },
  { key: "email-notifications", label: "Email Notifications", desc: "Send digest and security alert emails" },
  { key: "auto-approve-posts", label: "Auto-Approve Posts", desc: "Publish user posts without pre-moderation" },
  { key: "two-factor-auth", label: "Two-Factor Authentication", desc: "Encourage 2FA for privileged accounts" },
  { key: "login-alerts", label: "Login Alerts", desc: "Notify admins of unusual sign-in events" },
];

export default function AdminClient({ currentUserId }: { currentUserId: number }) {
  const [tab, setTab] = useState<Tab>("dashboard");
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [posts, setPosts] = useState<AdminPost[]>([]);
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [settings, setSettings] = useState<Record<string, boolean>>({});

  const loadTab = useCallback(async (t: Tab) => {
    if (t === "dashboard") {
      const r = await fetch("/api/admin/overview", { cache: "no-store" });
      const d = await r.json();
      if (d.success) setOverview(d.data);
    } else if (t === "users") {
      const r = await fetch("/api/admin/users", { cache: "no-store" });
      const d = await r.json();
      if (d.success) setUsers(d.data.users || []);
    } else if (t === "posts") {
      const r = await fetch("/api/admin/posts", { cache: "no-store" });
      const d = await r.json();
      if (d.success) setPosts(d.data.posts || []);
    } else if (t === "reports") {
      const r = await fetch("/api/admin/reports", { cache: "no-store" });
      const d = await r.json();
      if (d.success) setReports(d.data.reports || []);
    } else if (t === "settings") {
      const r = await fetch("/api/admin/settings", { cache: "no-store" });
      const d = await r.json();
      if (d.success) setSettings(d.data.settings || {});
    }
  }, []);

  useEffect(() => {
    loadTab(tab);
  }, [tab, loadTab]);

  const updateUserStatus = async (userId: number, status: string) => {
    const r = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, status }),
    });
    const d = await r.json();
    if (d.success) loadTab("users");
    else alert(d.message || "Update failed");
  };

  const deleteUser = async (userId: number) => {
    if (!confirm("Permanently delete this user and all their content?")) return;
    const r = await fetch(`/api/admin/users?userId=${userId}`, { method: "DELETE" });
    const d = await r.json();
    if (d.success) loadTab("users");
    else alert(d.message || "Delete failed");
  };

  const editPost = async (post: AdminPost) => {
    const next = prompt("Edit post content:", post.content);
    if (next === null) return;
    const r = await fetch("/api/admin/posts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ postId: post.id, content: next }),
    });
    const d = await r.json();
    if (d.success) loadTab("posts");
  };

  const deletePost = async (postId: number) => {
    if (!confirm("Delete this post?")) return;
    const r = await fetch(`/api/admin/posts?postId=${postId}`, { method: "DELETE" });
    const d = await r.json();
    if (d.success) loadTab("posts");
  };

  const handleReport = async (reportId: number, action: "resolve" | "reject") => {
    const r = await fetch("/api/admin/reports", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportId, action }),
    });
    const d = await r.json();
    if (d.success) loadTab("reports");
  };

  const toggleSetting = async (key: string, value: boolean) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, value }),
    });
  };

  const navItems: Array<{ id: Tab; label: string; icon: React.ReactNode }> = [
    { id: "dashboard", label: "Dashboard", icon: <BarChart3 className="w-4 h-4" /> },
    { id: "users", label: "Users", icon: <Users className="w-4 h-4" /> },
    { id: "posts", label: "Posts", icon: <FileText className="w-4 h-4" /> },
    { id: "reports", label: "Reports", icon: <Flag className="w-4 h-4" /> },
    { id: "settings", label: "Settings", icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <div className="max-w-[1500px] mx-auto px-4 sm:px-6 py-8 flex flex-col lg:flex-row gap-6">
      {/* Sidebar */}
      <aside
        className="w-full lg:w-[230px] shrink-0 rounded-[16px] p-5 text-white shadow-xl h-fit"
        style={{ backgroundColor: "var(--theme-color)" }}
      >
        <h2 className="text-xl font-bold mb-6 px-2">Admin Portal</h2>
        <nav className="flex lg:flex-col gap-1.5 overflow-x-auto">
          {navItems.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer whitespace-nowrap ${
                  active
                    ? "bg-[#eaf4ff] text-[#2a6fbe]"
                    : "text-white/90 hover:bg-white/15"
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Content */}
      <section className="flex-1 bg-white rounded-[16px] shadow-xl border border-gray-200 p-6 sm:p-8 min-h-[640px] overflow-hidden">
        <h1
          className="text-3xl font-bold mb-6 capitalize"
          style={{ color: "var(--theme-color)" }}
        >
          {tab === "dashboard" ? "Overview" : tab}
        </h1>

        {tab === "dashboard" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
            <MetricCard
              label="Total Users"
              value={overview?.totalUsers ?? "—"}
              sub={`+${overview?.newUsersThisWeek ?? 0} this week`}
            />
            <MetricCard
              label="Active Today (24h)"
              value={overview?.activeToday ?? "—"}
              sub="Unique logins"
            />
            <MetricCard
              label="Total Posts"
              value={overview?.totalPosts ?? "—"}
              sub="Across all walls"
            />
            <MetricCard
              label="Pending Reports"
              value={overview?.totalReports ?? "—"}
              sub="Awaiting moderation"
              danger
            />
          </div>
        )}

        {tab === "users" && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="text-white text-left" style={{ backgroundColor: "var(--theme-color)" }}>
                  <th className="p-3 rounded-tl-lg">Name</th>
                  <th className="p-3">Email</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Registered</th>
                  <th className="p-3 rounded-tr-lg">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-gray-50">
                    <td className="p-3 font-semibold text-gray-900">{u.name}</td>
                    <td className="p-3 text-gray-600">{u.email}</td>
                    <td className="p-3 capitalize text-gray-600">{u.role}</td>
                    <td className="p-3">
                      <select
                        disabled={u.id === currentUserId}
                        value={u.status}
                        onChange={(e) => updateUserStatus(u.id, e.target.value)}
                        className="px-2 py-1 rounded border border-gray-300 text-xs bg-white disabled:opacity-50"
                      >
                        <option value="active">active</option>
                        <option value="inactive">inactive</option>
                        <option value="suspended">suspended</option>
                        <option value="banned">banned</option>
                      </select>
                    </td>
                    <td className="p-3 text-gray-500 text-xs">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                    <td className="p-3">
                      {u.id !== currentUserId ? (
                        <button
                          type="button"
                          onClick={() => deleteUser(u.id)}
                          className="px-3 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                        >
                          Delete
                        </button>
                      ) : (
                        <span className="text-xs text-gray-400">You</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "posts" && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="text-white text-left" style={{ backgroundColor: "var(--theme-color)" }}>
                  <th className="p-3 rounded-tl-lg">Content</th>
                  <th className="p-3">Author</th>
                  <th className="p-3">Date</th>
                  <th className="p-3">Engagement</th>
                  <th className="p-3 rounded-tr-lg">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {posts.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50">
                    <td className="p-3 max-w-[340px]">
                      <p className="line-clamp-2 text-gray-800">{p.content || "(media only)"}</p>
                    </td>
                    <td className="p-3 text-gray-700 font-medium">{p.author}</td>
                    <td className="p-3 text-gray-500 text-xs">
                      {new Date(p.createdAt).toLocaleDateString()}
                    </td>
                    <td className="p-3 text-xs text-gray-600">
                      {p.likes} likes · {p.comments} comments
                    </td>
                    <td className="p-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => editPost(p)}
                        className="px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => deletePost(p.id)}
                        className="px-3 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "reports" && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="text-white text-left" style={{ backgroundColor: "var(--theme-color)" }}>
                  <th className="p-3 rounded-tl-lg">ID</th>
                  <th className="p-3">Reason</th>
                  <th className="p-3">Reporter</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Date</th>
                  <th className="p-3 rounded-tr-lg">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {reports.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-10 text-center text-gray-400">
                      No reports found.
                    </td>
                  </tr>
                ) : (
                  reports.map((r) => (
                    <tr key={r.id} className="hover:bg-gray-50">
                      <td className="p-3 font-mono text-xs">#{r.id}</td>
                      <td className="p-3 capitalize font-medium text-gray-800">{r.reason}</td>
                      <td className="p-3 text-gray-600">{r.reportedBy}</td>
                      <td className="p-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${
                            r.status === "pending"
                              ? "bg-[#fff3cd] text-amber-800"
                              : r.status === "resolved"
                              ? "bg-[#e8f5e9] text-green-800"
                              : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="p-3 text-xs text-gray-500">
                        {new Date(r.createdAt).toLocaleDateString()}
                      </td>
                      <td className="p-3 flex gap-2">
                        {r.status === "pending" && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleReport(r.id, "resolve")}
                              className="px-3 py-1 rounded-full text-xs font-semibold bg-green-50 text-green-700 hover:bg-green-100 cursor-pointer"
                            >
                              Resolve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReport(r.id, "reject")}
                              className="px-3 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-700 hover:bg-gray-200 cursor-pointer"
                            >
                              Dismiss
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === "settings" && (
          <div className="space-y-4 max-w-[680px]">
            {SETTING_LABELS.map((item) => {
              const checked = Boolean(settings[item.key]);
              return (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-4 p-4 rounded-xl border border-gray-200 bg-gray-50/70"
                >
                  <div>
                    <div className="font-semibold text-gray-900">{item.label}</div>
                    <div className="text-xs text-gray-500 mt-0.5">{item.desc}</div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    onClick={() => toggleSetting(item.key, !checked)}
                    className={`w-12 h-7 rounded-full p-1 transition cursor-pointer ${
                      checked ? "" : "bg-gray-300"
                    }`}
                    style={checked ? { backgroundColor: "var(--theme-color)" } : undefined}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        checked ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function MetricCard({
  label,
  value,
  sub,
  danger,
}: {
  label: string;
  value: number | string;
  sub: string;
  danger?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-gray-200 p-6 bg-gray-50/70 shadow-sm">
      <div className="text-sm font-semibold text-gray-500">{label}</div>
      <div
        className={`text-4xl font-bold mt-2 ${
          danger ? "text-[#912d2d]" : "text-gray-900"
        }`}
      >
        {value}
      </div>
      <div className="text-xs text-gray-400 mt-2">{sub}</div>
    </div>
  );
}

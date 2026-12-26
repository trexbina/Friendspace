"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { COUNTRIES } from "@/lib/constants";

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    email: "",
    password: "",
    confirmPassword: "",
    firstname: "",
    lastname: "",
    birthdate: "",
    gender: "male",
    country: "Philippines",
  });
  const [emailStatus, setEmailStatus] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const checkEmail = async () => {
    const trimmed = form.email.trim();
    if (!trimmed || !trimmed.includes("@")) return;
    try {
      const res = await fetch(
        `/api/auth/check-email?email=${encodeURIComponent(trimmed)}`
      );
      const data = await res.json();
      setEmailStatus(data.exists ? "This email is already registered." : null);
    } catch {
      setEmailStatus(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (data.success) {
        router.push(`/welcome?name=${encodeURIComponent(data.name || form.firstname)}`);
      } else {
        setError(data.error || "Registration failed.");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen fs-hero-gradient flex items-center justify-center p-6">
      <div className="w-full max-w-[440px] bg-white rounded-[12px] p-8 shadow-2xl">
        <div className="text-center mb-6">
          <img
            src="/images/smiley-blue.png"
            alt="FriendSpace"
            className="w-12 h-12 mx-auto mb-2 object-contain"
          />
          <h1 className="text-2xl font-bold text-[rgb(62,163,221)]">
            Create your Account
          </h1>
          <p className="text-sm text-[rgb(104,144,167)] mt-1">
            Join FriendSpace and reconnect with friends
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[rgb(104,144,167)] mb-1">
                First Name
              </label>
              <input
                type="text"
                required
                value={form.firstname}
                onChange={(e) => setForm({ ...form, firstname: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-gray-300 text-sm outline-none focus:border-[#289be7]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[rgb(104,144,167)] mb-1">
                Last Name
              </label>
              <input
                type="text"
                required
                value={form.lastname}
                onChange={(e) => setForm({ ...form, lastname: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-gray-300 text-sm outline-none focus:border-[#289be7]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[rgb(104,144,167)] mb-1">
              Email
            </label>
            <input
              type="email"
              required
              value={form.email}
              onBlur={checkEmail}
              onChange={(e) => {
                setForm({ ...form, email: e.target.value });
                setEmailStatus(null);
              }}
              className="w-full px-3 py-2 rounded-md border border-gray-300 text-sm outline-none focus:border-[#289be7]"
            />
            {emailStatus && (
              <p className="text-xs text-red-600 mt-1">{emailStatus}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[rgb(104,144,167)] mb-1">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-gray-300 text-sm outline-none focus:border-[#289be7]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[rgb(104,144,167)] mb-1">
                Confirm Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={form.confirmPassword}
                onChange={(e) =>
                  setForm({ ...form, confirmPassword: e.target.value })
                }
                className="w-full px-3 py-2 rounded-md border border-gray-300 text-sm outline-none focus:border-[#289be7]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[rgb(104,144,167)] mb-1">
                Birthdate (18+)
              </label>
              <input
                type="date"
                required
                value={form.birthdate}
                onChange={(e) => setForm({ ...form, birthdate: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-gray-300 text-sm outline-none focus:border-[#289be7]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[rgb(104,144,167)] mb-1">
                Gender
              </label>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-gray-300 text-sm bg-white outline-none focus:border-[#289be7]"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[rgb(104,144,167)] mb-1">
              Country
            </label>
            <select
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
              className="w-full px-3 py-2 rounded-md border border-gray-300 text-sm bg-white outline-none focus:border-[#289be7]"
            >
              {COUNTRIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={loading || Boolean(emailStatus)}
            className="w-full py-2.5 mt-2 rounded-full bg-[rgb(62,163,221)] hover:bg-[#289be7] text-white font-semibold transition cursor-pointer disabled:opacity-60"
          >
            {loading ? "Creating account..." : "Register"}
          </button>
        </form>

        <p className="text-center text-sm text-gray-500 mt-5">
          Already have an account?{" "}
          <Link href="/" className="text-[#289be7] font-semibold hover:underline">
            Login here
          </Link>
        </p>
      </div>
    </div>
  );
}

"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const [email, setEmail] = useState(searchParams.get("email") || "");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, newPassword }),
      });
      const data = await res.json();
      if (data.success) {
        setMessage(data.message);
      } else {
        setError(data.error || "Failed to reset password.");
      }
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-[400px] bg-white rounded-[12px] p-8 shadow-2xl">
      <h1 className="text-2xl font-bold text-[rgb(62,163,221)] text-center">
        Set New Password
      </h1>
      <p className="text-sm text-[rgb(104,144,167)] text-center mt-2 mb-6">
        Enter your 6-digit code and choose a new password.
      </p>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}
      {message && (
        <div className="mb-4 p-3 rounded-lg bg-green-50 border border-green-200 text-green-700 text-sm space-y-2">
          <p>{message}</p>
          <Link href="/" className="inline-block font-semibold text-green-800 underline">
            Go to Login →
          </Link>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label className="block text-xs font-semibold text-[rgb(104,144,167)] mb-1">
            Email
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3 py-2 rounded-md border border-gray-300 text-sm outline-none focus:border-[#289be7]"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[rgb(104,144,167)] mb-1">
            6-Digit Reset Code
          </label>
          <input
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="w-full px-3 py-2 rounded-md border border-gray-300 text-sm outline-none focus:border-[#289be7]"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[rgb(104,144,167)] mb-1">
            New Password
          </label>
          <input
            type="password"
            required
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full px-3 py-2 rounded-md border border-gray-300 text-sm outline-none focus:border-[#289be7]"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 mt-2 rounded-full bg-[rgb(62,163,221)] hover:bg-[#289be7] text-white font-semibold transition cursor-pointer disabled:opacity-60"
        >
          {loading ? "Updating..." : "Update Password"}
        </button>
      </form>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen fs-hero-gradient flex items-center justify-center p-6">
      <Suspense fallback={<div className="text-white">Loading...</div>}>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}

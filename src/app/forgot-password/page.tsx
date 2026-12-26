"use client";

import React, { useState } from "react";
import Link from "next/link";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setDevCode(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (data.success) {
        setMessage(data.message);
        if (data.devCode) setDevCode(data.devCode);
      } else {
        setError(data.error || "Request failed.");
      }
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen fs-hero-gradient flex items-center justify-center p-6">
      <div className="w-full max-w-[400px] bg-white rounded-[12px] p-8 shadow-2xl">
        <h1 className="text-2xl font-bold text-[rgb(62,163,221)] text-center">
          Forgot Password
        </h1>
        <p className="text-sm text-[rgb(104,144,167)] text-center mt-2 mb-6">
          Enter your email to generate a 6-digit password reset code.
        </p>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}

        {message && (
          <div className="mb-4 p-3 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 text-sm space-y-2">
            <p>{message}</p>
            {devCode && (
              <p className="font-mono font-bold text-base">
                Local Dev Code: {devCode}
              </p>
            )}
            <Link
              href={`/reset-password?email=${encodeURIComponent(email)}`}
              className="inline-block text-[#289be7] font-semibold hover:underline"
            >
              Proceed to Reset Password →
            </Link>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[rgb(104,144,167)] mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3 py-2.5 rounded-md border border-gray-300 text-sm outline-none focus:border-[#289be7]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-full bg-[rgb(62,163,221)] hover:bg-[#289be7] text-white font-semibold transition cursor-pointer disabled:opacity-60"
          >
            {loading ? "Sending..." : "Send Reset Code"}
          </button>
        </form>

        <div className="text-center mt-5 text-sm">
          <Link href="/" className="text-[#289be7] hover:underline">
            Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
}

"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function LoginClient() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, rememberMe }),
      });
      const data = await res.json();
      if (data.success && data.redirect) {
        router.push(data.redirect);
        router.refresh();
      } else {
        setError(data.error || "Login failed");
      }
    } catch {
      setError("Network error while logging in.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Curved aqua-to-cobalt Hero Header matching FriendSpace PHP index.php */}
      <section className="fs-hero-gradient w-full min-h-[430px] rounded-b-[60px] shadow-[inset_0_0_7px_rgba(22,96,180,0.64)] px-6 py-12 flex items-center">
        <div className="max-w-[1160px] mx-auto w-full flex flex-col lg:flex-row items-center justify-between gap-12">
          {/* Left Branding */}
          <div className="flex flex-col items-center lg:items-start text-center lg:text-left">
            <div className="flex items-center gap-5">
              <img
                src="/images/smiley.png"
                alt="FriendSpace smiley"
                width={96}
                height={96}
                className="w-[84px] h-[84px] sm:w-[100px] sm:h-[100px] object-contain"
              />
              <div>
                <div className="text-white text-[1.9rem] sm:text-[2.3rem] font-normal leading-tight">
                  Welcome to..
                </div>
                <h1 className="text-white text-[3.2rem] sm:text-[5rem] font-bold leading-none tracking-tight">
                  FriendSpace
                </h1>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-center lg:justify-start gap-4">
              <span className="text-white text-[1.15rem]">
                Don&apos;t have an account yet?
              </span>
              <Link
                href="/register"
                className="inline-flex items-center justify-center px-6 h-[38px] rounded-[20px] bg-white text-[#26a7ce] text-[0.95rem] font-medium hover:bg-[#289be7] hover:text-white transition shadow-sm"
              >
                Register
              </Link>
            </div>
          </div>

          {/* Right Login Form */}
          <form onSubmit={handleSubmit} className="w-full max-w-[360px] space-y-3">
            <div>
              <label htmlFor="email" className="block text-white text-[1.1rem] mb-1.5">
                Email
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="type email here"
                required
                className="w-full h-[45px] rounded-[5px] bg-white px-3 text-gray-800 shadow-[2px_2px_8px_rgba(12,81,160,0.55)] outline-none focus:ring-2 focus:ring-white/80"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="password" className="text-white text-[1.1rem]">
                  Password
                </label>
                {error && (
                  <span className="text-xs font-semibold bg-red-600/90 text-white px-2 py-0.5 rounded">
                    {error}
                  </span>
                )}
              </div>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="type password here"
                required
                className="w-full h-[45px] rounded-[5px] bg-white px-3 text-gray-800 shadow-[2px_2px_8px_rgba(12,81,160,0.55)] outline-none focus:ring-2 focus:ring-white/80"
              />
            </div>

            <div className="flex items-center justify-between pt-2 text-white text-sm">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 accent-[#1666df]"
                />
                Remember me
              </label>
              <Link href="/forgot-password" className="hover:underline">
                Forgot password?
              </Link>
            </div>

            <div className="pt-3 flex justify-center">
              <button
                type="submit"
                disabled={loading}
                className="w-[120px] h-[40px] rounded-[20px] bg-white text-[#26a7ce] font-semibold hover:bg-[#5bb7f5] hover:text-white transition shadow-sm cursor-pointer disabled:opacity-70"
              >
                {loading ? "Signing in..." : "Login"}
              </button>
            </div>

            <div className="pt-2 text-center text-white/90 text-xs">
              Demo: <code className="bg-black/15 px-1.5 py-0.5 rounded">admin@friendspace.local</code> / <code className="bg-black/15 px-1.5 py-0.5 rounded">admin123</code>
            </div>
          </form>
        </div>
      </section>

      {/* 3-Column Feature Showcase */}
      <section className="max-w-[1200px] mx-auto w-full px-6 py-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 text-center">
          <div className="flex flex-col items-center gap-6">
            <h2 className="text-[1.45rem] font-bold text-[#26a7ceb2]">
              Connect with friends
            </h2>
            <img
              src="/images/image1.jpg"
              alt="Connect with friends"
              className="w-[260px] h-[260px] sm:w-[290px] sm:h-[290px] rounded-full object-cover shadow-[2px_2px_8px_rgba(161,161,161,0.74)]"
            />
          </div>
          <div className="flex flex-col items-center gap-6">
            <h2 className="text-[1.45rem] font-bold text-[#26a7ceb2]">
              Share your moments
            </h2>
            <img
              src="/images/image2.jpg"
              alt="Share your moments"
              className="w-[260px] h-[260px] sm:w-[290px] sm:h-[290px] rounded-full object-cover shadow-[2px_2px_8px_rgba(161,161,161,0.74)]"
            />
          </div>
          <div className="flex flex-col items-center gap-6">
            <h2 className="text-[1.45rem] font-bold text-[#26a7ceb2]">
              Discover new connections
            </h2>
            <img
              src="/images/image3.jpg"
              alt="Discover new connections"
              className="w-[260px] h-[260px] sm:w-[290px] sm:h-[290px] rounded-full object-cover shadow-[2px_2px_8px_rgba(161,161,161,0.74)]"
            />
          </div>
        </div>
      </section>
    </div>
  );
}

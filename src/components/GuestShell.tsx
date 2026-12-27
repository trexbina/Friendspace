import React from "react";
import Link from "next/link";

/** Page frame for visitors who are not signed in. */
export default function GuestShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#f5f7fb]">
      <header className="w-full bg-white/90 backdrop-blur border-b border-gray-200/70">
        <div className="max-w-[1320px] mx-auto px-5 h-[56px] flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-bold text-lg text-[#2b7ddb]">
            <img src="/images/smiley-blue.png" alt="" className="w-7 h-7 object-contain" />
            Thinkspace
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="px-4 py-1.5 rounded-full text-sm font-semibold text-[#2b7ddb] hover:bg-blue-50"
            >
              Login
            </Link>
            <Link
              href="/register"
              className="px-4 py-1.5 rounded-full text-sm font-semibold bg-[#2b7ddb] text-white hover:opacity-90"
            >
              Register
            </Link>
          </div>
        </div>
      </header>
      {children}
    </div>
  );
}

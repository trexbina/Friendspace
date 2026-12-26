"use client";

import React, { useEffect } from "react";
import Navbar from "./Navbar";
import ThemeProvider from "./ThemeProvider";

interface AppShellProps {
  role: string;
  viewUserId: number;
  canEditTheme?: boolean;
  /** Opens the tutorial video, for new sign-ups. */
  welcome?: boolean;
  children: React.ReactNode;
}

export default function AppShell({
  role,
  viewUserId,
  canEditTheme = false,
  welcome = false,
  children,
}: AppShellProps) {
  useEffect(() => {
    const ping = () => {
      fetch("/api/heartbeat", { method: "POST", cache: "no-store" }).catch(() => {});
    };
    ping();
    const timer = setInterval(ping, 120000);
    return () => clearInterval(timer);
  }, []);

  return (
    <ThemeProvider viewUserId={viewUserId} canEditTheme={canEditTheme}>
      <div className="min-h-screen flex flex-col">
        <Navbar role={role} welcome={welcome} />
        <main className="flex-1">{children}</main>
      </div>
    </ThemeProvider>
  );
}

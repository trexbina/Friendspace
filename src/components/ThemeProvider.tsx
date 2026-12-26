"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { MoreVertical, Music, Pause, Play, Upload, X, Volume2, VolumeX } from "lucide-react";
import {
  BG_COLOR_PRESETS,
  BIO_LABEL_PRESETS,
  BIO_VALUE_PRESETS,
  DEFAULT_THEME_SETTINGS,
  THEME_COLOR_PRESETS,
  ThemeSettingsData,
} from "@/lib/constants";
import { sendForm } from "@/lib/upload-client";

interface ThemeProviderProps {
  viewUserId: number;
  canEditTheme: boolean;
  children: React.ReactNode;
}

// Module-level singleton Audio element for persistent profile music across navigation
let sharedAudio: HTMLAudioElement | null = null;
let sharedAudioSrc = "";

function getAudio(): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  if (!sharedAudio) {
    sharedAudio = new Audio();
    sharedAudio.loop = true;
    sharedAudio.preload = "auto";
    sharedAudio.volume = 0.35;
  }
  return sharedAudio;
}

export default function ThemeProvider({
  viewUserId,
  canEditTheme,
  children,
}: ThemeProviderProps) {
  const pathname = usePathname();
  const [settings, setSettings] = useState<ThemeSettingsData>(DEFAULT_THEME_SETTINGS);
  const [savedSnapshot, setSavedSnapshot] = useState<string>(
    JSON.stringify(DEFAULT_THEME_SETTINGS)
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [uploadingBg, setUploadingBg] = useState(false);
  const [uploadingMusic, setUploadingMusic] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const bgInputRef = useRef<HTMLInputElement>(null);
  const musicInputRef = useRef<HTMLInputElement>(null);

  const isFriendsPage = pathname === "/friends";
  const isDirty = JSON.stringify(settings) !== savedSnapshot;

  // Fetch theme settings for the viewed user
  useEffect(() => {
    let active = true;
    fetch(`/api/theme?userId=${viewUserId}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (!active || !d.success || !d.settings) return;
        setSettings(d.settings);
        setSavedSnapshot(JSON.stringify(d.settings));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [viewUserId]);

  // Apply CSS custom properties & body background
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--theme-color", settings.themeColor);
    root.style.setProperty("--bio-label-color", settings.bioLabelColor);
    root.style.setProperty("--bio-value-color", settings.bioValueColor);

    if (isFriendsPage) {
      document.body.style.backgroundColor = settings.themeColor;
      document.body.style.backgroundImage = "none";
      return;
    }

    document.body.style.backgroundColor = settings.backgroundColor || "#f5f7fb";
    if (settings.backgroundImage) {
      document.body.style.backgroundImage = `url("${settings.backgroundImage}")`;
      if (settings.backgroundImageMode === "tile") {
        document.body.style.backgroundSize = "auto";
        document.body.style.backgroundRepeat = "repeat";
        document.body.style.backgroundPosition = "0 0";
      } else {
        document.body.style.backgroundSize = "cover";
        document.body.style.backgroundRepeat = "no-repeat";
        document.body.style.backgroundPosition = "center center";
      }
    } else {
      document.body.style.backgroundImage = "none";
    }
  }, [settings, isFriendsPage]);

  // Persistent profile music playback
  useEffect(() => {
    const audio = getAudio();
    if (!audio) return;

    if (isFriendsPage || !settings.profileMusic) {
      audio.pause();
      setIsPlaying(false);
      return;
    }

    if (sharedAudioSrc !== settings.profileMusic) {
      sharedAudioSrc = settings.profileMusic;
      audio.src = settings.profileMusic;
      audio.load();
    }

    audio.play()
      .then(() => setIsPlaying(true))
      .catch(() => setIsPlaying(false));
  }, [settings.profileMusic, isFriendsPage]);

  const toggleMusic = () => {
    const audio = getAudio();
    if (!audio || !settings.profileMusic) return;
    if (audio.paused) {
      audio.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  };

  const toggleMute = () => {
    const audio = getAudio();
    if (!audio) return;
    audio.muted = !audio.muted;
    setIsMuted(audio.muted);
  };

  const handleSave = async () => {
    if (!canEditTheme || !isDirty || saving) return;
    setSaving(true);
    setSaveFeedback("Saving...");
    try {
      const res = await fetch("/api/theme", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings }),
      });
      const data = await res.json();
      if (data.success && data.settings) {
        setSettings(data.settings);
        setSavedSnapshot(JSON.stringify(data.settings));
        setSaveFeedback("Saved!");
        setTimeout(() => setSaveFeedback(null), 2000);
      } else {
        setSaveFeedback(data.error || "Failed to save");
      }
    } catch {
      setSaveFeedback("Save error");
    } finally {
      setSaving(false);
    }
  };

  const handleBgUpload = async (file: File) => {
    setUploadingBg(true);
    try {
      const fd = new FormData();
      fd.append("backgroundImage", file);
      const res = await sendForm("/api/theme/background", fd, {
        backgroundImage: "background_images",
      });
      const data = await res.json();
      if (data.success && data.imagePath) {
        setSettings((prev) => ({ ...prev, backgroundImage: data.imagePath }));
      } else {
        alert(data.error || "Background upload failed.");
      }
    } catch {
      alert("Background upload failed.");
    } finally {
      setUploadingBg(false);
    }
  };

  const handleMusicUpload = async (file: File) => {
    setUploadingMusic(true);
    try {
      const fd = new FormData();
      fd.append("profileMusic", file);
      const res = await sendForm("/api/theme/music", fd, { profileMusic: "profile_music" });
      const data = await res.json();
      if (data.success && data.musicPath) {
        setSettings((prev) => ({ ...prev, profileMusic: data.musicPath }));
      } else {
        alert(data.error || "Music upload failed.");
      }
    } catch {
      alert("Music upload failed.");
    } finally {
      setUploadingMusic(false);
    }
  };

  return (
    <>
      {children}

      {/* Floating Profile Music Mini-Player when profile has music */}
      {settings.profileMusic && !isFriendsPage && (
        <div
          className="fixed bottom-5 right-5 z-[1100] flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/95 backdrop-blur border border-gray-200 shadow-lg"
          title="Profile Background Music"
        >
          <Music className="w-4 h-4 shrink-0" style={{ color: "var(--theme-color)" }} />
          <span className="text-xs font-semibold text-gray-700 hidden sm:inline">
            Profile Music
          </span>
          <button
            type="button"
            onClick={toggleMusic}
            className="w-7 h-7 rounded-full flex items-center justify-center text-white cursor-pointer hover:opacity-90 transition"
            style={{ backgroundColor: "var(--theme-color)" }}
            aria-label={isPlaying ? "Pause music" : "Play music"}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
          </button>
          <button
            type="button"
            onClick={toggleMute}
            className="w-7 h-7 rounded-full flex items-center justify-center text-gray-600 hover:bg-gray-100 cursor-pointer transition"
            aria-label={isMuted ? "Unmute" : "Mute"}
          >
            {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      )}

      {/* Docked Theme Customizer Sidebar (Dashboard only) */}
      {canEditTheme && (
        <>
          <button
            id="themeSidebarOpenBtn"
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="fixed bottom-[50px] left-0 w-[54px] h-[54px] rounded-r-[12px] text-white flex items-center justify-center shadow-md z-[1200] cursor-pointer hover:opacity-90 transition"
            style={{ backgroundColor: "var(--theme-color)" }}
            aria-label="Open Theme Customizer"
            title="Customize Profile Theme"
          >
            <MoreVertical className="w-6 h-6" />
          </button>

          {sidebarOpen && (
            <div
              className="fixed inset-0 bg-black/20 z-[1250]"
              onClick={() => setSidebarOpen(false)}
            />
          )}

          <aside
            id="themeSidebar"
            className={`fixed top-0 left-0 h-screen w-[320px] bg-white shadow-2xl z-[1300] flex flex-col transition-transform duration-300 ${
              sidebarOpen ? "translate-x-0" : "-translate-x-full"
            }`}
          >
            <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-gray-100">
              <h2 className="text-lg font-bold" style={{ color: "var(--theme-color)" }}>
                Customize Theme
              </h2>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="text-gray-400 hover:text-gray-700 cursor-pointer p-1"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {/* Theme Color */}
              <ColorSection
                title="Theme Color"
                presets={THEME_COLOR_PRESETS}
                value={settings.themeColor}
                onChange={(c) => setSettings((p) => ({ ...p, themeColor: c }))}
              />

              {/* Background Color */}
              <ColorSection
                title="Background Color"
                presets={BG_COLOR_PRESETS}
                value={settings.backgroundColor}
                onChange={(c) => setSettings((p) => ({ ...p, backgroundColor: c }))}
              />

              {/* Bio Label Color */}
              <ColorSection
                title="Bio Label Color"
                presets={BIO_LABEL_PRESETS}
                value={settings.bioLabelColor}
                onChange={(c) => setSettings((p) => ({ ...p, bioLabelColor: c }))}
              />

              {/* Bio Value Color */}
              <ColorSection
                title="Bio Value Color"
                presets={BIO_VALUE_PRESETS}
                value={settings.bioValueColor}
                onChange={(c) => setSettings((p) => ({ ...p, bioValueColor: c }))}
              />

              {/* Background Image */}
              <div className="space-y-2.5 pt-2 border-t border-gray-100">
                <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Background Image
                </div>
                <input
                  ref={bgInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleBgUpload(f);
                    e.target.value = "";
                  }}
                />
                {settings.backgroundImage && (
                  <div
                    className="w-full h-[110px] rounded-lg border-2 border-dashed border-gray-300 bg-center"
                    style={{
                      backgroundImage: `url("${settings.backgroundImage}")`,
                      backgroundSize:
                        settings.backgroundImageMode === "tile" ? "auto" : "cover",
                      backgroundRepeat:
                        settings.backgroundImageMode === "tile" ? "repeat" : "no-repeat",
                    }}
                  />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadingBg}
                    onClick={() => bgInputRef.current?.click()}
                    className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-60"
                    style={{ backgroundColor: "var(--theme-color)" }}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {uploadingBg ? "Uploading..." : "Upload Image"}
                  </button>
                  {settings.backgroundImage && (
                    <button
                      type="button"
                      onClick={() => setSettings((p) => ({ ...p, backgroundImage: null }))}
                      className="px-3 py-2 rounded-full text-xs font-semibold bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
                {settings.backgroundImage && (
                  <div className="flex items-center gap-4 text-xs text-gray-600 pt-1">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        checked={settings.backgroundImageMode === "fit"}
                        onChange={() =>
                          setSettings((p) => ({ ...p, backgroundImageMode: "fit" }))
                        }
                      />
                      Fit screen
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        checked={settings.backgroundImageMode === "tile"}
                        onChange={() =>
                          setSettings((p) => ({ ...p, backgroundImageMode: "tile" }))
                        }
                      />
                      Tiled
                    </label>
                  </div>
                )}
              </div>

              {/* Profile Music */}
              <div className="space-y-2.5 pt-2 border-t border-gray-100">
                <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Profile Music
                </div>
                <div className="text-xs text-gray-500">
                  {settings.profileMusic ? "Music file selected" : "No music file"}
                </div>
                <input
                  ref={musicInputRef}
                  type="file"
                  accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/webm,audio/aac,audio/flac"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleMusicUpload(f);
                    e.target.value = "";
                  }}
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadingMusic}
                    onClick={() => musicInputRef.current?.click()}
                    className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-60"
                    style={{ backgroundColor: "var(--theme-color)" }}
                  >
                    <Music className="w-3.5 h-3.5" />
                    {uploadingMusic ? "Uploading..." : "Upload Audio"}
                  </button>
                  {settings.profileMusic && (
                    <button
                      type="button"
                      onClick={() => setSettings((p) => ({ ...p, profileMusic: null }))}
                      className="px-3 py-2 rounded-full text-xs font-semibold bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="px-5 py-4 border-t border-gray-100 flex items-center justify-between gap-2">
              <span className="text-xs text-gray-500">{saveFeedback || ""}</span>
              <button
                type="button"
                disabled={!isDirty || saving}
                onClick={handleSave}
                className="px-5 py-2 rounded-full text-sm font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition"
                style={{ backgroundColor: "var(--theme-color)" }}
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </aside>
        </>
      )}
    </>
  );
}

function ColorSection({
  title,
  presets,
  value,
  onChange,
}: {
  title: string;
  presets: string[];
  value: string;
  onChange: (color: string) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">
        {title}
      </div>
      <div className="flex items-center justify-center gap-3">
        {presets.map((c) => {
          const active = value.toLowerCase() === c.toLowerCase();
          return (
            <button
              key={c}
              type="button"
              onClick={() => onChange(c)}
              className={`w-[44px] h-[44px] rounded-full cursor-pointer transition hover:scale-105 border-2 ${
                active
                  ? "border-gray-900 ring-2 ring-offset-2 ring-gray-800"
                  : "border-gray-200"
              }`}
              style={{ backgroundColor: c }}
              title={c}
            />
          );
        })}
        <input
          type="color"
          className="fs-color-wheel"
          value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : "#2b7ddb"}
          onChange={(e) => onChange(e.target.value)}
          title="Custom color"
        />
      </div>
    </div>
  );
}

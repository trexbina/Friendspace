"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { MoreVertical, Upload, X } from "lucide-react";
import {
  BG_COLOR_PRESETS,
  BIO_LABEL_PRESETS,
  BIO_VALUE_PRESETS,
  DEFAULT_THEME_SETTINGS,
  THEME_COLOR_PRESETS,
  ThemeSettingsData,
} from "@/lib/constants";
import { sendForm } from "@/lib/upload-client";
import { NO_MUSIC, ProfileMusic } from "@/lib/music";
import ProfileMusicPlayer from "./ProfileMusicPlayer";
import ProfileMusicSettings from "./ProfileMusicSettings";

interface ThemeProviderProps {
  viewUserId: number;
  canEditTheme: boolean;
  children: React.ReactNode;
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
  // null until loaded, so music keeps playing while moving between pages.
  const [music, setMusic] = useState<ProfileMusic | null>(null);
  const bgInputRef = useRef<HTMLInputElement>(null);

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
        setMusic(d.music ?? NO_MUSIC);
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

  return (
    <>
      {children}

      <ProfileMusicPlayer
        music={music}
        hidden={isFriendsPage || pathname === "/messages"}
        onMusicChange={canEditTheme ? setMusic : undefined}
      />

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

              <ProfileMusicSettings music={music ?? NO_MUSIC} onChange={setMusic} />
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
                {saving ? "Saving..." : "Save theme"}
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

"use client";

import React, { useRef, useState } from "react";
import { Camera, Move } from "lucide-react";

/** Below this width the photo is stretched on a normal desktop screen. */
const SHARP_WIDTH = 1920;

interface ProfileCoverProps {
  url: string;
  x: number;
  y: number;
  canEdit: boolean;
  onUpload: (file: File) => Promise<boolean>;
  onMoved: (x: number, y: number) => void;
}

const clamp = (n: number) => Math.min(100, Math.max(0, n));

export default function ProfileCover({ url, x, y, canEdit, onUpload, onMoved }: ProfileCoverProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  const [draft, setDraft] = useState<{ x: number; y: number } | null>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const adjusting = draft !== null;
  const pos = draft ?? { x, y };
  const hasPhoto = !url.endsWith(".svg");

  const readSize = (img: HTMLImageElement) =>
    setSize({ w: img.naturalWidth, h: img.naturalHeight });

  const startAdjusting = () => {
    if (imgRef.current?.complete) readSize(imgRef.current);
    setDraft({ x, y });
  };

  const handleFile = async (file: File) => {
    setBusy(true);
    const saved = await onUpload(file);
    setBusy(false);
    if (saved) setDraft({ x: 50, y: 50 });
  };

  const handleDrag = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    const img = imgRef.current;
    if (!drag || !img || !img.naturalWidth) return;
    // Only the part of the photo hidden outside the banner can be moved into view.
    const scale = Math.max(
      img.clientWidth / img.naturalWidth,
      img.clientHeight / img.naturalHeight
    );
    const hiddenX = img.naturalWidth * scale - img.clientWidth;
    const hiddenY = img.naturalHeight * scale - img.clientHeight;
    setDraft({
      x: hiddenX > 1 ? clamp(drag.x - ((e.clientX - drag.px) / hiddenX) * 100) : drag.x,
      y: hiddenY > 1 ? clamp(drag.y - ((e.clientY - drag.py) / hiddenY) * 100) : drag.y,
    });
  };

  const handleKey = (e: React.KeyboardEvent) => {
    const step = { ArrowUp: [0, -2], ArrowDown: [0, 2], ArrowLeft: [-2, 0], ArrowRight: [2, 0] }[
      e.key
    ];
    if (!step || !draft) return;
    e.preventDefault();
    setDraft({ x: clamp(draft.x + step[0]), y: clamp(draft.y + step[1]) });
  };

  const save = async () => {
    if (!draft) return;
    setBusy(true);
    try {
      const res = await fetch("/api/profile/cover", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const data = await res.json();
      if (data.success) {
        onMoved(data.x, data.y);
        setDraft(null);
      } else {
        alert(data.error || "Could not save the position.");
      }
    } catch {
      alert("Could not save the position.");
    } finally {
      setBusy(false);
    }
  };

  const button =
    "inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold shadow cursor-pointer disabled:opacity-60";

  return (
    <div
      className={`relative w-full h-[320px] sm:h-[440px] overflow-hidden shadow-[inset_0_5px_7px_rgba(36,36,36,0.2)] bg-gray-200 ${
        adjusting ? "z-20" : ""
      }`}
    >
      <img
        ref={imgRef}
        src={url}
        alt="Cover"
        draggable={false}
        onLoad={(e) => readSize(e.currentTarget)}
        className="w-full h-full object-cover select-none"
        style={{ objectPosition: `${pos.x}% ${pos.y}%` }}
      />

      {adjusting && (
        <div
          role="application"
          aria-label="Drag or use the arrow keys to move the cover photo"
          tabIndex={0}
          className="absolute inset-0 cursor-move touch-none"
          onKeyDown={handleKey}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            dragRef.current = { px: e.clientX, py: e.clientY, ...pos };
          }}
          onPointerMove={handleDrag}
          onPointerUp={() => (dragRef.current = null)}
          onPointerCancel={() => (dragRef.current = null)}
        />
      )}

      {adjusting && (
        <div className="absolute top-4 left-4 max-w-[min(420px,calc(100%-2rem))] px-4 py-2 rounded-2xl bg-black/65 text-white text-sm pointer-events-none">
          <div className="font-semibold">Drag the photo to move it</div>
          {size && size.w < SHARP_WIDTH && (
            <div className="mt-1">
              This photo is {size.w} × {size.h}, so it can look blurry. Use one at least{" "}
              {SHARP_WIDTH} pixels wide for a sharp banner.
            </div>
          )}
        </div>
      )}

      {canEdit && (
        <div
          className={`absolute right-4 flex flex-wrap justify-end gap-2 ${
            adjusting ? "bottom-4" : "top-4"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
              e.target.value = "";
            }}
          />
          {adjusting ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => setDraft(null)}
                className={`${button} bg-white text-gray-800`}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={save}
                className={`${button} text-white`}
                style={{ backgroundColor: "var(--theme-color)" }}
              >
                {busy ? "Saving..." : "Save position"}
              </button>
            </>
          ) : (
            <>
              {hasPhoto && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={startAdjusting}
                  className={`${button} bg-black/60 text-white hover:bg-black/75`}
                >
                  <Move className="w-4 h-4" />
                  Adjust
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => inputRef.current?.click()}
                className={`${button} bg-black/60 text-white hover:bg-black/75`}
              >
                <Camera className="w-4 h-4" />
                {busy ? "Uploading..." : "Change cover"}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

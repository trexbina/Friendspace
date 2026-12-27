"use client";

import React, { useRef, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

/** The kept part of the picture, from 0 to 1 of its width and height. */
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const WHOLE: Box = { x: 0, y: 0, w: 1, h: 1 };
const MIN = 0.05;
// Phones refuse to draw much bigger pictures than this.
const MAX_PIXELS = 16_000_000;

const SHAPES = [
  { label: "Free", ratio: null },
  { label: "Square", ratio: 1 },
  { label: "Photo", ratio: 4 / 3 },
  { label: "Wide", ratio: 16 / 9 },
] as const;

const CORNERS = [
  { id: "nw", label: "Top left corner", className: "-left-3 -top-3 cursor-nwse-resize", left: true, top: true },
  { id: "ne", label: "Top right corner", className: "-right-3 -top-3 cursor-nesw-resize", left: false, top: true },
  { id: "sw", label: "Bottom left corner", className: "-left-3 -bottom-3 cursor-nesw-resize", left: true, top: false },
  { id: "se", label: "Bottom right corner", className: "-right-3 -bottom-3 cursor-nwse-resize", left: false, top: false },
] as const;
type Corner = (typeof CORNERS)[number];

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

const moveBox = (b: Box, dx: number, dy: number): Box => ({
  ...b,
  x: clamp(b.x + dx, 0, 1 - b.w),
  y: clamp(b.y + dy, 0, 1 - b.h),
});

/** Moves one corner; the opposite one stays. `ratio` is width / height in box units. */
function resizeBox(b: Box, corner: Corner, dx: number, dy: number, ratio: number | null): Box {
  const roomW = corner.left ? b.x + b.w : 1 - b.x;
  const roomH = corner.top ? b.y + b.h : 1 - b.y;
  let w = clamp(b.w + (corner.left ? -dx : dx), MIN, roomW);
  let h = clamp(b.h + (corner.top ? -dy : dy), MIN, roomH);
  if (ratio !== null) {
    w = Math.min(Math.max(w, h * ratio), roomW, roomH * ratio);
    h = w / ratio;
  }
  return { x: corner.left ? b.x + b.w - w : b.x, y: corner.top ? b.y + b.h - h : b.y, w, h };
}

async function cropPicture(src: string, box: Box): Promise<File> {
  // A copy the page loaded earlier may lack the permission to be edited, so it is loaded anew.
  const res = await fetch(src, { cache: "no-store" });
  if (!res.ok) throw new Error();
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const width = Math.max(1, Math.round(box.w * img.naturalWidth));
    const height = Math.max(1, Math.round(box.h * img.naturalHeight));
    const scale = Math.min(1, Math.sqrt(MAX_PIXELS / (width * height)));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    canvas
      .getContext("2d")!
      .drawImage(
        img,
        Math.round(box.x * img.naturalWidth),
        Math.round(box.y * img.naturalHeight),
        width,
        height,
        0,
        0,
        canvas.width,
        canvas.height
      );
    // WebP keeps see-through parts. Browsers that can't write it give a PNG.
    const wanted = blob.type === "image/jpeg" ? "image/jpeg" : "image/webp";
    const out = await new Promise<Blob | null>((done) => canvas.toBlob(done, wanted, 0.92));
    if (!out) throw new Error();
    const extension = out.type === "image/jpeg" ? "jpg" : out.type.replace("image/", "");
    return new File([out], `cropped.${extension}`, { type: out.type });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Cuts the edges off a picture. `onCrop` gets the new picture and may throw. */
export default function ImageCropDialog({
  src,
  onCrop,
  onClose,
}: {
  src: string;
  onCrop: (file: File) => Promise<void>;
  onClose: () => void;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; box: Box; corner: Corner | null } | null>(null);
  const [box, setBox] = useState<Box>(WHOLE);
  const [shape, setShape] = useState<(typeof SHAPES)[number]>(SHAPES[0]);
  /** Width / height of the picture. Zero until it has loaded. */
  const [aspect, setAspect] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ratio = shape.ratio === null || !aspect ? null : shape.ratio / aspect;
  const whole = box.w > 0.999 && box.h > 0.999;

  const pickShape = (next: (typeof SHAPES)[number]) => {
    setShape(next);
    if (next.ratio === null) return setBox(WHOLE);
    const r = next.ratio / aspect;
    const w = Math.min(1, r);
    const h = w / r;
    setBox({ x: (1 - w) / 2, y: (1 - h) / 2, w, h });
  };

  const start = (e: React.PointerEvent, corner: Corner | null) => {
    if (busy || e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, box, corner };
  };
  const move = (e: React.PointerEvent) => {
    const from = drag.current;
    const frame = frameRef.current?.getBoundingClientRect();
    if (!from || !frame) return;
    const dx = (e.clientX - from.x) / frame.width;
    const dy = (e.clientY - from.y) / frame.height;
    setBox(from.corner ? resizeBox(from.box, from.corner, dx, dy, ratio) : moveBox(from.box, dx, dy));
  };
  const stop = () => {
    drag.current = null;
  };
  const pointer = (corner: Corner | null) => ({
    onPointerDown: (e: React.PointerEvent) => start(e, corner),
    onPointerMove: move,
    onPointerUp: stop,
    onPointerCancel: stop,
    onKeyDown: (e: React.KeyboardEvent) => {
      const step = e.shiftKey ? 0.1 : 0.02;
      const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
      const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
      if (busy || (!dx && !dy)) return;
      e.preventDefault();
      e.stopPropagation();
      setBox((b) => (corner ? resizeBox(b, corner, dx, dy, ratio) : moveBox(b, dx, dy)));
    },
  });

  const crop = async () => {
    setBusy(true);
    setError("");
    try {
      const file = await cropPicture(src, box).catch(() => {
        throw new Error("Could not crop this picture. Please try again.");
      });
      await onCrop(file);
      onClose();
    } catch (err) {
      setError((err instanceof Error && err.message) || "Could not save the picture.");
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent
        showCloseButton={!busy}
        className="sm:max-w-[760px] max-h-[calc(100dvh-1.5rem)] overflow-y-auto bg-white text-gray-900 p-4 sm:p-5"
      >
        <DialogTitle className="text-lg font-bold">Crop picture</DialogTitle>
        <DialogDescription className="text-gray-600">
          Drag the corners. Drag the middle to move the box.
        </DialogDescription>
        <div role="group" aria-label="Shape" className="flex flex-wrap gap-1.5">
          {SHAPES.map((s) => (
            <button
              key={s.label}
              type="button"
              disabled={busy || !aspect}
              aria-pressed={shape === s}
              onClick={() => pickShape(s)}
              className={`h-9 px-4 rounded-full text-sm font-semibold cursor-pointer disabled:opacity-60 ${
                shape === s ? "bg-gray-900 text-white" : "border border-gray-300 hover:border-gray-500"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <div className="flex justify-center p-3 rounded-xl bg-gray-100">
          <div ref={frameRef} className="relative touch-none select-none">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt="The picture to crop"
              draggable={false}
              onLoad={(e) => setAspect(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)}
              onError={() => setError("Could not open this picture.")}
              className="block max-w-full max-h-[52dvh]"
            />
            {aspect > 0 && (
              <>
                {/* Darkens the part that goes away, without spilling over the picture. */}
                <div className="absolute inset-0 overflow-hidden pointer-events-none">
                  <div
                    className="absolute shadow-[0_0_0_9999px_rgba(0,0,0,0.55)]"
                    style={{ left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.w * 100}%`, height: `${box.h * 100}%` }}
                  />
                </div>
                <div
                  className="absolute outline-2 outline-white"
                  style={{ left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.w * 100}%`, height: `${box.h * 100}%` }}
                >
                  <button
                    type="button"
                    aria-label="Move the box. Use the arrow keys"
                    {...pointer(null)}
                    className="absolute inset-0 cursor-move touch-none"
                  />
                  {CORNERS.map((corner) => (
                    <button
                      key={corner.id}
                      type="button"
                      aria-label={`${corner.label}. Use the arrow keys`}
                      {...pointer(corner)}
                      className={`absolute w-6 h-6 rounded-full border-2 border-gray-900 bg-white shadow touch-none ${corner.className}`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
        {error && (
          <p role="alert" className="text-sm font-medium text-red-600">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="h-10 px-5 rounded-full border border-gray-300 text-sm font-semibold hover:border-gray-500 cursor-pointer disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy || !aspect || whole}
            onClick={crop}
            className="h-10 px-6 rounded-full text-sm font-bold text-white hover:opacity-90 cursor-pointer disabled:opacity-60"
            style={{ backgroundColor: "var(--theme-color)" }}
          >
            {busy ? "Saving..." : "Crop"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

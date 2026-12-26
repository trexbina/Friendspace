"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FolderPlus, Trash2, Upload, X } from "lucide-react";
import { sendForm } from "@/lib/upload-client";

interface AlbumSummary {
  id: number;
  userId: number;
  title: string;
  description: string;
  photoCount: number;
  createdAt: string;
}

interface AlbumPhoto {
  id: number;
  albumId: number;
  filePath: string;
  caption: string;
  createdAt: string;
}

export default function PhotosClient({ currentUserId }: { currentUserId: number }) {
  const searchParams = useSearchParams();
  const userIdParam = searchParams.get("userId");
  const ownerId = userIdParam ? Number(userIdParam) : currentUserId;

  const [ownerName, setOwnerName] = useState("");
  const [isSelf, setIsSelf] = useState(ownerId === currentUserId);
  const [albums, setAlbums] = useState<AlbumSummary[]>([]);
  const [selectedAlbumId, setSelectedAlbumId] = useState<number | null>(null);
  const [photos, setPhotos] = useState<AlbumPhoto[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<AlbumPhoto | null>(null);

  // Forms
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [uploadCaption, setUploadCaption] = useState("");
  const [uploadFiles, setUploadFiles] = useState<FileList | null>(null);
  const [uploading, setUploading] = useState(false);

  const showStatus = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 3500);
  };

  const loadPhotos = useCallback(async (albumId: number) => {
    const res = await fetch(`/api/albums/${albumId}`, { cache: "no-store" });
    const data = await res.json();
    if (data.success) setPhotos(data.photos || []);
  }, []);

  const loadAlbums = useCallback(async () => {
    const res = await fetch(`/api/albums?userId=${ownerId}`, { cache: "no-store" });
    const data = await res.json();
    if (data.success) {
      setOwnerName(data.owner?.fullName || "");
      setIsSelf(Boolean(data.owner?.isSelf));
      const list: AlbumSummary[] = data.albums || [];
      setAlbums(list);
      const requested = Number(searchParams.get("albumId"));
      const initial =
        list.find((a) => a.id === requested)?.id || list[0]?.id || null;
      setSelectedAlbumId(initial);
      if (initial) loadPhotos(initial);
    }
  }, [ownerId, searchParams, loadPhotos]);

  useEffect(() => {
    loadAlbums();
  }, [loadAlbums]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxPhoto(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleCreateAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const res = await fetch("/api/albums", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: newTitle.trim(), description: newDesc.trim() }),
    });
    const data = await res.json();
    if (data.success && data.album) {
      setAlbums((prev) => [data.album, ...prev]);
      setSelectedAlbumId(data.album.id);
      setPhotos([]);
      setNewTitle("");
      setNewDesc("");
      showStatus(`Album "${data.album.title}" created!`);
    } else {
      alert(data.error || "Could not create album.");
    }
  };

  const handleDeleteAlbum = async () => {
    if (!selectedAlbumId) return;
    if (!confirm("Delete this album and all photos inside it?")) return;
    const res = await fetch(`/api/albums/${selectedAlbumId}`, { method: "DELETE" });
    const data = await res.json();
    if (data.success) {
      setAlbums(data.albums || []);
      const nextId = data.selectedAlbumId || null;
      setSelectedAlbumId(nextId);
      if (nextId) loadPhotos(nextId);
      else setPhotos([]);
      showStatus("Album deleted.");
    } else {
      alert(data.error || "Could not delete album.");
    }
  };

  const handleUploadPhotos = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAlbumId || !uploadFiles || uploadFiles.length === 0) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("albumId", String(selectedAlbumId));
      fd.append("caption", uploadCaption.trim());
      Array.from(uploadFiles).forEach((f) => fd.append("photos", f));

      const res = await sendForm("/api/photos/upload", fd, { photos: "album" });
      const data = await res.json();
      if (data.success) {
        setUploadCaption("");
        setUploadFiles(null);
        await loadPhotos(selectedAlbumId);
        showStatus(data.message || "Photos uploaded!");
      } else {
        alert(data.error || "Upload failed.");
      }
    } finally {
      setUploading(false);
    }
  };

  const handleDeletePhoto = async (photoId: number) => {
    if (!confirm("Delete this photo?")) return;
    const res = await fetch(`/api/photos/${photoId}`, { method: "DELETE" });
    const data = await res.json();
    if (data.success) {
      setPhotos((prev) => prev.filter((p) => p.id !== photoId));
      showStatus("Photo deleted.");
    } else {
      alert(data.error || "Could not delete photo.");
    }
  };

  const selectedAlbum = albums.find((a) => a.id === selectedAlbumId) || null;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-10">
      <div className="bg-white rounded-[16px] shadow-xl p-6 sm:p-10 min-h-[700px] space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-gray-100 pb-6">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-gray-400">
              Album
            </div>
            <h1
              className="text-4xl font-bold mt-1"
              style={{ color: "var(--theme-color)" }}
            >
              {isSelf ? "Your Photos" : `${ownerName}'s Photos`}
            </h1>
            {selectedAlbum?.description && (
              <p className="text-sm text-gray-500 mt-1">{selectedAlbum.description}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedAlbumId ?? ""}
              onChange={(e) => {
                const id = Number(e.target.value);
                setSelectedAlbumId(id);
                loadPhotos(id);
              }}
              className="px-4 py-2.5 rounded-full border-2 border-gray-200 text-sm font-semibold text-gray-700 bg-white outline-none focus:border-[var(--theme-color)]"
            >
              {albums.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title} ({a.photoCount})
                </option>
              ))}
            </select>

            {isSelf && albums.length > 1 && (
              <button
                type="button"
                onClick={handleDeleteAlbum}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-sm font-semibold bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Delete Album
              </button>
            )}
          </div>
        </div>

        {/* Owner Forms */}
        {isSelf && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form
              onSubmit={handleCreateAlbum}
              className="p-5 rounded-2xl bg-gray-50 border border-gray-200 space-y-3"
            >
              <div className="flex items-center gap-2 font-bold text-gray-800">
                <FolderPlus className="w-5 h-5" style={{ color: "var(--theme-color)" }} />
                Create New Album
              </div>
              <input
                type="text"
                required
                maxLength={255}
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Album name"
                className="w-full px-3.5 py-2 rounded-lg border border-gray-300 text-sm bg-white outline-none focus:border-[var(--theme-color)]"
              />
              <input
                type="text"
                maxLength={500}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Optional description"
                className="w-full px-3.5 py-2 rounded-lg border border-gray-300 text-sm bg-white outline-none focus:border-[var(--theme-color)]"
              />
              <button
                type="submit"
                className="px-5 py-2 rounded-full text-sm font-semibold text-white cursor-pointer hover:opacity-90"
                style={{ backgroundColor: "var(--theme-color)" }}
              >
                Create Album
              </button>
            </form>

            <form
              onSubmit={handleUploadPhotos}
              className="p-5 rounded-2xl bg-gray-50 border border-gray-200 space-y-3"
            >
              <div className="flex items-center gap-2 font-bold text-gray-800">
                <Upload className="w-5 h-5" style={{ color: "var(--theme-color)" }} />
                Upload Photos
              </div>
              <input
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp"
                multiple
                required
                onChange={(e) => setUploadFiles(e.target.files)}
                className="w-full text-sm text-gray-600 file:mr-3 file:py-1.5 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
              />
              <input
                type="text"
                maxLength={255}
                value={uploadCaption}
                onChange={(e) => setUploadCaption(e.target.value)}
                placeholder="Optional caption"
                className="w-full px-3.5 py-2 rounded-lg border border-gray-300 text-sm bg-white outline-none focus:border-[var(--theme-color)]"
              />
              <button
                type="submit"
                disabled={uploading || !selectedAlbumId}
                className="px-5 py-2 rounded-full text-sm font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-50"
                style={{ backgroundColor: "var(--theme-color)" }}
              >
                {uploading ? "Uploading..." : "Upload to Album"}
              </button>
            </form>
          </div>
        )}

        {statusMsg && (
          <div className="inline-block px-4 py-1.5 rounded-full bg-green-50 border border-green-200 text-green-700 text-sm font-medium">
            {statusMsg}
          </div>
        )}

        {/* Photo Grid */}
        {photos.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            No photos in this album yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {photos.map((photo) => (
              <div
                key={photo.id}
                className="relative group rounded-xl overflow-hidden border border-gray-200 bg-white shadow-sm hover:shadow-md transition"
              >
                <img
                  src={photo.filePath}
                  alt={photo.caption || "Album photo"}
                  onClick={() => setLightboxPhoto(photo)}
                  className="w-full h-[210px] object-cover cursor-pointer"
                />
                {isSelf && (
                  <button
                    type="button"
                    onClick={() => handleDeletePhoto(photo.id)}
                    className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition hover:bg-red-600 cursor-pointer"
                    title="Delete photo"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
                <div className="p-3">
                  <p className="text-sm text-gray-700 truncate">
                    {photo.caption || (
                      <span className="text-gray-400 italic">No caption</span>
                    )}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    Uploaded{" "}
                    {new Date(photo.createdAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Lightbox */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-[2000] bg-black/85 flex flex-col items-center justify-center p-6"
          onClick={() => setLightboxPhoto(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxPhoto(null)}
            className="absolute top-5 right-5 text-white bg-black/50 hover:bg-black/80 rounded-full p-2 cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={lightboxPhoto.filePath}
            alt={lightboxPhoto.caption || "Photo"}
            onClick={(e) => e.stopPropagation()}
            className="max-w-[90vw] max-h-[80vh] object-contain rounded-lg"
          />
          {lightboxPhoto.caption && (
            <p className="text-white mt-4 text-sm bg-black/50 px-4 py-2 rounded-full">
              {lightboxPhoto.caption}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

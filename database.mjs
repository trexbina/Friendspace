#!/usr/bin/env node
/**
 * Thinkspace Portable PostgreSQL Database Manager (database.mjs)
 *
 * Usage:
 *   node database.mjs            -> Create DB if missing, push Prisma schema, then restore a snapshot or create the admin
 *   node database.mjs --export   -> Export all PostgreSQL tables to prisma/db-snapshot.json
 *   node database.mjs --restore  -> Force restore from prisma/db-snapshot.json (only inserts missing rows)
 *
 * Snapshots hold real accounts and messages, so git ignores them.
 * Copy prisma/db-snapshot.json between PCs yourself. Never commit it.
 *
 *   node database.mjs --password <pw> -> Override Postgres password in DATABASE_URL
 */

import fs from "fs";
import path from "path";
import { execSync } from "child_process";
import { fileURLToPath } from "url";
import pg from "pg";
import { createAdmin } from "./prisma/create-admin.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENV_PATH = path.join(__dirname, ".env");
const ENV_EXAMPLE_PATH = path.join(__dirname, ".env.example");
const SNAPSHOT_PATH = path.join(__dirname, "prisma", "db-snapshot.json");

function loadEnvFile() {
  if (!fs.existsSync(ENV_PATH) && fs.existsSync(ENV_EXAMPLE_PATH)) {
    fs.copyFileSync(ENV_EXAMPLE_PATH, ENV_PATH);
    console.log("Created .env from .env.example");
  }
  if (!fs.existsSync(ENV_PATH)) return;
  const lines = fs.readFileSync(ENV_PATH, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    let val = trimmed.slice(idx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function getArgValue(flag) {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1];
  }
  return null;
}

function applyPasswordOverride(dbUrl, password) {
  const url = new URL(dbUrl);
  url.password = encodeURIComponent(password);
  return url.toString();
}

async function ensureDatabaseExists(databaseUrl) {
  const url = new URL(databaseUrl);
  const targetDb = url.pathname.replace(/^\//, "") || "friendspace";
  const adminUrl = new URL(databaseUrl);
  adminUrl.pathname = "/postgres";
  adminUrl.search = "";

  const client = new pg.Client({ connectionString: adminUrl.toString() });
  await client.connect();
  try {
    const res = await client.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      [targetDb]
    );
    if (res.rowCount === 0) {
      const safeName = targetDb.replace(/[^a-zA-Z0-9_]/g, "");
      await client.query(`CREATE DATABASE "${safeName}"`);
      console.log(`Created PostgreSQL database "${safeName}".`);
    } else {
      console.log(`PostgreSQL database "${targetDb}" already exists.`);
    }
  } finally {
    await client.end();
  }
}

function runCmd(cmd) {
  execSync(cmd, { cwd: __dirname, stdio: "inherit", env: process.env });
}

async function exportSnapshot(prisma) {
  const data = {
    exportedAt: new Date().toISOString(),
    users: await prisma.user.findMany({ orderBy: { id: "asc" } }),
    userUiSettings: await prisma.userUiSettings.findMany({ orderBy: { id: "asc" } }),
    friendships: await prisma.friendship.findMany({ orderBy: { id: "asc" } }),
    friendRequests: await prisma.friendRequest.findMany({ orderBy: { id: "asc" } }),
    albums: await prisma.album.findMany({ orderBy: { id: "asc" } }),
    albumPhotos: await prisma.albumPhoto.findMany({ orderBy: { id: "asc" } }),
    posts: await prisma.post.findMany({ orderBy: { id: "asc" } }),
    comments: await prisma.comment.findMany({ orderBy: { id: "asc" } }),
    likes: await prisma.like.findMany({ orderBy: { id: "asc" } }),
    messages: await prisma.message.findMany({ orderBy: { id: "asc" } }),
    notifications: await prisma.notification.findMany({ orderBy: { id: "asc" } }),
    reports: await prisma.report.findMany({ orderBy: { id: "asc" } }),
    loginLogs: await prisma.loginLog.findMany({ orderBy: { id: "asc" } }),
    adminSettings: await prisma.adminSetting.findMany({ orderBy: { key: "asc" } }),
    shareSpaces: await prisma.shareSpace.findMany({ orderBy: { id: "asc" } }),
    shareSpaceAttachments: await prisma.shareSpaceAttachment.findMany({
      orderBy: { id: "asc" },
    }),
    shareSpaceUpvotes: await prisma.shareSpaceUpvote.findMany({
      orderBy: { id: "asc" },
    }),
    shareSpaceComments: await prisma.shareSpaceComment.findMany({
      orderBy: { id: "asc" },
    }),
  };

  fs.writeFileSync(SNAPSHOT_PATH, JSON.stringify(data, null, 2), "utf8");
  console.log(
    `Exported database snapshot to ${path.relative(__dirname, SNAPSHOT_PATH)} (${data.users.length} users, ${data.posts.length} posts, ${data.shareSpaces.length} shareSpaces).`
  );
}

async function resetSequences(prisma) {
  const tables = [
    ["users", "user_id"],
    ["posts", "post_id"],
    ["comments", "comment_id"],
    ["likes", "like_id"],
    ["friends", "id"],
    ["friend_requests", "request_id"],
    ["notifications", "notification_id"],
    ["messages", "message_id"],
    ["albums", "id"],
    ["album_photos", "id"],
    ["user_ui_settings", "id"],
    ["reports", "report_id"],
    ["login_logs", "log_id"],
    ["share_spaces", "id"],
    ["share_space_attachments", "id"],
    ["share_space_upvotes", "id"],
    ["share_space_comments", "id"],
  ];

  for (const [table, col] of tables) {
    await prisma.$executeRawUnsafe(
      `SELECT setval(pg_get_serial_sequence('${table}', '${col}'), COALESCE((SELECT MAX("${col}") FROM "${table}"), 1), true)`
    );
  }
}

async function restoreSnapshot(prisma) {
  if (!fs.existsSync(SNAPSHOT_PATH)) {
    console.log("No snapshot found; starting with an empty database.");
    await createAdmin(prisma);
    return;
  }

  const raw = JSON.parse(fs.readFileSync(SNAPSHOT_PATH, "utf8"));
  const dateOrNull = (v) => (v ? new Date(v) : null);

  if (raw.users?.length) {
    await prisma.user.createMany({
      data: raw.users.map((u) => ({
        ...u,
        bio: u.bio ?? undefined,
        birthdate: dateOrNull(u.birthdate),
        lastSeen: dateOrNull(u.lastSeen),
        resetCodeExpiresAt: dateOrNull(u.resetCodeExpiresAt),
        passwordChangedAt: dateOrNull(u.passwordChangedAt),
        createdAt: dateOrNull(u.createdAt) || new Date(),
      })),
      skipDuplicates: true,
    });
  }

  if (raw.userUiSettings?.length) {
    await prisma.userUiSettings.createMany({
      data: raw.userUiSettings.map((s) => ({
        ...s,
        musicTracks: s.musicTracks ?? undefined,
        updatedAt: dateOrNull(s.updatedAt) || new Date(),
      })),
      skipDuplicates: true,
    });
  }

  if (raw.friendships?.length) {
    await prisma.friendship.createMany({
      data: raw.friendships.map((f) => ({
        ...f,
        createdAt: dateOrNull(f.createdAt) || new Date(),
      })),
      skipDuplicates: true,
    });
  }

  if (raw.friendRequests?.length) {
    await prisma.friendRequest.createMany({
      data: raw.friendRequests.map((r) => ({
        ...r,
        createdAt: dateOrNull(r.createdAt) || new Date(),
      })),
      skipDuplicates: true,
    });
  }

  if (raw.albums?.length) {
    await prisma.album.createMany({
      data: raw.albums.map((a) => ({
        ...a,
        createdAt: dateOrNull(a.createdAt) || new Date(),
      })),
      skipDuplicates: true,
    });
  }

  if (raw.albumPhotos?.length) {
    await prisma.albumPhoto.createMany({
      data: raw.albumPhotos.map((p) => ({
        ...p,
        createdAt: dateOrNull(p.createdAt) || new Date(),
      })),
      skipDuplicates: true,
    });
  }

  if (raw.posts?.length) {
    await prisma.post.createMany({
      data: raw.posts.map((p) => ({
        ...p,
        createdAt: dateOrNull(p.createdAt) || new Date(),
      })),
      skipDuplicates: true,
    });
  }

  if (raw.comments?.length) {
    await prisma.comment.createMany({
      data: raw.comments.map((c) => ({
        ...c,
        createdAt: dateOrNull(c.createdAt) || new Date(),
      })),
      skipDuplicates: true,
    });
  }

  if (raw.likes?.length) {
    await prisma.like.createMany({
      data: raw.likes.map((l) => ({
        ...l,
        createdAt: dateOrNull(l.createdAt) || new Date(),
      })),
      skipDuplicates: true,
    });
  }

  if (raw.messages?.length) {
    await prisma.message.createMany({
      data: raw.messages.map((m) => ({
        ...m,
        createdAt: dateOrNull(m.createdAt) || new Date(),
      })),
      skipDuplicates: true,
    });
  }

  if (raw.notifications?.length) {
    await prisma.notification.createMany({
      data: raw.notifications.map((n) => ({
        ...n,
        createdAt: dateOrNull(n.createdAt) || new Date(),
      })),
      skipDuplicates: true,
    });
  }

  if (raw.reports?.length) {
    await prisma.report.createMany({
      data: raw.reports.map((r) => ({
        ...r,
        createdAt: dateOrNull(r.createdAt) || new Date(),
      })),
      skipDuplicates: true,
    });
  }

  if (raw.loginLogs?.length) {
    await prisma.loginLog.createMany({
      data: raw.loginLogs.map((l) => ({
        ...l,
        loginTime: dateOrNull(l.loginTime) || new Date(),
      })),
      skipDuplicates: true,
    });
  }

  if (raw.adminSettings?.length) {
    await prisma.adminSetting.createMany({
      data: raw.adminSettings.map((s) => ({
        ...s,
        updatedAt: dateOrNull(s.updatedAt) || new Date(),
      })),
      skipDuplicates: true,
    });
  }

  if (raw.shareSpaces?.length) {
    await prisma.shareSpace.createMany({
      data: raw.shareSpaces.map((s) => ({
        ...s,
        createdAt: dateOrNull(s.createdAt) || new Date(),
        updatedAt: dateOrNull(s.updatedAt) || new Date(),
      })),
      skipDuplicates: true,
    });
  }

  if (raw.shareSpaceAttachments?.length) {
    await prisma.shareSpaceAttachment.createMany({
      data: raw.shareSpaceAttachments.map((a) => ({
        ...a,
        createdAt: dateOrNull(a.createdAt) || new Date(),
      })),
      skipDuplicates: true,
    });
  }

  if (raw.shareSpaceUpvotes?.length) {
    await prisma.shareSpaceUpvote.createMany({
      data: raw.shareSpaceUpvotes.map((u) => ({
        ...u,
        createdAt: dateOrNull(u.createdAt) || new Date(),
      })),
      skipDuplicates: true,
    });
  }

  if (raw.shareSpaceComments?.length) {
    await prisma.shareSpaceComment.createMany({
      data: raw.shareSpaceComments.map((c) => ({
        ...c,
        createdAt: dateOrNull(c.createdAt) || new Date(),
      })),
      skipDuplicates: true,
    });
  }

  await resetSequences(prisma);
  console.log(
    `Restored snapshot (${raw.users?.length || 0} users, ${raw.posts?.length || 0} posts, ${raw.shareSpaces?.length || 0} shareSpaces) and synced sequences.`
  );
}

async function main() {
  loadEnvFile();

  const pwOverride = getArgValue("--password") || process.env.PG_PASSWORD;
  if (!process.env.DATABASE_URL) {
    throw new Error("Set DATABASE_URL in .env first (see .env.example).");
  }
  if (pwOverride) {
    process.env.DATABASE_URL = applyPasswordOverride(
      process.env.DATABASE_URL,
      pwOverride
    );
  }

  const isExport = process.argv.includes("--export");
  const isRestore = process.argv.includes("--restore");

  const hasGeneratedClient = fs.existsSync(
    path.join(__dirname, "node_modules", ".prisma", "client", "index.js")
  );

  if (!isExport) {
    await ensureDatabaseExists(process.env.DATABASE_URL);
    runCmd(
      hasGeneratedClient
        ? "npx prisma db push --skip-generate"
        : "npx prisma db push"
    );
  } else if (!hasGeneratedClient) {
    runCmd("npx prisma generate");
  }

  const { PrismaClient } = await import("@prisma/client");
  const prisma = new PrismaClient();
  try {
    if (isExport) {
      await exportSnapshot(prisma);
      return;
    }

    const existingUsers = await prisma.user.count();
    if (isRestore || existingUsers === 0) {
      await restoreSnapshot(prisma);
    } else {
      console.log(
        `Database already has ${existingUsers} user(s). Schema synced. Pass --restore to merge a snapshot.`
      );
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Database setup error:", err.message || err);
  process.exit(1);
});

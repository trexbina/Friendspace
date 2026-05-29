# Friendster Messages Module

This folder now contains the full real-time messaging stack for Friendster.

## Features

- Responsive inbox that mirrors the original design while loading conversations dynamically.
- Real-time messaging powered by a custom PHP WebSocket server.
- Read receipts, optimistic message delivery, and conversation badges for unread counts.
- Image uploads with size/type validation; stored under `uploads/chat/`.
- REST endpoints for initial conversation and message history bootstrap.

## Directory Map

- `messages.php` – gated page that bootstraps the chat UI with session data.
- `chat.js` – client logic (WebSocket client, rendering, read receipts, uploads).
- `messages.css` – shared styles for the inbox and chat views.
- `chat_server.php` – standalone PHP WebSocket server.
- `getConversations.php` / `getMessages.php` – conversation and message history APIs.
- `upload_chat_image.php` – AJAX endpoint for chat attachment uploads.
- `TODO.md` – working checklist for ongoing maintenance.

## Prerequisites

- PHP 8.1+ with `mysqli`, `sockets`, and `fileinfo` extensions enabled.
- MySQL database matching the schema in `mysqlDb/friendster/`.
- Existing session/login flow that stores `$_SESSION['user_id']` (already present in the project).

## Running the WebSocket Server

1. Open a terminal in the project root (`d:\xampp\htdocs\Friendster`).
2. Start the server:
   ```powershell
   php Message/chat_server.php
   ```
3. Keep this terminal running while users are chatting. Restart the process to pick up code changes.

The server listens on `ws://<host>:8080/`. Adjust the port inside `Message/chat_server.php` if 8080 is in use.

## Development Notes

- All database access uses prepared statements to mitigate SQL injection.
- Message payloads escape HTML on the client through DOM text nodes (no `innerHTML`).
- Conversations refresh on-the-fly when new messages arrive; no polling is required.
- Image uploads are limited to 5 MB and validated by MIME type via `finfo`.
- Asset paths are normalised so that resources load correctly from the `Message/` subdirectory.

## Manual Smoke Test

1. Sign in with two different browser windows or devices.
2. Launch the WebSocket server and open `Message/messages.php` from both accounts.
3. Confirm conversation list loads; send a text message and ensure both sides see it instantly.
4. Upload an image (≤5 MB) and verify it appears for both users and in the database.
5. Switch focus between conversations and verify unread badges clear after opening.
6. Observe the terminal running `   ` for connection logs/errors.

Document any issues or ideas in `TODO.md` before closing tasks.

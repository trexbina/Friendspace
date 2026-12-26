# Thinkspace — Transfer & Setup on Another PC

When moving this project to another PC, follow these steps (or paste the AI prompt below).

## Quick Setup Steps

1. **Clone & install dependencies**:
   ```bash
   git clone https://github.com/trexbina/Friendspace.git
   cd Friendspace
   npm install
   ```

2. **Create `.env`** (or copy `.env.example` to `.env`) and set your local PostgreSQL password:
   ```env
   DATABASE_URL="postgresql://postgres:YOUR_POSTGRES_PASSWORD@localhost:5432/friendspace?schema=public"
   JWT_SECRET="change-this-to-a-strong-random-32-character-secret"
   ADMIN_PASSWORD="YOUR_LOCAL_ADMIN_PASSWORD"
   ```

3. **Run the portable database setup script (`database.mjs`)**:
   ```bash
   node database.mjs
   ```
   Or override password directly via flag:
   ```bash
   node database.mjs --password YOUR_POSTGRES_PASSWORD
   ```
   What `database.mjs` does automatically:
   - Creates the PostgreSQL `friendspace` database if it does not exist yet.
   - Runs `npx prisma db push` to create all 18 tables.
   - Restores all saved data from `prisma/db-snapshot.json` if you copied one here. Otherwise it creates only the admin account from `ADMIN_PASSWORD`.

4. **Start the app**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

## Updating the Snapshot Before Moving PCs

Run this on your current PC, then copy `prisma/db-snapshot.json` to the new PC yourself (USB or private cloud). It contains accounts and messages, so git ignores it:
```bash
node database.mjs --export
```

---

## Ready-to-Use AI Prompt for Your New PC

Copy and paste this prompt to your AI assistant on the new PC:

> Set up and run this Thinkspace Next.js + PostgreSQL project on this PC.
> 1. Install dependencies with `npm install`.
> 2. Ensure `.env` has `DATABASE_URL` pointing to local PostgreSQL (my postgres password is `<YOUR_PASSWORD>`).
> 3. Run `node database.mjs` (which creates the PostgreSQL database, pushes `prisma/schema.prisma`, and creates the admin account).
> 4. Verify `npm run build` passes and start `npm run dev` on `http://localhost:3000`.

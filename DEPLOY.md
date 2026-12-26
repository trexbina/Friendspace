# Deploy to Vercel

Uses **Prisma Postgres** for data and **Vercel Blob** for uploaded files.

1. **Import the repo:** Vercel → Add New → Project → `Friendspace`, branch `main`.
2. **Database:** project → Storage → Create → Prisma Postgres → connect it to the
   project. Under Settings → Environment Variables, check that `DATABASE_URL` exists.
3. **Files:** project → Storage → Create → Blob, with **Public** access → connect it.
   Check that `BLOB_READ_WRITE_TOKEN` exists. Uploads stay off without it.
4. **Login secret:** add `JWT_SECRET` with a random value of 32+ characters:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

5. **Create the tables**, once, from your computer. Put the online `DATABASE_URL` in
   `.env`, run this, then change `.env` back to your local database:

   ```bash
   npx prisma db push
   ```

6. **Redeploy** so the new variables take effect.

Do not run `db:setup`, `db:restore` or `db:seed` against the online database: they
add demo accounts whose passwords are public in this repo. To make yourself admin,
register on the site, then set your `role` to `admin` with `npx prisma studio`.

## Good to know

- Uploaded files are public to anyone who has their (random) link.
- On Vercel, chat refreshes every 5 seconds and notifications every 15 to 30 seconds.
- Password reset creates a code but does not email it yet, so it only works locally.

# Deploy to Vercel

Uses **Prisma Postgres** for data and **Vercel Blob** for uploaded files.

1. **Import the repo:** Vercel → Add New → Project → `Friendspace`, branch `main`.
2. **Database:** project → Storage → Create → Prisma Postgres → connect it to the
   project. Under Settings → Environment Variables, check that `DATABASE_URL` and
   `DATABASE_URL_POOLED` exist. The app uses the pooled one, so it does not run out of
   connections; deploys use the other to update tables.
3. **Files:** project → Storage → Create → Blob, with **Public** access → connect it.
   Check that `BLOB_READ_WRITE_TOKEN` exists. Uploads stay off without it.
4. **Login secret:** add `JWT_SECRET` with a random value of 32+ characters:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

5. **Tables** are created and updated by each production deploy (see `vercel.json`).
   If a schema change would delete data, the deploy stops instead.
6. **Redeploy** so the new variables take effect.

## Admin account

Set `ADMIN_PASSWORD` (12+ characters) for Production in Vercel and redeploy. The deploy
creates `admin@friendspace.local`, or the address in `ADMIN_EMAIL` if you set one. To
change the password later, use Account settings in the app. If you forget it, set a new
`ADMIN_PASSWORD` and `ADMIN_PASSWORD_RESET=true`, redeploy, then remove `ADMIN_PASSWORD_RESET`.

## Good to know

- Uploaded files are public to anyone who has their (random) link.
- On Vercel, chat refreshes every 5 seconds and notifications every 15 to 30 seconds.
- Password reset creates a code but does not email it yet, so it only works locally.

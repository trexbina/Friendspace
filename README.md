# FriendSpace

A social network with profiles, walls, friends, photo albums, chat, notifications,
profile themes and Share Spaces. Built with Next.js 15, PostgreSQL and Prisma.

## Run it locally

1. Copy `.env.example` to `.env`. Set your PostgreSQL password and an `ADMIN_PASSWORD`.
2. Install, create the database and start:

   ```bash
   npm install
   npm run db:setup
   npm run dev
   ```

3. Open <http://localhost:3000> and log in as `admin@friendspace.local`.

## More

- [Deploy to Vercel](DEPLOY.md)
- [Move to another PC](DATABASE_TRANSFER.md)

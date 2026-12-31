# Hallway

An events site. Visitors browse upcoming and past events, filter them by city and type, and register. Admins create, edit and publish events. Members submit their own, which go public once an admin approves them.

Built with Next.js 16 (App Router), TypeScript, Prisma with SQLite, Zod and Tailwind CSS.

## Run it

Needs Node.js 22.12 or newer.

```bash
npm install
cp .env.example .env
npm run setup
npm run dev
```

Open http://localhost:3000. `npm run setup` creates the database and adds sample events and accounts.

npm 12 reports that some install scripts were blocked. Nothing here needs them.

### Local accounts

| Role   | Email                 | Password              |
| ------ | --------------------- | --------------------- |
| Admin  | `admin@example.com`   | `admin-local-only`    |
| Member | `member@example.com`  | `member-local-only`   |
| Member | `member2@example.com` | `member2-local-only`  |

They come from `prisma/seed.ts`, which refuses to run when `NODE_ENV=production`. New sign-ups are always members.

## Commands

| Command             | What it does                                          |
| ------------------- | ----------------------------------------------------- |
| `npm run dev`       | Development server                                    |
| `npm run build`     | Production build, then `npm start` to serve it        |
| `npm run typecheck` | TypeScript                                            |
| `npm run lint`      | ESLint, with warnings treated as errors               |
| `npm test`          | Unit and service tests, on temporary SQLite databases |
| `npm run test:e2e`  | Browser tests against a production build              |
| `npm run db:reset`  | Deletes local data and seeds again                    |

Browser tests need Chromium once: `npx playwright install chromium`. They use port 3210 and their own database in `.tmp/`, so your local data is untouched.

## How it works

### Event status

| From                  | Action                | To        | Who              |
| --------------------- | --------------------- | --------- | ---------------- |
| Draft, Rejected       | Submit                | In review | Member (owner)   |
| In review             | Withdraw              | Draft     | Member (owner)   |
| In review, Rejected   | Approve               | Published | Admin            |
| In review, Published  | Reject, with a reason | Rejected  | Admin            |
| Published             | Edit                  | In review | Member (owner)   |
| Draft                 | Publish               | Published | Admin, on admin events |
| Published             | Unpublish             | Draft     | Admin, on admin events |

An admin's edit does not change the status. Every other status answers 404 on the public site, images included.

### Rules worth knowing

- An event is past once it **ends**. Registration closes when it **starts**.
- Times are entered and shown in the event's own time zone and stored in UTC.
- One registration per email and event, ignoring case. Capacity is optional, and the last seat cannot be sold twice.
- Members cannot edit a public event after it starts, because editing would take it offline for review.
- An edit or approval based on an outdated version is refused, so an admin never approves content they have not seen.
- Members' drafts are not visible to admins until submitted.
- The public address of an event never changes once it has been published.
- Uploads must be real JPEG, PNG or WebP files: banner up to 5 MB and at least 1000 × 500, thumbnail up to 2 MB and at least 400 × 300. They are cropped, resized and re-encoded.

### Where things are

```
prisma/            schema, migrations, seed
src/lib/           rules without side effects: validation, permissions, time zones, filters
src/server/        database access; every write checks permission here
src/actions/       server actions, which parse forms and call src/server
src/app/           pages
src/components/    UI
tests/unit/        rules and services
tests/e2e/         browser journeys
```

## Before going live

- Set `COOKIE_SECURE="true"` and serve over HTTPS.
- Create the first admin by changing that user's `role` in the database. There is no screen for it.
- SQLite and local uploads suit one server with a persistent disk. For serverless or several servers, change the Prisma datasource and add another `FileStorage` in `src/server/storage.ts`.
- Sign-in throttling is kept in memory, per server process. Sign-up and registration are not rate limited.
- No emails are sent: no registration confirmations, address verification or password resets.

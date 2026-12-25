# TeamBoard

[![CI](https://github.com/useeph/teamboard/actions/workflows/ci.yml/badge.svg)](https://github.com/useeph/teamboard/actions/workflows/ci.yml)

A full-stack, real-time Kanban board. Sign up, create boards, add columns and cards, drag cards between
columns, and share a board with teammates. Every change is broadcast to everyone viewing the board over
Socket.IO.

**Stack:** TypeScript · Next.js 16 (App Router) · Node.js custom server · Socket.IO · PostgreSQL · Prisma ·
Tailwind CSS · zod · Jest · Playwright · Docker · GitHub Actions · Render

![Board view](docs/screenshots/board.png)

## Features

- **Auth**: email/password signup and login. Passwords are hashed with bcrypt. Sessions are HS256 JWTs in an
  `httpOnly`, `SameSite=Lax` cookie.
- **Boards, columns, cards**: full CRUD. New boards start with *To Do / In Progress / Done* columns.
- **Drag and drop**: native HTML5 DnD with a drop-position indicator and optimistic UI. Cards can also be moved
  from the edit dialog (a keyboard-accessible fallback).
- **Live updates**: when anyone changes a board, everyone else viewing it gets the update (Socket.IO rooms per
  board).
- **Sharing**: the owner can add other registered users as board members.
- **Per-user authorization**: every API route checks that the caller owns or is a member of the board. Boards
  you can't access return `404`, so the API doesn't reveal which ids exist. Rename, delete and share are
  owner-only (`403` for members).
- **Validation**: every request body is parsed with zod. Errors come back as `400 { error, issues }`.

## Architecture

```
Browser (React client components)
   │  fetch /api/*  (cookie auth)            │  socket.io (same cookie)
   ▼                                         ▼
┌──────────────────────── server.ts (one Node process, one port) ────────────────────────┐
│  Next.js request handler                       Socket.IO server                         │
│   • App Router pages (RSC)                      • handshake: verify JWT cookie          │
│   • Route handlers /api/boards|columns|cards    • "board:join" → checks access → room   │
│       └─ mutate via Prisma ──► emitBoardEvent() ─► io.to(board:<id>).except(origin)     │
└──────────────────────────────────────────┬──────────────────────────────────────────────┘
                                           ▼
                                     PostgreSQL (Prisma)
```

- **`server.ts`**: a custom Node server that runs Next.js and Socket.IO together on one HTTP server. The
  Socket.IO instance lives on `globalThis`. Route handlers run in the same process, so after a successful
  mutation they call `emitBoardEvent()` (`src/lib/realtime.ts`). The client that made the change sends its
  socket id in an `x-socket-id` header and is left out of the broadcast. It has already updated itself
  optimistically.
- **Clients** handle a `board:event` by re-fetching `GET /api/boards/:id`. This is simpler and more robust than
  merging diffs, and a board is small.
- **Ordering**: cards and columns have dense integer `position`s. The reorder logic in `src/lib/reorder.ts` is a
  set of pure functions. The server applies its output inside a Prisma transaction, and the client reuses the
  same `moveItem()` for optimistic updates. The server and client can't disagree about ordering.

### Why a custom server on Render instead of Vercel?

Socket.IO needs a **long-lived, stateful process** that holds WebSocket connections. Vercel's serverless
functions are short-lived and stateless, so they can't host a Socket.IO server. On Vercel you would need a
separate realtime provider (Pusher, Ably, Supabase Realtime, and so on). TeamBoard runs Next.js through a
custom `server.ts` and ships as a **Docker container on Render**. The REST API, the pages and the WebSocket
server then share one origin, one cookie and one port.

Trade-offs: a custom server gives up some Next.js platform optimizations, such as standalone output tracing and
edge/serverless deployment. Scaling past one instance would need the
[Socket.IO Redis adapter](https://socket.io/docs/v4/redis-adapter/) so that rooms span all instances.

### Data model

`User` 1─* `Board` (owner) · `Board` *─* `User` via `BoardMember` · `Board` 1─* `Column` 1─* `Card`. All
child relations cascade on delete. See `prisma/schema.prisma`.

### REST API

| Method | Path | Description |
| --- | --- | --- |
| POST | `/api/auth/signup` · `/api/auth/login` · `/api/auth/logout` | Session management |
| GET | `/api/auth/me` | Current user |
| GET / POST | `/api/boards` | List my boards / create board |
| GET / PATCH / DELETE | `/api/boards/:id` | Board with columns and cards / rename (owner) / delete (owner) |
| POST | `/api/boards/:id/members` | Share with a user by email (owner) |
| POST | `/api/columns` | Create column |
| PATCH / DELETE | `/api/columns/:id` | Rename or reorder (`position`) / delete |
| POST | `/api/cards` | Create card |
| PATCH / DELETE | `/api/cards/:id` | Edit title/description / delete |
| POST | `/api/cards/:id/move` | `{ toColumnId, toIndex }` (drag and drop) |
| GET | `/api/health` | Liveness and DB check (used by Docker and Render) |

## Running locally

Prerequisites: Node 20+ (CI uses 22), Docker.

```bash
cp .env.example .env          # DATABASE_URL points to the compose Postgres on port 54330
npm install
npm run db:up                 # docker compose up -d db
npm run db:migrate            # prisma migrate deploy
npm run db:seed               # demo@teamboard.dev / password123
npm run dev                   # http://localhost:3000 (Next dev + Socket.IO via tsx server.ts)
```

Production build:

```bash
npm run build                 # prisma generate + next build + esbuild bundle of server.ts -> dist/server.js
npm start
```

To run everything in Docker:

```bash
docker compose --profile full up --build   # app on http://localhost:3000, Postgres included
```

## Screenshots

These were captured from the running app with Playwright (`scripts/screenshots.ts`).

| Landing | Login |
| --- | --- |
| ![Landing](docs/screenshots/landing.png) | ![Login](docs/screenshots/login.png) |
| **Boards** | **Edit card** |
| ![Boards](docs/screenshots/boards.png) | ![Card modal](docs/screenshots/card-modal.png) |

## Tests

```bash
npm test                      # Jest unit tests
npm run test:e2e              # Playwright (needs a migrated DB and `npm run build`; it starts the server itself)
```

- **Unit (Jest, `tests/unit`)** cover:
  - zod validation schemas
  - authorization helpers (owner/member/stranger → 200/403/404)
  - reorder logic (same-column, cross-column, empty column, clamping, sparse positions, no-op)
  - bcrypt hashing
  - JWT session signing and verification (tampered and expired tokens)
  - cookie parsing
- **E2E (Playwright, `tests/e2e`)**:
  1. Sign up → create a board → add a card → **drag it to Done**. A second browser context checks that the add
     and the move arrive live over Socket.IO, and a reload checks that the move persisted.
  2. API security: unauthenticated `401`, another user's board `404`, invalid input `400`.

## CI/CD

`.github/workflows/ci.yml` runs on every push and PR:

1. **quality**: `npm ci` → ESLint → `tsc --noEmit` → Jest with coverage
2. **e2e**: Postgres 16 service container → `prisma migrate deploy` → seed → `next build` → Playwright
   (Chromium). On failure the report is uploaded as an artifact.
3. **docker**: builds the multi-stage `Dockerfile` with Buildx and the GHA layer cache.
4. **deploy**: runs only on pushes to `main` after all three jobs pass. It calls the Render deploy hook from
   the `RENDER_DEPLOY_HOOK_URL` secret. If the secret isn't set, the job prints a notice and skips the deploy.

### Deploying to Render

1. In Render, choose **New → Blueprint** and point it at this repo. `render.yaml` creates the Docker web service
   and a Postgres database, generates `JWT_SECRET` and sets `COOKIE_SECURE=true`.
2. Copy the service's **Deploy Hook URL** (Settings → Deploy Hook) into a GitHub Actions secret named
   `RENDER_DEPLOY_HOOK_URL`.
3. From then on, every green build on `main` deploys automatically. The container runs
   `prisma migrate deploy` on startup.

## Project structure

```
server.ts                 custom Next.js + Socket.IO server
prisma/                   schema, SQL migrations, seed
src/app/                  App Router pages and /api route handlers
src/components/           BoardView (DnD + realtime), CardModal, forms
src/lib/                  validation, authz, reorder, session, realtime, prisma helpers
tests/unit, tests/e2e     Jest and Playwright
Dockerfile, render.yaml, .github/workflows/ci.yml
```

## What I learned

_To be filled in by the author, honestly, after working through the code. Suggested topics:_

- [ ] Running Next.js App Router behind a custom Node server and what that gives up
- [ ] Socket.IO rooms, handshake authentication and excluding the originating socket
- [ ] Why serverless platforms don't fit persistent WebSocket servers
- [ ] Designing ordered lists (dense integer positions vs. fractional indexing) and transactional reorders
- [ ] Per-resource authorization and returning 404 vs. 403
- [ ] zod validation at API boundaries
- [ ] Prisma migrations and seeding in Docker and CI
- [ ] HTML5 drag and drop and testing it with Playwright
- [ ] Multi-stage Docker builds and GitHub Actions service containers

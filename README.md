# Invitely

![Invitely — digital invitations for Telugu weddings and family celebrations](public/og-invitely.png)

Invitely turns a wedding or family celebration into one shareable invitation link. It leads with Telugu wedding traditions, with illustrated designs for engagements, housewarmings, birthdays, baby showers, and anniversaries.

Guests can open an illustrated envelope, check the schedule and venue, and RSVP from their phone. Hosts can customize invitations, share personal guest links, and track attendance and headcounts by ceremony.

## What’s in the project

- Nine curated templates with live guest previews and replayable openings.
- Telugu wedding schedules covering family blessings, muhurtham, and reception.
- Sample RSVPs in the public demos that stay in the browser.
- A host editor, guest list, ceremony-level RSVP dashboard, and event planning tools.
- An optional QR ticket and check-in flow for events that use ticketing.

The web app uses Next.js 15 App Router, React, TypeScript, Tailwind CSS and CSS Modules. The backend in [backend/](backend) is a Go service built on [OpenRSVP](https://github.com/yannkr/openrsvp) with SQLite: sign-in by email link, invitations, guest lists, replies, check-in, the planner, uploads and templates.

## Local development

You need Node.js 22+ and Go 1.26+ (Go downloads the toolchain it needs on first build).

```bash
npm ci
cp .env.example .env.local
cp backend/.env.example backend/.env
```

Start everything with one command:

```bash
npm run dev          # Go API on localhost:8787 and the web app on localhost:3000
```

Open [localhost:3000](http://localhost:3000). To sign in, enter any email: in development the sign-in link is printed in the terminal (and saved in `backend/data/api.log`) instead of being emailed. Emails listed in `ADMIN_EMAILS` (backend/.env) can manage templates. Ctrl-C stops both.

`npm run dev` refuses to start if Invitely is already running, and says which process holds the port; `npm run preview` refuses while any dev server of this project runs. Each Next.js server can use over 1 GB while compiling, so several at once (or a build next to one) fill a laptop's memory. Use the one that is running, or stop it first.

| Command | What it runs |
| --- | --- |
| `npm run dev` | API and web app (Turbopack; peaks around 1.3 GB of memory) |
| `npm run dev:web` / `npm run dev:api` | Only one of them |
| `npm run preview` | Production build of the web app on port 3000; needs the API (`npm run dev:api`) |
| `npm run e2e:pages` | Visits every page signed out and signed in, at desktop and phone width |
| `npm run e2e:guest` | Opens every template as a guest and checks each chapter |
| `npm run e2e:editor` | Opens every editor tab and checks the live preview follows edits |
| `npm run e2e:cache` | Checks a host's edit, unpublish and republish reach guests straight away |

Run the end-to-end checks against `npm run preview`, not the dev server. They need Playwright's browser once: `npx playwright install --only-shell chromium`. Screenshots go to `test-results/`.

| Web app variable | Purpose |
| --- | --- |
| `BACKEND_URL` | Where the Go backend runs |
| `NEXT_PUBLIC_APP_URL` | App origin for share links and social previews |
| `NEXT_PUBLIC_ROOT_DOMAIN` | Invitation domain used for subdomain routing |
| `NEXT_PUBLIC_APP_NAME` | Product name used in the host app |

The backend's settings are documented in [backend/.env.example](backend/.env.example). In production, set an email provider there so sign-in links are delivered.

## Checks

```bash
npm run typecheck
npm run build
```

The repository’s `npm run lint` script uses Next.js lint and requires an ESLint configuration.

## Source map

| Path | Responsibility |
| --- | --- |
| `src/app/page.tsx`, `src/app/templates/` | Landing page, curated gallery, and live previews |
| `src/components/invite/` | Guest invitation, opening animations, schedule, and RSVP |
| `src/components/editor/`, `src/app/dashboard/` | Host editing, guest management, and event planning |
| `src/lib/templates.ts`, `src/lib/traditions.ts` | Template definitions and ceremony defaults |
| `src/lib/backend/` | Calls from the web app to the Go backend |
| `backend/internal/invitely/`, `backend/internal/database/migrations/` | Invitely's API, access checks and database schema |

## Hosting

The production app is two processes: the Next.js server and the Go backend with its SQLite file and uploads folder. [docs/DEPLOY.md](docs/DEPLOY.md) runs both on one VPS with Docker Compose and Caddy (automatic HTTPS, including each invitation's subdomain) and nightly backups. A hosting target needs to support those features as well as the intended invitation URLs. Set `NEXT_PUBLIC_APP_URL` to the deployed HTTPS origin so social previews resolve to the bundled image.

## Artwork and licensing

The invitation illustrations and social preview are bundled in `public/`. Geist is distributed with its [SIL Open Font License](public/landing/geist-OFL.txt). Lucide supplies general-purpose icons.

The background photos are from Unsplash. Credits go to [Maksym Tymchyk](https://unsplash.com/photos/DbCggUHnSXs), [Valkyrie Pierce](https://unsplash.com/photos/5H5xjUsgpLY), [Georgia de Lotz](https://unsplash.com/photos/1n_HNfGVBxE), and [Annie Spratt](https://unsplash.com/photos/qJQcpKHtkJI) ([botanical paper](https://unsplash.com/photos/Yu-PUYHMVlg)).

Project source is copyright its owners. See [LICENSE](LICENSE).

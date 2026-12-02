# Invitely: product, pricing and architecture plan

Written on 1 December 2026 from three planning notes (a market and competitor study, a
"browser-first" architecture note, and an architecture review), each checked against the
code. Where a note was wrong or out of date, this file says what is actually true.

Status marks: **Done** (in the code now), **Next** (agreed, not built), **Later** (worth doing
after launch), **Skip** (decided against, with the reason).

---

## 1. Market and pricing

### What the competitor study says

Digital invitation businesses make money in five ways:

| Model | Examples | How they charge |
| --- | --- | --- |
| One-time fee per event (India) | Zareqia, MyShaadhiLink, ShareInvite | Roughly ₹299 to ₹4,999 per invitation, unlimited guests |
| Free cards plus marketplace | WedMeGood | Free static images and videos; money from vendor ads |
| Freemium plus subscription for power users | Luma, Partiful | Free for casual hosts; paid plans and ticket fees for organisers |
| Pay per guest or per send | Paperless Post, Greenvelope | Coins or tiers by number of recipients |
| Free website, paid registry and print | WithJoy, Zola | Money from gifts and stationery, not the invitation |

Carrd (one-page sites) and iLovePDF (free browser tools) are cited as examples of very lean,
high-margin products.

> The prices, revenue figures and percentages in the study (for example "80% of guests decide
> from the WhatsApp preview", "1.5% of guests sign up", "2 to 3 times more sign-ups") have no
> sources. Treat them as guesses to measure after launch, not as facts.

### What we take from it

- **Never charge per guest.** Invitations are forwarded to WhatsApp groups; guest counts are
  unknowable and pricing by them fails in India.
- **One-time payment per event for couples and families.** Subscriptions only for wedding
  planners and studios, later.
- **A real free plan** with a small "Made with Invitely" footer, so every free invitation
  shows the product to hundreds of guests.
- **Enforce every limit in the Go backend**, never only in the browser.

### How the free plan should work: the iLovePDF pattern

iLovePDF gives the useful thing away (merge, split, compress, no account needed) and asks for
money only at the moment the user most wants more: a bigger file, a batch, a repeat job. Free is
generous enough to be loved and shared; the upgrade appears exactly when its value is obvious.
Applied to Invitely:

| iLovePDF does | Invitely equivalent | Status |
| --- | --- | --- |
| Works with no sign-up | Anyone can open any template, put in their own names and date, and see the live result signed out | **Done** (template customize page) |
| Every tool is usable for free | Every template, opening and feature can be **tried** free in the editor and preview, including the paid ones | **Next**: mark paid ones "Celebration" but never hide them |
| Sign-up only when it is needed | Sign-in is asked only to save or publish | **Done** |
| Paywall at the high-value moment, not at the door | The upgrade prompt appears when the host **publishes** with a paid template or opening, removes the footer, adds a 3rd ceremony or 6th photo, or reaches 50 replies | **Next** |
| Limits that a casual user never hits | Free covers a birthday or a small family event fully; a full wedding naturally needs Celebration | **Next** (limits in the table below) |
| Free users advertise it | "Made with Invitely" footer on free invitations, seen by every guest | **Next** |
| Free single-purpose tools bring search traffic | Free browser tools (section 2) | **Later** |
| Ads on the free tier | **Skip**: guests are not our customers, and ads on a wedding invitation would cheapen it |

Rules that follow from it:

- **Never block a guest.** Limits apply to what the host can do or see, never to a guest
  opening the invitation or replying.
- **Show the paid thing working before asking for money.** A host who has already seen the
  mandapam opening with their own names pays far more readily than one reading a feature list.
- **One clear upgrade message at the moment of need**, naming what it unlocks, with the price.
  No pop-ups while designing.

### Plans (draft, needs decisions)

Two plans, not three. Custom domains are deferred, and personal guest links are not a
reason for a third tier.

| | Free (₹0) | Celebration (₹999, one-time per event) |
| --- | --- | --- |
| Published invitations | 1 | 1 full event per purchase, unlimited edits |
| Templates and openings | Starter templates, envelope opening | All templates and openings (mandapam, curtain, scratch card, candles) |
| Branding | "Made with Invitely" footer | No branding |
| Ceremonies and replies | 2 ceremonies, 50 replies | Unlimited, plus CSV export |
| Photos and music | 5 photos, built-in music | 25 photos, own music upload |
| Planning | Basic checklist | Full planner: budget, vendors, stay, transport, team, QR check-in, wish book |

Open questions:

1. **The 51st reply on a free invitation.** Recommended: keep accepting replies (guests are
   not our customers and must never see an error) and ask the host to upgrade to see them all.
2. **Personal guest links** (each guest's own secret link, `?g=<token>`). They make replies
   accurate and the preview personal. Making them paid-only weakens the free product.
3. **Invitations that already exist**: keep everything they have now, or move to the free plan.
4. **Prices** in rupees and in dollars for NRI families.

### Payments

| When | How | Status |
| --- | --- | --- |
| Day one | Manual UPI payment, then a one-click upgrade in `/admin` | **Next**: tests whether people pay before any payment code is written |
| India | Razorpay (UPI, cards), webhook sets the plan | **Later** |
| NRI families | A merchant of record (Dodo Payments or Paddle) that handles foreign tax | **Later** |
| Planners and studios | Monthly plan or bundles of event credits, with their own branding | **Later**, after about 20 paying couples |

Webhooks must be idempotent: store each provider event id so a repeated webhook is ignored.

---

## 2. Growth

| Idea | Verdict |
| --- | --- |
| "Made with Invitely · Create yours" footer on free invitations | **Next**, with the plans |
| Short screen recordings of the openings (mandapam, scratch card) for Instagram Reels and YouTube Shorts, linking to a live template preview | **Later**, no code needed |
| Give a few free Celebration invitations to wedding photographers and planners | **Later**, no code needed |
| Let people design before signing up | **Done**: the template customize page works signed out and asks for sign-in only when saving |
| "Private guest list, deleted 90 days after the event" as a trust message | **Done** in the product; worth saying on the landing page |

### Free browser tools for search traffic

Single-purpose tools that run entirely in the visitor's browser (no server cost), each
ending in one clear offer: "turn this into a live invitation with RSVP and music".

| Tool | Verdict | Reuses |
| --- | --- | --- |
| Invitation wording in 13 languages (wedding, birthday, housewarming), one page per language | **Build first**: real search demand, few good regional-language sites | Invitation text in 13 languages, template wording |
| WhatsApp invitation card maker (design, names, date, download an image) | **Build first**: high search demand. The card carries a small Invitely mark so it leads to the live product instead of replacing it | Template artwork and fonts |
| UPI shagun QR card | **Build second**: small, quick, clear need | QR code library, UPI checks |
| WhatsApp invite and reminder message writer | **Later** | Dashboard message templates |
| Add-to-calendar and save-the-date link maker | **Later** | Calendar file generation |
| Guest headcount estimator (invited, likely to come, plates to order) | **Later** | Reply and headcount logic |
| Wedding hashtag generator | **Skip**: crowded, does not lead to the product |

Search traffic takes months. Each tool needs a real page with useful text, not only a form.
Build two, measure, then decide.

---

## 3. Architecture

### Current setup (keep it)

One VPS with Docker Compose: Caddy (HTTPS, including each invitation's subdomain) in front
of the Next.js server and the Go API with SQLite. About $6 to $15 a month. In local tests
the API used about 27 MB and the web server about 90 MB. See `docs/DEPLOY.md`.

### What the architecture notes proposed, checked against the code

| Proposal | Status |
| --- | --- |
| Cache the public invitation page; refresh it on save, publish, rename and delete | **Done**: cached for 5 minutes. Personal links (`?g=`), signed-in hosts (who may see a draft) and errors are never cached. Tested by `npm run e2e:cache` |
| Cache the WhatsApp preview image and version its address by the last edit | **Done**: `og?v=<version>`; public cache for the shared card, private for personal cards; about 70 KB |
| SQLite: WAL mode, busy timeout, one writer | **Done** (was already in `sqlite.go`) |
| Continuous database backup (Litestream) | **Done**, optional: turn on with a storage bucket, see `docs/DEPLOY.md`. The nightly backup still covers uploads |
| Send `/api/v1` from Caddy straight to Go | **Done** (was already in `deploy/Caddyfile`) |
| Compress photos in the browser before upload | **Done** (was already in `upload.ts`, for photos over 400 KB) |
| Archive the prototype folders | **Done** |
| Move photos and music to Cloudflare R2 | **Later**, only when disk space becomes a problem. Per-folder caps already exist |
| Cache pages at Cloudflare | **Later**. Cloudflare does not cache HTML unless a rule says so, and personal links must be excluded |
| Postgres "with zero rewrites" | **Later**. The migrations exist but Invitely has never run on Postgres; test before relying on it |
| Error alerts (Sentry) and an uptime check | **Later**, at launch |
| Keep drafts only in the browser to save database writes | **Skip**: saving is a tiny write, and browser-only drafts are lost when a host moves from laptop to phone |
| Rewrite the backend for Cloudflare Workers | **Skip**: throws away a working backend to save a few dollars |
| Vercel plus Railway hosting | **Skip**: costs more than the VPS setup that is already built |
| Personal links like `?to=Ramesh+Family&tier=vip` | **Skip**: anyone can edit them. Invitely already uses a secret token per guest |
| Custom domains for couples | **Later**: high support effort, low demand at launch |

### Load, honestly

The notes worried about 800 guests opening a forwarded link within minutes. That is about 3
requests a second, which one small server handles without caching. The cache is still worth
having because it is cheap and absorbs larger spikes.

---

## 4. Launch checklist

**Accounts and setup** (needs the owner)
- [ ] VPS and domain; point the domain and `*.domain` at the server.
- [ ] Email provider (SMTP, SendGrid or SES) with a verified sending domain; test a real sign-in link.
- [ ] Storage bucket for Litestream (Cloudflare R2 free tier is enough).
- [ ] Delete the old Supabase project; rotate the Resend key if it stays in use.

**Product**
- [ ] Decide the open questions in section 1, then build plans, limits, the footer and the admin upgrade button.
- [ ] Test WhatsApp previews on real Android and iPhone.
- [ ] Lawyer review of Privacy and Terms; native-speaker review of non-English text.

**After launch**
- [ ] First paying customers through manual UPI; then Razorpay.
- [ ] The first two free tools.
- [ ] Reels of the openings; seed photographers and planners.

## 5. Template and gallery ideas from the showcase

[Reference collection](https://showcase-nine-pi.vercel.app/#collection)

### Gallery and previews

- Open live previews from the gallery with Replay and Customize. Return visitors to the same
  filters and scroll position when they close a preview.
- Add ceremony discovery alongside state and faith. Let guests find Gaye Holud and Bandhani Pithi
  by searching for Haldi while keeping the local names on the cards.
- Make the hero seal interactive and let hosts try opening styles in the editor. Explore Temple
  Doors and Kolam & Lamp as reusable openings.
- Expand the existing guest demo with schedule and venue actions. Keep the RSVP visible in Host view
  after a sample guest submits it.

### Template additions

All nine designs below are in the catalog. The table retains the original rollout order.

| Priority | Invitely concept | What it adds |
| --- | --- | --- |
| First | Destination Wedding · **Goa Weekend** | A ticket-inspired opening with a weekend itinerary, hotel and arrival details, and venue directions. |
| First | Retirement Felicitation · **The Next Chapter** | A single-honouree invitation with a scroll opening, a career timeline, and space for tributes. |
| First | Half-Saree Ceremony · **Silk & Jasmine** | A Telugu family milestone with a silk border, jasmine, and ceremony and lunch timings. |
| First | Upanayanam · **Kolam & Brass** | A dedicated ceremony invite with a kolam and brass lamp, the muhurtham, and meal details. |
| First | Seemantham · **Bangles & Blessings** | A regional baby-shower variant with bangle motifs and space for family blessings. |
| Later | Mehendi · **Henna Courtyard** | A dedicated pre-wedding design with henna borders and an evening schedule. The reference mentions Mehendi within a wedding sample. |
| Later | Birthday Party · **Confetti Box** | A playful gift opening and party details for older children. |
| Later | Milestone Birthday · **After Dark** | An age-editable invitation with an adult evening-party design. |
| Later | Any Occasion · **Open Invitation** | A neutral design with an editable event title for occasions outside the catalog. |

The collection already includes reception, sangeet, housewarming, naming, engagement, anniversary,
and first-birthday designs. New variants in those categories should have a distinct use or opening.

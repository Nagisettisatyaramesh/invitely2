# Security review

Reviewed on 30 November 2026, after moving from Supabase to the Go backend. Each item says
what protects it and where; items marked **Tested** are covered by
`backend/internal/invitely/invitely_test.go` or were exercised in a browser.

## Who can see and change what

| Area | Protection | Status |
| --- | --- | --- |
| Signing in | One-time email links (15 minutes, single use, stored hashed), rate limited to 10 attempts per minute per network address. Sessions last 7 days in an `HttpOnly`, `SameSite=Lax` cookie that is `Secure` in production. | OpenRSVP, unchanged |
| Managing an invitation | Every `/api/v1/invitely/invites/{id}/...` request checks the signed-in person is the owner, a co-host, or on the invitation's team by verified email. Anyone else gets a 404, so invitation IDs reveal nothing. | **Tested** |
| Deleting an invitation, changing its team | Owner only. | **Tested** |
| Rows inside an invitation (guests, replies, tasks, vendors...) | Every query filters by both the row's ID and the invitation's ID, so an ID from another invitation never matches. | Reviewed |
| Planner lists | One handler with an allowlist per table: unknown columns, wrong types and values outside the allowed set are refused. | **Tested** |
| Draft invitations | The public page shows drafts only to the people who manage them. | **Tested** |
| Template admin | Only emails in `ADMIN_EMAILS`. Template JSON is re-validated by the web app before use (`src/lib/template-schema.ts`). | **Tested** |
| Middleware | Only checks a session cookie exists, to send signed-out visitors to /login. Every real check happens in Go. | Reviewed |

## Guests and the public

| Area | Protection | Status |
| --- | --- | --- |
| Personal guest links | 12-character random tokens (about 71 bits). | Reviewed |
| Replies | Hidden bot field, minimum fill time, 8 replies per address per invitation per hour (40 overall), 1500 per invitation, counts clamped, only the ceremonies the guest is invited to are accepted. | **Tested** |
| Withdrawing a reply | Needs the reply's 10-character ticket code (about 50 bits), 20 attempts per hour per address. | Reviewed |
| Wish book | Only when the host turns it on; bot field, timing and rate limits, 2000 per invitation; hosts can remove any wish. | **Tested** in a browser |
| Rate limits behind the proxy | Caddy sends the visitor's address as `X-Real-IP`; the backend trusts it only from the private network (`TRUSTED_PROXIES`). The web container is not exposed directly. | Reviewed |
| Guest data retention | Guests, replies and wishes are deleted 90 days after the event, every six hours, as the privacy page promises. | **Tested** |

## Files

| Area | Protection | Status |
| --- | --- | --- |
| File type | Decided from the file's bytes, not its name or the browser's claim. HTML, SVG and scripts are refused. | **Tested** |
| Serving | Random names, `nosniff`, `Content-Security-Policy: default-src 'none'`, no directory listing, no path traversal. | **Tested** |
| Private documents | Served only to people who manage the invitation. | **Tested** in a browser |
| Disk use | 10 MB per photo, 20 MB per song or document, 500 MB per invitation and kind. | Reviewed |
| Uploaded artwork in designs | Only files uploaded to this backend are accepted as artwork (`uploadedArtwork`). | Reviewed |

## The web app

| Area | Protection | Status |
| --- | --- | --- |
| Cross-site requests | Browser changes need the backend's CSRF token; server-side calls use the session as a Bearer token; Next.js server actions check the origin. | Reviewed |
| After sign-in redirects | Only paths on this site (`src/lib/next-path.ts`). | Reviewed |
| Text from hosts and guests | Rendered by React, which escapes it; `javascript:` links are blocked by React 19. | Reviewed |
| Editor preview messages | Both sides check the message comes from the same origin. | Reviewed |
| Framing | `frame-ancestors 'self'` from Caddy. | Reviewed |
| HTTPS | Caddy, with HSTS. Certificates for invitation subdomains are issued only for invitations that exist. | Reviewed |

## Known limits and next steps

1. **Email deliverability decides whether anyone can sign in.** Configure SPF and DKIM for the sending domain before launch.
2. **The surprise lock is a reveal, not a secret.** The invitation is sent to the browser and hidden until the unlock time; do not put anything confidential in it.
3. **Hosts can link to any website** in hotel, map and livestream links. They are their own invitation's authors, so this is by design.
4. **One server.** Rate limits and the SQLite database live on one machine. That suits the expected load; scaling out means Postgres (supported by OpenRSVP) and shared rate limits.
5. **Legal text.** The privacy page now names the real processors, but it is still a draft that needs a lawyer's review.

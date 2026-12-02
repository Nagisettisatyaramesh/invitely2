# Sign-in setup

Invitely signs hosts in with a one-time email link. There are no passwords. The Go backend
(`backend/`) creates the link, emails it, and sets an `HttpOnly` session cookie when the link
is opened at `/auth/verify` on the web app.

## Development

Nothing to configure. Request a link on `/login` and copy the `verify_url` the backend prints
in its terminal. Sign-in links expire after 15 minutes and work once.

## Production

In `backend/.env`:

| Variable | Value |
| --- | --- |
| `ENV` | `production` |
| `BASE_URL` | The web app's public origin, for example `https://invitely.app`. Links in emails point here. |
| `NOTIFICATION_EMAIL_PROVIDER` | `smtp`, `sendgrid` or `ses` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM` | For SMTP |
| `SENDGRID_API_KEY`, `SENDGRID_FROM` | For SendGrid |
| `SES_REGION`, `SES_USERNAME`, `SES_PASSWORD`, `SES_FROM` | For Amazon SES |
| `ADMIN_EMAILS` | Comma-separated emails that may manage templates |
| `TRUSTED_PROXIES` | The reverse proxy's address, so rate limits see each visitor's real IP |

Send the sending domain's SPF and DKIM records before launch, or sign-in emails will land in spam.

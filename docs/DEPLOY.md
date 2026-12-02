# Deploying Invitely on a VPS

Invitely runs as three small containers behind Caddy, which handles HTTPS by itself:

| Service | What it is | Memory in use |
| --- | --- | --- |
| `caddy` | HTTPS, compression, routing | ~30 MB |
| `web` | Next.js server (pages, previews, share cards) | ~90 MB idle |
| `backend` | Go API with SQLite (sign-in, invitations, replies, uploads) | ~30 MB idle |
| `backup` | Nightly copy of the database and uploads | a few MB |

A 2 vCPU / 2 GB server (Hetzner CX22, DigitalOcean basic, Lightsail) is plenty to start.
SQLite runs in WAL mode on the same disk; it comfortably serves thousands of guests replying
at once. Move to Postgres (OpenRSVP supports it) only if you need several API servers.

## 1. DNS

Point both records at the server's IP:

- `A  invitely.example.com`
- `A  *.invitely.example.com` (each invitation lives at `slug.invitely.example.com`)

## 2. Configure

```bash
git clone <this repository> invitely && cd invitely
cp deploy/.env.example deploy/.env
```

Fill in `deploy/.env`: the domain, an email for Let's Encrypt, `ADMIN_EMAILS`, and an email
provider (SMTP, SendGrid or SES) so sign-in links are delivered. See [SETUP-LOGIN.md](SETUP-LOGIN.md).

## 3. Start

```bash
docker compose -f deploy/docker-compose.yml --env-file deploy/.env up -d --build
```

Caddy requests certificates for the main domain at once. Invitation subdomains get theirs on
first visit, and only after the backend confirms the invitation exists, so nobody can make
the server request certificates for made-up names.

## 4. Updates

```bash
git pull
docker compose -f deploy/docker-compose.yml --env-file deploy/.env up -d --build
```

Database migrations run automatically when the backend starts.

## Swap

Add a 2 GB swap file once, so a sudden burst of traffic slows the server down instead of
stopping a container:

```bash
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

## Backups

The `backup` service writes `deploy/backups/invitely-<date>.db.gz` and an uploads archive every
night and keeps 14 days. Copy that folder off the server (for example `rclone sync` to object
storage), because a backup on the same disk does not survive losing the server.

To restore: stop the stack, copy the unzipped `.db` file into the `invitely-data` volume as
`invitely.db`, unpack the uploads archive into the same volume, and start the stack.

## Continuous backup (recommended)

The nightly backup can lose up to a day of replies. Litestream streams every database change
to S3-compatible storage within seconds instead:

1. Create a bucket (Cloudflare R2's free tier is plenty) and an access key for it.
2. In `deploy/.env`, fill in the `LITESTREAM_*` values and uncomment `COMPOSE_PROFILES=litestream`.
3. Run the usual `docker compose ... up -d`.

To restore: stop the stack, then restore into the data volume and start again:

```bash
docker compose -f deploy/docker-compose.yml --env-file deploy/.env stop backend
docker compose -f deploy/docker-compose.yml --env-file deploy/.env run --rm litestream \
  restore -if-replica-exists -o /data/invitely.db /data/invitely.db
docker compose -f deploy/docker-compose.yml --env-file deploy/.env up -d
```

Move the old `invitely.db` (and its `-wal` and `-shm` files) aside first if they exist.
Uploaded photos and music are not in the database; the nightly backup keeps those.

## Why this is efficient

- `/api/v1` goes from Caddy straight to Go, so API calls never pass through Node.
- Uploaded photos and music are served with year-long cache headers (their names never change),
  and Caddy compresses everything else.
- The template gallery and previews are rendered once and cached; admin changes refresh them
  within a minute.
- Both images are small (API about 45 MB, web about 340 MB) and run as non-root users with
  memory limits, so one misbehaving process cannot take the server down.

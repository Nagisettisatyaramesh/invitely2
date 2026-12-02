// Where to send someone after signing in. Only paths on this site are allowed, so a crafted
// link cannot bounce a fresh session to another website.
export function safeNext(raw: string | null | undefined, fallback = "/dashboard"): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return fallback;
  return raw;
}

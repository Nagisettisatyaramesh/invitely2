import { cookies, headers } from "next/headers";
import { unstable_cache } from "next/cache";
import type { Invite } from "@/lib/types";

// The Go backend. Server code calls it directly with the visitor's session as a Bearer
// token; the browser reaches it through the same-origin /api/v1 path (see next.config.ts).
export const BACKEND_URL = (process.env.BACKEND_URL || "http://localhost:8787").replace(/\/$/, "");

export type Organizer = { id: string; email: string; name: string; isAdmin: boolean };

export type ApiResult<T> = { data: T; error?: undefined; status: number } | { data?: undefined; error: string; status: number };

// Calls the backend at path (starting with /api/v1) as the signed-in visitor, if any.
export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown } = {}): Promise<ApiResult<T>> {
  const session = (await cookies()).get("session")?.value;
  // The visitor's address, set by the reverse proxy, so the backend rate-limits per visitor.
  const realIp = (await headers()).get("x-real-ip");
  const res = await fetch(BACKEND_URL + path, {
    method: init.method ?? "GET",
    headers: {
      ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(session ? { Authorization: `Bearer ${session}` } : {}),
      ...(realIp ? { "X-Real-IP": realIp } : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  }).catch(() => null);
  if (!res) return { error: "The server is not reachable. Please try again.", status: 503 };
  const json = await res.json().catch(() => null);
  if (!res.ok) return { error: (json && (json.error || json.message)) || "Something went wrong.", status: res.status };
  return { data: json as T, status: res.status };
}

// The signed-in organizer, or null.
export async function currentUser(): Promise<Organizer | null> {
  if (!(await cookies()).get("session")?.value) return null;
  const { data } = await api<Organizer>("/api/v1/auth/me");
  return data ?? null;
}

const invitePath = (id: string) => `/api/v1/invitely/invites/${encodeURIComponent(id)}`;

// The invitation, if the signed-in person may manage it; otherwise null.
export async function getInvite<T = Invite>(id: string): Promise<T | null> {
  const { data } = await api<T>(invitePath(id));
  return data ?? null;
}

const LISTS = {
  guests: "/guests",
  rsvps: "/rsvps",
  event_team: "/team",
  tasks: "/c/tasks",
  expenses: "/c/expenses",
  vendors: "/c/vendors",
  timeline_items: "/c/timeline_items",
  accommodations: "/c/accommodations",
  transport_items: "/c/transport_items",
  event_documents: "/c/event_documents",
  wishes: "/wishes",
} as const;

// One of the invitation's lists, newest first unless the list has its own order.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function listOf<T = any>(id: string, list: keyof typeof LISTS): Promise<T[]> {
  const { data } = await api<T[]>(invitePath(id) + LISTS[list]);
  return data ?? [];
}

export async function getNotes(id: string): Promise<string> {
  const { data } = await api<{ body: string }>(invitePath(id) + "/notes");
  return data?.body ?? "";
}

export async function getAccess(id: string): Promise<{ can_manage: boolean; is_owner: boolean } | null> {
  const { data } = await api<{ can_manage: boolean; is_owner: boolean }>(invitePath(id) + "/access");
  return data ?? null;
}

export type PublicInvite = { id: string; slug: string; event_type: string; published: boolean; config: unknown; updated_at?: string };
export type PublicGuest = { id: string; name: string; token: string; events: string[] };

// The guest-facing invitation: published ones for anyone, drafts for the people who manage
// them. With a guest token it also returns that guest.
export async function publicInvite(slug: string, guestToken?: string | null): Promise<{ invite: PublicInvite; guest?: PublicGuest } | null> {
  // Someone opening the plain link, not signed in: the shared, cached copy. Personal links
  // (?g=, which show the guest's name) and signed-in hosts (who may see their draft) always
  // ask the backend directly, so nothing personal or unpublished is ever cached.
  if (!guestToken && !(await cookies()).get("session")) return cachedPublishedInvite(slug.toLowerCase());
  const q = guestToken ? `?g=${encodeURIComponent(guestToken)}` : "";
  const { data } = await api<{ invite: PublicInvite; guest?: PublicGuest }>(`/api/v1/invitely/public/invites/${encodeURIComponent(slug.toLowerCase())}${q}`);
  return data ?? null;
}

export async function publicTicket(slug: string, code: string) {
  const { data } = await api<{ name: string; ticket_code: string; checked_in_at: string | null; attending: boolean; invite: PublicInvite }>(
    `/api/v1/invitely/public/invites/${encodeURIComponent(slug.toLowerCase())}/tickets/${encodeURIComponent(code.toUpperCase())}`,
  );
  return data ?? null;
}

// The cache tag of an invitation's public page; refreshPublicInvite (dashboard actions)
// clears it whenever the host saves, publishes, renames or deletes.
export const publicInviteTag = (slug: string) => `public-invite:${slug.toLowerCase()}`;

// The published invitation everyone sees, cached for five minutes, so a link forwarded to
// a few hundred people costs one backend call rather than one per guest. Only a successful
// answer is kept: a failure throws, and unstable_cache does not store it.
function cachedPublishedInvite(slug: string): Promise<{ invite: PublicInvite } | null> {
  return unstable_cache(
    async () => {
      const res = await fetch(`${BACKEND_URL}/api/v1/invitely/public/invites/${encodeURIComponent(slug)}`, { cache: "no-store" });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`public invite ${slug}: ${res.status}`);
      const json = (await res.json()) as { invite: PublicInvite };
      return json.invite.published ? { invite: json.invite } : null;
    },
    ["public-invite", slug],
    { revalidate: 300, tags: [publicInviteTag(slug)] },
  )().catch(() => null);
}

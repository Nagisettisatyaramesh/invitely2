"use server";
import { revalidatePath, revalidateTag } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { api, currentUser, getInvite, publicInviteTag } from "@/lib/backend/server";
import { defaultConfig, normalizeConfig } from "@/lib/invite-config";
import { sampleFromTemplate, starterFromTemplate, templateByKey } from "@/lib/templates";
import { applyTemplateDraft } from "@/lib/template-draft";
import { slugify } from "@/lib/format";
import { CHECKLIST_DEFAULTS, type EventType, type EventTeamMember, type InviteConfig } from "@/lib/types";

// Every change goes through the Go backend, which checks that the signed-in person may
// manage the invitation and validates each field.

const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,48}[a-z0-9])?$/;
const RESERVED = new Set(["www", "app", "api", "admin", "mail", "preview", "dashboard", "login", "templates", "privacy", "terms"]);

async function me() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return user;
}

const inv = (id: string, rest = "") => `/api/v1/invitely/invites/${encodeURIComponent(id)}${rest}`;
const items = (id: string, coll: string, itemId?: string) => inv(id, `/c/${coll}${itemId ? `/${encodeURIComponent(itemId)}` : ""}`);

// Clears the cached public page of each address, so guests see the change at once.
function refreshPublicInvite(...slugs: (string | undefined)[]) {
  for (const slug of slugs) if (slug) revalidateTag(publicInviteTag(slug));
}

function done(error: string | undefined, ...paths: string[]) {
  if (error) return { error };
  for (const p of paths) revalidatePath(p);
  return { ok: true as const };
}

export async function createInvite(input: { type: EventType; name1: string; name2: string; slug: string; tradition?: string; language?: string; timezone?: string; template?: string; draft?: unknown }) {
  await me();
  const slug = slugify(input.slug || [input.name1, input.name2].filter(Boolean).join("-"));
  if (!SLUG_RE.test(slug) || RESERVED.has(slug)) return { error: "Pick a web address with letters, numbers and hyphens, 3 to 50 characters." };
  // Starting from a template keeps its design (colours, crest, frame) and wording; the host's own names replace the sample ones.
  const tpl = input.template ? templateByKey(input.template) : undefined;
  if (input.template && !tpl) return { error: "This template is no longer available." };
  const initial = tpl
    ? starterFromTemplate({ ...tpl, timezone: input.timezone || tpl.timezone, language: input.language || tpl.language }, input.name1.trim(), input.name2.trim())
    : defaultConfig(input.type, input.name1.trim(), input.name2.trim(), { tradition: input.tradition, language: input.language, timezone: input.timezone });
  const config = tpl ? applyTemplateDraft(initial, input.draft) : initial;
  const eventType: EventType = tpl ? tpl.type : input.type;
  const r = await api<{ id: string }>("/api/v1/invitely/invites", { method: "POST", body: { slug, event_type: eventType, config } });
  if (r.error !== undefined) return { error: r.error };
  redirect(`/dashboard/${r.data.id}/edit`);
}

// "Make it yours" in the template studio: creates the invitation from the template and the
// studio edits, and puts it live straight away. The host confirmed the preview first.
export async function createFromStudio(input: { template: string; slug: string; draft?: Record<string, unknown> }): Promise<{ error: string } | { id: string; slug: string }> {
  await me();
  const tpl = templateByKey(input.template);
  if (!tpl) return { error: "This template is no longer available." };
  const draft = input.draft ?? {};
  const text = (v: unknown, fallback: string) => (typeof v === "string" && v.trim() ? v.trim() : fallback);
  const name1 = text(draft.name1, tpl.sample.name1 ?? "");
  const name2 = tpl.sample.name2 ? text(draft.name2, tpl.sample.name2) : "";
  const slug = slugify(input.slug || [name1, name2].filter(Boolean).join("-"));
  if (!SLUG_RE.test(slug) || RESERVED.has(slug)) return { error: "Pick a web address with letters, numbers and hyphens, 3 to 50 characters." };
  // Exactly what the studio preview showed: the template's sample with the studio edits on top.
  const config = applyTemplateDraft(sampleFromTemplate(tpl), draft);
  config.hosts = { ...config.hosts, name1, name2 };
  const created = await api<{ id: string }>("/api/v1/invitely/invites", { method: "POST", body: { slug, event_type: tpl.type, config } });
  if (created.error !== undefined) {
    return { error: created.status === 409 || /taken|exists|unique/i.test(created.error) ? `${slug} is already taken. Try another web address.` : created.error };
  }
  const live = await api(inv(created.data.id), { method: "PATCH", body: { published: true } });
  if (live.error !== undefined) return { error: `Your invitation was saved as a draft but could not go live: ${live.error}` };
  refreshPublicInvite(slug);
  revalidatePath("/dashboard");
  return { id: created.data.id, slug };
}

export async function saveConfig(id: string, config: InviteConfig) {
  await me();
  const clean = normalizeConfig(config, config.event.type);
  const r = await api<{ slug: string }>(inv(id), { method: "PATCH", body: { config: clean } });
  refreshPublicInvite(r.data?.slug);
  return done(r.error, `/dashboard/${id}`, `/dashboard/${id}/edit`);
}

export async function setPublished(id: string, published: boolean) {
  await me();
  const r = await api<{ slug: string }>(inv(id), { method: "PATCH", body: { published } });
  refreshPublicInvite(r.data?.slug);
  return done(r.error, `/dashboard/${id}`, `/dashboard/${id}/edit`, "/dashboard");
}

export async function updateSlug(id: string, raw: string) {
  await me();
  const slug = slugify(raw);
  if (!SLUG_RE.test(slug) || RESERVED.has(slug)) return { error: "Letters, numbers and hyphens only, 3 to 50 characters." };
  const before = await getInvite(id);
  const r = await api(inv(id), { method: "PATCH", body: { slug } });
  if (r.error !== undefined) return { error: r.error };
  refreshPublicInvite(before?.slug, slug);
  revalidatePath(`/dashboard/${id}`);
  revalidatePath(`/dashboard/${id}/edit`);
  return { ok: true, slug };
}

export async function deleteInvite(id: string) {
  await me();
  const before = await getInvite(id);
  await api(inv(id), { method: "DELETE" });
  refreshPublicInvite(before?.slug);
  revalidatePath("/dashboard");
  redirect("/dashboard");
}

export async function addGuests(inviteId: string, rows: { name: string; phone: string; events?: string[] }[]) {
  await me();
  const clean = rows
    .map((r) => ({ name: r.name.trim().slice(0, 120), phone: r.phone.replace(/[^\d]/g, "").slice(0, 15), events: (r.events ?? []).slice(0, 30).map(String) }))
    .filter((r) => r.name.length > 0);
  if (!clean.length) return { error: "Nothing to add." };
  const r = await api(inv(inviteId, "/guests"), { method: "POST", body: { rows: clean } });
  if (r.error !== undefined) return { error: r.error };
  revalidatePath(`/dashboard/${inviteId}/guests`);
  return { ok: true, count: clean.length };
}

// Which ceremonies a guest is invited to. An empty list means all of them.
export async function setGuestEvents(inviteId: string, guestId: string, events: string[]) {
  await me();
  const r = await api(inv(inviteId, `/guests/${encodeURIComponent(guestId)}`), { method: "PATCH", body: { events: events.slice(0, 30).map(String) } });
  return done(r.error, `/dashboard/${inviteId}/guests`);
}

export async function deleteGuest(inviteId: string, guestId: string) {
  await me();
  await api(inv(inviteId, `/guests/${encodeURIComponent(guestId)}`), { method: "DELETE" });
  revalidatePath(`/dashboard/${inviteId}/guests`);
  return { ok: true };
}

export async function markSent(inviteId: string, guestId: string) {
  await me();
  await api(inv(inviteId, `/guests/${encodeURIComponent(guestId)}`), { method: "PATCH", body: { sent: true } });
  revalidatePath(`/dashboard/${inviteId}/guests`);
  return { ok: true };
}

export async function deleteRsvp(inviteId: string, rsvpId: string): Promise<void> {
  await me();
  await api(inv(inviteId, `/rsvps/${encodeURIComponent(rsvpId)}`), { method: "DELETE" });
  revalidatePath(`/dashboard/${inviteId}/rsvps`);
}

export async function updateGuestDetails(inviteId: string, guestId: string, fields: { group_name?: string; meal?: string; hotel?: string; transport?: string }) {
  await me();
  const clean = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, (v ?? "").trim().slice(0, 200)]));
  const r = await api(inv(inviteId, `/guests/${encodeURIComponent(guestId)}`), { method: "PATCH", body: clean });
  return done(r.error, `/dashboard/${inviteId}/guests`);
}

export async function seedChecklist(inviteId: string) {
  await me();
  const existing = await api<unknown[]>(items(inviteId, "tasks"));
  if (existing.error !== undefined) return { error: existing.error };
  if (existing.data.length > 0) return { ok: true, count: 0 };
  const rows = CHECKLIST_DEFAULTS.flatMap((p) => p.items.map((title) => ({ title, category: p.phase })));
  const r = await api(items(inviteId, "tasks"), { method: "POST", body: { rows } });
  if (r.error !== undefined) return { error: r.error };
  revalidatePath(`/dashboard/${inviteId}/checklist`);
  return { ok: true, count: rows.length };
}

export async function addTask(inviteId: string, input: { title: string; category?: string; due_date?: string | null; assignee?: string; priority?: string }) {
  await me();
  const title = input.title.trim().slice(0, 160);
  if (!title) return { error: "Give the task a name." };
  const r = await api(items(inviteId, "tasks"), {
    method: "POST",
    body: { title, category: input.category?.trim().slice(0, 60) || "General", due_date: input.due_date || null, assignee: input.assignee?.trim().slice(0, 80) || null, priority: input.priority || "medium" },
  });
  return done(r.error, `/dashboard/${inviteId}/checklist`, "/dashboard");
}

export async function setTaskDone(inviteId: string, taskId: string, isDone: boolean) {
  await me();
  const r = await api(items(inviteId, "tasks", taskId), { method: "PATCH", body: { done: isDone } });
  return done(r.error, `/dashboard/${inviteId}/checklist`, "/dashboard");
}

export async function updateTask(inviteId: string, taskId: string, fields: Partial<{ title: string; category: string; due_date: string | null; assignee: string; priority: string }>) {
  await me();
  const r = await api(items(inviteId, "tasks", taskId), { method: "PATCH", body: fields });
  return done(r.error, `/dashboard/${inviteId}/checklist`);
}

export async function deleteTask(inviteId: string, taskId: string) {
  await me();
  await api(items(inviteId, "tasks", taskId), { method: "DELETE" });
  revalidatePath(`/dashboard/${inviteId}/checklist`);
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function addExpense(inviteId: string, input: { category: string; vendor: string; quoted: number; paid: number; due_date?: string | null; note?: string }) {
  await me();
  const r = await api(items(inviteId, "expenses"), {
    method: "POST",
    body: {
      category: input.category.trim().slice(0, 60) || "Miscellaneous",
      vendor: input.vendor.trim().slice(0, 120),
      quoted: Math.max(0, Number(input.quoted) || 0),
      paid: Math.max(0, Number(input.paid) || 0),
      due_date: input.due_date || null,
      note: input.note?.trim().slice(0, 400) || null,
    },
  });
  return done(r.error, `/dashboard/${inviteId}/budget`, "/dashboard");
}

export async function updateExpense(inviteId: string, expenseId: string, fields: Partial<{ category: string; vendor: string; quoted: number; paid: number; due_date: string | null; note: string }>) {
  await me();
  const r = await api(items(inviteId, "expenses", expenseId), { method: "PATCH", body: fields });
  return done(r.error, `/dashboard/${inviteId}/budget`, "/dashboard");
}

export async function deleteExpense(inviteId: string, expenseId: string) {
  await me();
  await api(items(inviteId, "expenses", expenseId), { method: "DELETE" });
  revalidatePath(`/dashboard/${inviteId}/budget`);
  revalidatePath("/dashboard");
  return { ok: true };
}

// ---------- budget ----------
export async function setBudget(inviteId: string, fields: { total_budget?: number | null; category_budgets?: Record<string, number> }) {
  await me();
  const body: Record<string, unknown> = {};
  if (fields.total_budget !== undefined) body.total_budget = fields.total_budget === null ? null : Math.max(0, Number(fields.total_budget) || 0);
  if (fields.category_budgets !== undefined) body.category_budgets = fields.category_budgets;
  const r = await api(inv(inviteId), { method: "PATCH", body });
  return done(r.error, `/dashboard/${inviteId}/budget`, "/dashboard");
}

// ---------- vendors ----------
export async function addVendor(inviteId: string, input: { category: string; name: string; contact_name?: string; contact_phone?: string; contact_email?: string; quoted?: number; paid?: number; status?: string; due_date?: string | null; note?: string }) {
  await me();
  const name = input.name.trim().slice(0, 160);
  if (!name) return { error: "Give the vendor a name." };
  const r = await api(items(inviteId, "vendors"), {
    method: "POST",
    body: {
      category: input.category.trim().slice(0, 60) || "Other",
      name,
      contact_name: input.contact_name?.trim() || null,
      contact_phone: input.contact_phone?.replace(/[^\d+]/g, "").slice(0, 20) || null,
      contact_email: input.contact_email?.trim() || null,
      quoted: Math.max(0, Number(input.quoted) || 0),
      paid: Math.max(0, Number(input.paid) || 0),
      status: input.status || "Shortlisted",
      due_date: input.due_date || null,
      note: input.note?.trim() || null,
    },
  });
  return done(r.error, `/dashboard/${inviteId}/vendors`, "/dashboard");
}

export async function updateVendor(
  inviteId: string,
  vendorId: string,
  fields: Partial<{ category: string; name: string; contact_name: string; contact_phone: string; contact_email: string; quoted: number; paid: number; status: string; arrived: boolean; due_date: string | null; note: string }>,
) {
  await me();
  const body = { ...fields, ...(fields.contact_phone !== undefined ? { contact_phone: fields.contact_phone.replace(/[^\d+]/g, "").slice(0, 20) } : {}) };
  const r = await api(items(inviteId, "vendors", vendorId), { method: "PATCH", body });
  return done(r.error, `/dashboard/${inviteId}/vendors`, `/dashboard/${inviteId}/day`, "/dashboard");
}

export async function deleteVendor(inviteId: string, vendorId: string) {
  await me();
  await api(items(inviteId, "vendors", vendorId), { method: "DELETE" });
  revalidatePath(`/dashboard/${inviteId}/vendors`);
  return { ok: true };
}

// ---------- timeline ----------
export async function addTimelineItem(inviteId: string, input: { title: string; starts_at?: string | null; note?: string; location?: string; assignee?: string; vendor?: string }) {
  await me();
  const title = input.title.trim().slice(0, 160);
  if (!title) return { error: "Give the moment a name." };
  const r = await api(items(inviteId, "timeline_items"), {
    method: "POST",
    body: { title, starts_at: input.starts_at || null, note: input.note?.trim() || null, location: input.location?.trim() || null, assignee: input.assignee?.trim() || null, vendor: input.vendor?.trim() || null },
  });
  return done(r.error, `/dashboard/${inviteId}/timeline`, `/dashboard/${inviteId}/day`);
}

export async function updateTimelineItem(
  inviteId: string,
  itemId: string,
  fields: Partial<{ title: string; starts_at: string | null; note: string; location: string; assignee: string; vendor: string; show_on_website: boolean }>,
) {
  await me();
  const r = await api(items(inviteId, "timeline_items", itemId), { method: "PATCH", body: fields });
  return done(r.error, `/dashboard/${inviteId}/timeline`, `/dashboard/${inviteId}/day`);
}

export async function reorderTimelineItems(inviteId: string, orderedIds: string[]) {
  await me();
  await api(inv(inviteId, "/timeline/reorder"), { method: "POST", body: { ids: orderedIds } });
  revalidatePath(`/dashboard/${inviteId}/timeline`);
  return { ok: true };
}

export async function deleteTimelineItem(inviteId: string, itemId: string) {
  await me();
  await api(items(inviteId, "timeline_items", itemId), { method: "DELETE" });
  revalidatePath(`/dashboard/${inviteId}/timeline`);
  revalidatePath(`/dashboard/${inviteId}/day`);
  return { ok: true };
}

// ---------- accommodation ----------
export async function addAccommodation(inviteId: string, input: { hotel_name: string; rooms_booked?: number; guests_count?: number; check_in?: string | null; check_out?: string | null; payment_status?: string; note?: string }) {
  await me();
  const hotel_name = input.hotel_name.trim().slice(0, 160);
  if (!hotel_name) return { error: "Give the hotel a name." };
  const r = await api(items(inviteId, "accommodations"), {
    method: "POST",
    body: {
      hotel_name,
      rooms_booked: Math.max(0, Number(input.rooms_booked) || 0),
      guests_count: Math.max(0, Number(input.guests_count) || 0),
      check_in: input.check_in || null,
      check_out: input.check_out || null,
      payment_status: input.payment_status || "Pending",
      note: input.note?.trim() || null,
    },
  });
  return done(r.error, `/dashboard/${inviteId}/accommodation`);
}

export async function deleteAccommodation(inviteId: string, id: string) {
  await me();
  await api(items(inviteId, "accommodations", id), { method: "DELETE" });
  revalidatePath(`/dashboard/${inviteId}/accommodation`);
  return { ok: true };
}

// ---------- transport ----------
export async function addTransportItem(inviteId: string, input: { title: string; mode?: string; details?: string; guests_count?: number; time_note?: string }) {
  await me();
  const title = input.title.trim().slice(0, 160);
  if (!title) return { error: "Give this trip a name." };
  const r = await api(items(inviteId, "transport_items"), {
    method: "POST",
    body: { title, mode: input.mode?.trim() || "Vehicle", details: input.details?.trim() || null, guests_count: Math.max(0, Number(input.guests_count) || 0), time_note: input.time_note?.trim() || null },
  });
  return done(r.error, `/dashboard/${inviteId}/transport`);
}

export async function deleteTransportItem(inviteId: string, id: string) {
  await me();
  await api(items(inviteId, "transport_items", id), { method: "DELETE" });
  revalidatePath(`/dashboard/${inviteId}/transport`);
  return { ok: true };
}

// ---------- documents ----------
export async function addDocument(inviteId: string, input: { title: string; category: string; file_url: string; file_name: string }) {
  await me();
  const title = input.title.trim().slice(0, 160);
  if (!title || !input.file_url) return { error: "Missing file." };
  const r = await api(items(inviteId, "event_documents"), { method: "POST", body: { title, category: input.category || "Other", file_url: input.file_url, file_name: input.file_name.slice(0, 200) } });
  return done(r.error, `/dashboard/${inviteId}/documents`);
}

// Deleting the row also removes the stored file.
export async function deleteDocument(inviteId: string, id: string) {
  await me();
  await api(items(inviteId, "event_documents", id), { method: "DELETE" });
  revalidatePath(`/dashboard/${inviteId}/documents`);
  return { ok: true };
}

// ---------- event team ----------
export async function inviteTeamMember(inviteId: string, email: string, role: EventTeamMember["role"]) {
  await me();
  const clean = email.trim().toLowerCase().slice(0, 200);
  if (!/^\S+@\S+\.\S+$/.test(clean)) return { error: "Enter a valid email." };
  const r = await api(inv(inviteId, "/team"), { method: "POST", body: { email: clean, role } });
  return done(r.error, `/dashboard/${inviteId}/team`);
}

export async function removeTeamMember(inviteId: string, id: string) {
  await me();
  await api(inv(inviteId, `/team/${encodeURIComponent(id)}`), { method: "DELETE" });
  revalidatePath(`/dashboard/${inviteId}/team`);
  return { ok: true };
}

// ---------- event day ----------
export async function setCheckedIn(inviteId: string, rsvpId: string, checked: boolean) {
  await me();
  const r = await api(inv(inviteId, `/rsvps/${encodeURIComponent(rsvpId)}`), { method: "PATCH", body: { checked_in: checked } });
  return done(r.error, `/dashboard/${inviteId}/day`);
}

// ---------- wish book ----------
export async function deleteWish(inviteId: string, wishId: string): Promise<void> {
  await me();
  await api(inv(inviteId, `/wishes/${encodeURIComponent(wishId)}`), { method: "DELETE" });
  revalidatePath(`/dashboard/${inviteId}/rsvps`);
}

// ---------- plan notes ----------
export async function saveNote(inviteId: string, body: string) {
  await me();
  const r = await api(inv(inviteId, "/notes"), { method: "PUT", body: { body: body.slice(0, 20000) } });
  return done(r.error, `/dashboard/${inviteId}/notes`);
}

export async function signOut() {
  await api("/api/v1/auth/logout", { method: "POST" });
  (await cookies()).delete("session");
  redirect("/login");
}

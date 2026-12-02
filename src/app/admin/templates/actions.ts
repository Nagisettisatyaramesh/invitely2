"use server";
import { revalidatePath, revalidateTag } from "next/cache";
import { api, currentUser } from "@/lib/backend/server";
import { parseTemplate, TEMPLATE_KEY_RE } from "@/lib/template-schema";
import { TEMPLATES } from "@/lib/templates";

// The backend allows these only for emails listed in ADMIN_EMAILS; the checks here just
// give clear messages.

async function admin() {
  const user = await currentUser();
  return user?.isAdmin ? user : null;
}

export async function saveTemplate(key: string, data: unknown, published: boolean) {
  if (!(await admin())) return { error: "Only template admins can do this." };
  if (!TEMPLATE_KEY_RE.test(key)) return { error: "Use 3 to 60 lowercase letters, numbers and hyphens for the key." };
  if (TEMPLATES.some((t) => t.key === key)) return { error: "A built-in template already uses that key. Pick another." };
  const parsed = parseTemplate(key, data);
  if (!parsed) return { error: "Give the template a name." };
  const { key: _key, ...clean } = parsed;
  const r = await api(`/api/v1/invitely/admin/templates/${key}`, { method: "PUT", body: { data: clean, published } });
  if (r.error !== undefined) return { error: r.error };
  revalidateTag("templates");
  revalidatePath("/templates");
  revalidatePath(`/templates/${key}`);
  return { ok: true };
}

export async function deleteTemplate(key: string) {
  if (!(await admin())) return { error: "Only template admins can do this." };
  const r = await api(`/api/v1/invitely/admin/templates/${encodeURIComponent(key)}`, { method: "DELETE" });
  if (r.error !== undefined) return { error: r.error };
  revalidateTag("templates");
  revalidatePath("/templates");
  return { ok: true };
}

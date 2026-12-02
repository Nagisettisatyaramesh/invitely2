"use client";
import { backendFetch, backendJSON } from "@/lib/backend/client";

// Scales a photo down to at most 2000px on the long side and re-encodes it as JPEG, so an invitation
// loads fast on a phone. Falls back to the original if the browser cannot decode it.
async function shrink(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 400_000) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale);
    const h = Math.round(bmp.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d")?.drawImage(bmp, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.82));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[a-z0-9]+$/i, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

async function send(kind: "photos" | "music" | "documents", inviteId: string, file: File): Promise<{ url: string; name: string }> {
  const form = new FormData();
  form.append("file", file);
  const res = await backendFetch(`/api/v1/invitely/invites/${encodeURIComponent(inviteId)}/uploads?kind=${kind}`, { method: "POST", body: form });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error((json && json.error) || "Could not upload that file.");
  return json;
}

// Uploads a photo or a song for this invitation. Returns its public URL.
export async function uploadFile(bucket: "photos" | "music", inviteId: string, original: File): Promise<string> {
  const file = bucket === "photos" ? await shrink(original) : original;
  return (await send(bucket, inviteId, file)).url;
}

// Documents are private: only people who manage the invitation can open them.
export async function uploadDocument(inviteId: string, file: File): Promise<{ path: string; name: string }> {
  const { url, name } = await send("documents", inviteId, file);
  return { path: url, name };
}

// Documents are served to signed-in managers directly from their URL.
export async function signedDocumentUrl(path: string): Promise<string> {
  return path;
}

export type LibraryTrack = { name: string; url: string };

// Royalty-free tracks placed in the backend's uploads/invitely/library folder.
export async function listLibrary(): Promise<LibraryTrack[]> {
  const { data } = await backendJSON<LibraryTrack[]>("/api/v1/invitely/music-library");
  return (data ?? []).map((t) => ({ ...t, name: t.name.replace(/[-_]+/g, " ") }));
}

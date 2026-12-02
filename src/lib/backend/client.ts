// Browser-side calls to the Go backend through the same-origin /api/v1 path. Changes
// carry the CSRF token the backend set in the csrf_token cookie.

function csrfToken(): string {
  return document.cookie.split("; ").find((c) => c.startsWith("csrf_token="))?.slice("csrf_token=".length) ?? "";
}

// Makes sure a CSRF cookie exists before the first change: the backend sets it on any GET.
async function ensureCsrf() {
  if (!csrfToken()) await fetch("/api/v1/config", { credentials: "same-origin" }).catch(() => undefined);
}

export async function backendFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const method = (init.method ?? "GET").toUpperCase();
  const headers = new Headers(init.headers);
  const change = method !== "GET" && method !== "HEAD";
  if (change) {
    await ensureCsrf();
    headers.set("X-CSRF-Token", decodeURIComponent(csrfToken()));
  }
  if (typeof init.body === "string" && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const res = await fetch(path, { ...init, method, headers, credentials: "same-origin" });
  // Right after signing in, the CSRF cookie still belongs to the signed-out visit. The
  // backend replaces it with the refusal, so one retry with the new token succeeds.
  if (change && res.status === 403 && (await res.clone().json().catch(() => null))?.error === "csrf_validation_failed") {
    headers.set("X-CSRF-Token", decodeURIComponent(csrfToken()));
    return fetch(path, { ...init, method, headers, credentials: "same-origin" });
  }
  return res;
}

// JSON in, JSON out, with the backend's error message on failure.
export async function backendJSON<T = unknown>(path: string, method = "GET", body?: unknown): Promise<{ data?: T; error?: string }> {
  const res = await backendFetch(path, { method, body: body === undefined ? undefined : JSON.stringify(body) }).catch(() => null);
  if (!res) return { error: "The server is not reachable. Please try again." };
  const json = await res.json().catch(() => null);
  if (!res.ok) return { error: (json && (json.error || json.message)) || "Something went wrong." };
  return { data: json as T };
}

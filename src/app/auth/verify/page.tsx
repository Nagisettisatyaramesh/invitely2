"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { backendFetch } from "@/lib/backend/client";
import { safeNext } from "@/lib/next-path";

// The page a sign-in link opens. It hands the link's token to the backend, which sets the
// session cookie, then continues to where the person was going.
function Verify() {
  const params = useSearchParams();
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const token = params.get("token") ?? "";
    (async () => {
      const res = token ? await backendFetch("/api/v1/auth/verify", { method: "POST", body: JSON.stringify({ token }) }).catch(() => null) : null;
      if (!res?.ok) {
        setFailed(true);
        router.replace("/login?error=link");
        return;
      }
      const next = safeNext(sessionStorage.getItem("invitely:next"));
      sessionStorage.removeItem("invitely:next");
      router.replace(next);
      router.refresh();
    })();
  }, [params, router]);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-3 px-5 py-16">
      <h1 className="text-2xl font-medium">{failed ? "That link did not work" : "Signing you in"}</h1>
      <p className="text-sm" style={{ color: "var(--ink-2)" }}>
        {failed ? "Taking you back to sign in." : "One moment."}
      </p>
    </main>
  );
}

export default function VerifyPage() {
  return (
    <Suspense>
      <Verify />
    </Suspense>
  );
}

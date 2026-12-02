"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { backendFetch } from "@/lib/backend/client";
import { safeNext } from "@/lib/next-path";

// Passwordless sign-in with a one-time code: enter your email, then the 6-digit code we
// email you. In development the code is printed in the backend's log instead.

async function errorOf(res: Response, fallback: string) {
  const json = await res.json().catch(() => null);
  return (json?.error || json?.message || fallback) as string;
}

function LoginForm() {
  const params = useSearchParams();
  const router = useRouter();
  const next = safeNext(params.get("next"));
  const fromTemplate = next.startsWith("/templates/");
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(params.get("error") === "link" ? "That sign-in link has expired or was already used. Ask for a code below." : "");
  const [wait, setWait] = useState(0); // seconds until another code can be requested
  const codeInput = useRef<HTMLInputElement>(null);
  const app = process.env.NEXT_PUBLIC_APP_NAME || "Invitely";

  useEffect(() => {
    if (wait <= 0) return;
    const t = window.setTimeout(() => setWait((w) => w - 1), 1000);
    return () => window.clearTimeout(t);
  }, [wait]);

  useEffect(() => {
    if (step === "code") codeInput.current?.focus();
  }, [step]);

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    if (busy || wait > 0) return;
    setBusy(true);
    setError("");
    const res = await backendFetch("/api/v1/auth/otp/request", { method: "POST", body: JSON.stringify({ email: email.trim() }) }).catch(() => null);
    setBusy(false);
    if (!res) return setError("The server is not reachable. Please try again.");
    if (res.status === 429) return setError("Too many attempts. Please wait a minute and try again.");
    if (!res.ok) return setError(await errorOf(res, "Could not send the code. Check the address and try again."));
    setCode("");
    setStep("code");
    setWait(60);
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (busy || code.length !== 6) return;
    setBusy(true);
    setError("");
    const res = await backendFetch("/api/v1/auth/otp/verify", { method: "POST", body: JSON.stringify({ email: email.trim(), code }) }).catch(() => null);
    if (!res) {
      setBusy(false);
      return setError("The server is not reachable. Please try again.");
    }
    if (!res.ok) {
      setBusy(false);
      setCode("");
      return setError(await errorOf(res, "That code did not work. Try again."));
    }
    router.replace(next);
    router.refresh();
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-8 px-5 py-16">
      <div>
        <p className="text-xs uppercase tracking-[0.3em]" style={{ color: "var(--ink-2)" }}>
          {app}
        </p>
        <h1 className="mt-2 text-3xl font-medium">{step === "code" ? "Enter your code" : "Sign in"}</h1>
        <p className="mt-2 text-sm" style={{ color: "var(--ink-2)" }}>
          {step === "code" ? (
            <>
              We sent a 6-digit code to <strong>{email.trim()}</strong>. It expires in 10 minutes.
            </>
          ) : fromTemplate ? (
            "Sign in to customize this template. Enter your email and we will send you a 6-digit code. A new account is made the first time."
          ) : (
            "Enter your email and we will send you a 6-digit code. No password needed, and a new account is made the first time."
          )}
        </p>
      </div>

      {step === "email" ? (
        <form onSubmit={sendCode} className="grid gap-4">
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" autoFocus />
          </div>
          <button type="submit" className="btn-primary justify-center" disabled={busy || wait > 0}>
            {busy ? "Sending" : "Send me a code"}
          </button>
        </form>
      ) : (
        <form onSubmit={verify} className="grid gap-4">
          <div className="field">
            <label htmlFor="code">6-digit code</label>
            <input
              ref={codeInput}
              id="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="123456"
              style={{ letterSpacing: "0.4em", fontSize: "1.25rem", textAlign: "center" }}
            />
          </div>
          <button type="submit" className="btn-primary justify-center" disabled={busy || code.length !== 6}>
            {busy ? "Checking" : "Sign in"}
          </button>
          <div className="flex justify-between text-sm" style={{ color: "var(--ink-2)" }}>
            <button type="button" className="underline underline-offset-4" onClick={() => { setStep("email"); setError(""); }}>
              Use another email
            </button>
            <button type="button" className="underline underline-offset-4 disabled:no-underline disabled:opacity-60" disabled={busy || wait > 0} onClick={() => sendCode()}>
              {wait > 0 ? `Send again in ${wait}s` : "Send a new code"}
            </button>
          </div>
        </form>
      )}
      {error && (
        <p className="text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

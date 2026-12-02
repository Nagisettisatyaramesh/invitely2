"use client";
import Link from "next/link";
import { useState } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";

export type InviteLink = { id: string; title: string; type: string; url: string; live: boolean; date: string };

// Every invitation the host can manage, with its guest link to open or copy. The one just
// created from a template is announced at the top.
export function InviteLinks({ links, createdId }: { links: InviteLink[]; createdId?: string }) {
  const [copied, setCopied] = useState("");
  const created = links.find((l) => l.id === createdId);

  async function copy(link: InviteLink) {
    try {
      await navigator.clipboard.writeText(link.url);
      setCopied(link.id);
      window.setTimeout(() => setCopied((c) => (c === link.id ? "" : c)), 2000);
    } catch {
      window.prompt("Copy this link", link.url);
    }
  }

  if (!links.length) return null;
  return (
    <section aria-labelledby="links-title" className="mb-10 grid gap-4">
      {created && (
        <div className="card flex flex-wrap items-center justify-between gap-3 p-5" role="status" style={{ background: "#e3f3e6", borderColor: "#b9dcc1" }}>
          <div>
            <p className="font-medium" style={{ color: "#1f6b34" }}>Your invitation is live</p>
            <p className="mt-1 break-all text-sm">{created.url.replace(/^https?:\/\//, "")}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={created.url} target="_blank" rel="noopener" className="btn-primary">Open invitation</a>
            <button type="button" className="btn-secondary" onClick={() => copy(created)}>{copied === created.id ? "Copied" : "Copy link"}</button>
          </div>
        </div>
      )}
      <h2 id="links-title" className="text-lg font-medium">Your invitation links</h2>
      <ul className="card divide-y" style={{ borderColor: "var(--line)" }}>
        {links.map((link) => (
          <li key={link.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4" style={{ borderColor: "var(--line)" }}>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 font-medium">
                <span className="truncate">{link.title}</span>
                <span className="rounded-full px-2 py-0.5 text-xs font-medium"
                  style={{ background: link.live ? "#e3f3e6" : "var(--paper-2)", color: link.live ? "#1f6b34" : "var(--ink-2)" }}>
                  {link.live ? "Live" : "Draft"}
                </span>
              </p>
              <p className="truncate text-sm" style={{ color: "var(--ink-2)" }}>
                {link.type}{link.date ? ` · ${link.date}` : ""} · {link.url.replace(/^https?:\/\//, "")}
              </p>
            </div>
            <div className="flex gap-2">
              <a href={link.url} target="_blank" rel="noopener" className="btn-secondary" aria-label={`Open ${link.title}`}><ExternalLink size={15} /> Open</a>
              <button type="button" className="btn-secondary" onClick={() => copy(link)} aria-label={`Copy link to ${link.title}`}>
                {copied === link.id ? <Check size={15} /> : <Copy size={15} />} {copied === link.id ? "Copied" : "Copy"}
              </button>
              <Link href={`/dashboard/${link.id}`} className="btn-secondary">Manage</Link>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

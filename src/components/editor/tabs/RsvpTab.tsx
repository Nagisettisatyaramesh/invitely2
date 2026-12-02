"use client";
import type { InviteConfig } from "@/lib/types";
import { Field } from "../shared";
import type { EditorCtx } from "../shared";

export default function RsvpTab({ config, patch }: EditorCtx) {
  const on = config.rsvp.enabled;
  return (
    <>
      <label className="flex items-start gap-3 rounded-lg border p-4 text-sm" style={{ borderColor: "var(--line)" }}>
        <input type="checkbox" className="mt-0.5" checked={on} onChange={(e) => patch((c) => ({ ...c, rsvp: { ...c.rsvp, enabled: e.target.checked } }))} />
        <span>
          <strong className="block">Ask guests to confirm</strong>
          <span className="dim">Turn on if you need numbers, for example for catering. When it is off, guests see a place to send blessings instead.</span>
        </span>
      </label>
      {on && <>
      <Field label="How guests reply">
        <select value={config.rsvp.mode} onChange={(e) => patch((c) => ({ ...c, rsvp: { ...c.rsvp, mode: e.target.value as InviteConfig["rsvp"]["mode"] } }))}>
          <option value="both">Form on the page, with a WhatsApp option</option>
          <option value="form">Form on the page only (replies land in your dashboard)</option>
          <option value="whatsapp">WhatsApp message only</option>
        </select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="WhatsApp number" hint="With country code, digits only">
          <input value={config.rsvp.whatsapp} onChange={(e) => patch((c) => ({ ...c, rsvp: { ...c.rsvp, whatsapp: e.target.value.replace(/[^\d]/g, "") } }))} placeholder="919876543210" />
        </Field>
        <Field label="Email for replies">
          <input value={config.rsvp.email} onChange={(e) => patch((c) => ({ ...c, rsvp: { ...c.rsvp, email: e.target.value } }))} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Reply by" hint="Free text, shown to guests">
          <input value={config.rsvp.deadline} onChange={(e) => patch((c) => ({ ...c, rsvp: { ...c.rsvp, deadline: e.target.value } }))} placeholder="20 November 2026" />
        </Field>
        <Field label="Max people per reply">
          <input type="number" min={1} max={20} value={config.rsvp.maxParty} onChange={(e) => patch((c) => ({ ...c, rsvp: { ...c.rsvp, maxParty: Math.max(1, Math.min(20, Number(e.target.value) || 1)) } }))} />
        </Field>
      </div>
      {config.rsvp.maxParty > 1 && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={config.rsvp.askChildren} onChange={(e) => patch((c) => ({ ...c, rsvp: { ...c.rsvp, askChildren: e.target.checked } }))} />
          Ask for adults, children and infants separately (useful for the caterer)
        </label>
      )}
      {config.event.type === "corporate" && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={config.rsvp.tickets} onChange={(e) => patch((c) => ({ ...c, rsvp: { ...c.rsvp, tickets: e.target.checked } }))} />
          Give each "yes" a QR ticket (scan at the door from the Check-in page)
        </label>
      )}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={config.rsvp.askCompany} onChange={(e) => patch((c) => ({ ...c, rsvp: { ...c.rsvp, askCompany: e.target.checked } }))} />
        Ask for company and email
      </label>
      </>}
    </>
  );
}

"use client";
import { Field } from "../shared";
import type { EditorCtx } from "../shared";

export default function VenueTab({ config, patch }: EditorCtx) {
  return (
    <>
      <Field label="Venue name">
        <input value={config.venue.name} onChange={(e) => patch((c) => ({ ...c, venue: { ...c.venue, name: e.target.value } }))} />
      </Field>
      <Field label="Address line 1">
        <input value={config.venue.line1} onChange={(e) => patch((c) => ({ ...c, venue: { ...c.venue, line1: e.target.value } }))} />
      </Field>
      <Field label="Address line 2">
        <input value={config.venue.line2} onChange={(e) => patch((c) => ({ ...c, venue: { ...c.venue, line2: e.target.value } }))} />
      </Field>
      <Field label="Google Maps link" hint="Share → Copy link in Google Maps">
        <input value={config.venue.mapsUrl} onChange={(e) => patch((c) => ({ ...c, venue: { ...c.venue, mapsUrl: e.target.value } }))} placeholder="https://maps.app.goo.gl/..." />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={config.venue.embedMap} onChange={(e) => patch((c) => ({ ...c, venue: { ...c.venue, embedMap: e.target.checked } }))} />
        Show a map on the page (built from the venue name and address)
      </label>
      <Field label="Getting there">
        <textarea rows={3} value={config.venue.directions} onChange={(e) => patch((c) => ({ ...c, venue: { ...c.venue, directions: e.target.value } }))} />
      </Field>
      <Field label="Staying over">
        <textarea rows={3} value={config.venue.stay} onChange={(e) => patch((c) => ({ ...c, venue: { ...c.venue, stay: e.target.value } }))} />
      </Field>
    </>
  );
}

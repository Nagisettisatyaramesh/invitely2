// Turns stored JSON from the template admin into a Template the app can render safely.
// Unknown values fall back to defaults, so a half-finished template never breaks a page.
import type { Template } from "./templates";
import { PRESETS } from "./themes";
import { LANGUAGES } from "./languages";
import { MANDAPAM_ARTWORK, uploadedArtwork } from "./mandapam-artwork";
import { EVENT_TYPES, OPENINGS, type EventType } from "./types";

export const TEMPLATE_GROUPS = ["wedding", "engagement", "housewarming", "birthday", "corporate", "celebration"] as const;
export { OPENINGS };
export const ORNAMENTS = ["none", "floral", "mandala", "leaves", "rings", "paisley", "garland", "lanterns", "arch", "garden", "wildflower"] as const;
export const WATERCOLORS = ["none", "aqua", "rose", "lilac", "sage", "gold"] as const;
export const BACKGROUNDS = ["flat", "mist", "blush", "dusk", "sage"] as const;
export const DATE_STYLES = ["stacked", "split", "numeric", "formal"] as const;

const text = (v: unknown, max: number, fallback = "") => (typeof v === "string" ? v.trim().slice(0, max) : fallback);
function oneOf<T extends string>(v: unknown, list: readonly T[], fallback: T): T {
  return typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : fallback;
}
const titles = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").map((x) => x.trim().slice(0, 60)).filter(Boolean).slice(0, 8) : undefined);

export const TEMPLATE_KEY_RE = /^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])?$/;

// Today plus about four months, as yyyy-mm-dd: a sensible sample date for a new design.
export function sampleDateFromNow(): string {
  const d = new Date();
  d.setMonth(d.getMonth() + 4);
  return d.toISOString().slice(0, 10);
}

export function parseTemplate(key: string, raw: unknown): Template | null {
  if (!TEMPLATE_KEY_RE.test(key) || !raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const s = (r.sample && typeof r.sample === "object" ? r.sample : {}) as Record<string, unknown>;
  const type = oneOf<EventType>(r.type, Object.keys(EVENT_TYPES) as EventType[], "wedding");
  const name = text(r.name, 60);
  if (!name) return null;
  const date = text(s.date, 10);
  return {
    key,
    name,
    blurb: text(r.blurb, 240),
    caption: text(r.caption, 80) || EVENT_TYPES[type].label,
    group: oneOf(r.group, TEMPLATE_GROUPS, type === "wedding" ? "wedding" : type),
    type,
    tradition: text(r.tradition, 40),
    language: oneOf(r.language, LANGUAGES.map((l) => l.code), "en"),
    timezone: text(r.timezone, 60) || "Asia/Kolkata",
    preset: oneOf(r.preset, Object.keys(PRESETS), "midnight"),
    crest: text(r.crest, 20),
    headline: text(r.headline, 120) || undefined,
    eyebrow: text(r.eyebrow, 60) || undefined,
    scheduleTitles: titles(r.scheduleTitles),
    frame: r.frame === true,
    opening: oneOf(r.opening, OPENINGS, "envelope"),
    openingArt: oneOf(r.openingArt, Object.keys(MANDAPAM_ARTWORK) as (keyof typeof MANDAPAM_ARTWORK)[], "temple"),
    artworkUrl: uploadedArtwork(r.artworkUrl),
    watercolor: oneOf(r.watercolor, WATERCOLORS, "none"),
    background: oneOf(r.background, BACKGROUNDS, "flat"),
    dateStyle: oneOf(r.dateStyle, DATE_STYLES, "stacked"),
    ornament: oneOf(r.ornament, ORNAMENTS, "none"),
    bigAmpersand: r.bigAmpersand === true,
    sample: {
      name1: text(s.name1, 60) || "Meera",
      name2: EVENT_TYPES[type].twoNames ? text(s.name2, 60) : "",
      subline: text(s.subline, 80) || undefined,
      city: text(s.city, 60),
      venue: text(s.venue, 80),
      address: text(s.address, 120),
      story: text(s.story, 400),
      date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : sampleDateFromNow(),
      tickets: type === "corporate" ? s.tickets !== false : undefined,
      signature: text(s.signature, 80) || undefined,
      tagline: text(s.tagline, 120) || undefined,
    },
  };
}

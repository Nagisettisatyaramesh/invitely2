"use client";
import { ILLUSTRATED_REVEALS, MANDAPAM_ARTWORK_LABELS, mandapamArtwork } from "@/lib/mandapam-artwork";
import type { InviteConfig, FontPair } from "@/lib/types";
import { BACKGROUNDS, PRESETS, FONT_PAIRS } from "@/lib/themes";
import { Motif, ORNAMENTS } from "@/components/invite/Ornaments";
import { SCENE_LIST } from "@/lib/scenes";
import { PHOTO_LIST } from "@/lib/photos";
import { WASHES } from "@/components/invite/Watercolor";
import { Field, ALL_FONTS_HREF } from "../shared";
import type { EditorCtx } from "../shared";

export default function DesignTab({ config, patch, busy, onArtwork, onCustomBackground, two, url }: EditorCtx) {
  return (
    <>
      <Field label="Preset">
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(PRESETS).map(([k, p]) => (
            <button
              key={k}
              type="button"
              onClick={() => patch((c) => ({ ...c, theme: { ...c.theme, preset: k, colors: { ...p.colors }, fonts: p.fonts, fireflies: p.fireflies } }))}
              className="flex items-center gap-3 rounded border p-2 text-left text-sm"
              style={{ borderColor: config.theme.preset === k ? "var(--brand)" : "var(--line)" }}
            >
              <span className="flex h-8 w-12 shrink-0 overflow-hidden rounded" aria-hidden="true">
                <span className="h-full w-1/2" style={{ background: p.colors.bg }} />
                <span className="h-full w-1/4" style={{ background: p.colors.accent }} />
                <span className="h-full w-1/4" style={{ background: p.colors.ink }} />
              </span>
              {p.label}
            </button>
          ))}
        </div>
      </Field>
      <Field label="Colours" hint="Any change makes this a custom theme">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {(
            [
              ["bg", "Background"],
              ["bgDeep", "Envelope"],
              ["ink", "Text"],
              ["inkDim", "Muted text"],
              ["accent", "Accent"],
              ["accentDeep", "Accent dark"],
            ] as const
          ).map(([k, label]) => (
            <label key={k} className="flex items-center gap-2 text-sm">
              <input type="color" value={config.theme.colors[k]} onChange={(e) => patch((c) => ({ ...c, theme: { ...c.theme, preset: "custom", colors: { ...c.theme.colors, [k]: e.target.value } } }))} />
              {label}
            </label>
          ))}
        </div>
      </Field>
      <Field label="Typeface pair" hint="Your names are shown in each pair.">
        <link rel="stylesheet" href={ALL_FONTS_HREF} />
        <div className="grid gap-2 sm:grid-cols-2">
          {(Object.entries(FONT_PAIRS) as [FontPair, (typeof FONT_PAIRS)[FontPair]][]).map(([k, f]) => (
            <button
              key={k}
              type="button"
              onClick={() => patch((c) => ({ ...c, theme: { ...c.theme, fonts: k } }))}
              className="rounded border p-3 text-left"
              style={{ borderColor: config.theme.fonts === k ? "var(--brand)" : "var(--line)", borderWidth: config.theme.fonts === k ? 2 : 1 }}
            >
              <span className="block text-2xl leading-tight" style={{ fontFamily: f.display }}>
                {[config.hosts.name1, config.hosts.name2].filter(Boolean).join(" & ") || "Meera & Arjun"}
              </span>
              <span className="mt-1 block text-sm" style={{ fontFamily: f.body }}>
                Join us for the celebration
              </span>
              <span className="mt-2 block text-xs" style={{ color: "var(--ink-2)" }}>
                {f.label}
                {f.note ? `. ${f.note}` : ""}
              </span>
            </button>
          ))}
        </div>
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={config.theme.fireflies} onChange={(e) => patch((c) => ({ ...c, theme: { ...c.theme, fireflies: e.target.checked } }))} />
        Drifting lights in the background
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={config.theme.frame} onChange={(e) => patch((c) => ({ ...c, theme: { ...c.theme, frame: e.target.checked } }))} />
        Thin frame around the page, like a printed card
      </label>
      <Field label="Layout" hint="An invitation is one page with a reveal. A wedding website has a full-width photo at the top and a menu (Story, Where to stay, Schedule, Travel, Q & A, Wedding party, Moments). For the website, add a portrait on the Photos tab, or pick a photo background.">
        <select value={config.theme.layout} onChange={(e) => patch((c) => ({ ...c, theme: { ...c.theme, layout: e.target.value as InviteConfig["theme"]["layout"] } }))}>
          <option value="invitation">Invitation: reveal, then one page</option>
          <option value="website">Wedding website: photo hero and a menu</option>
        </select>
      </Field>
      {config.theme.layout === "invitation" && (
        <Field label="Opening" hint="Choose what guests see before the invitation opens.">
          <select value={config.theme.opening} onChange={(e) => patch((c) => ({
            ...c, theme: { ...c.theme, opening: e.target.value as InviteConfig["theme"]["opening"] },
          }))}>
            <option value="envelope">Sealed envelope</option>
            <option value="curtain">Velvet curtain</option>
            <option value="mandapam">{(!config.theme.openingArtUrl && ILLUSTRATED_REVEALS[config.theme.openingArt]?.name) || "Illustrated envelope"}</option>
            <option value="candles">Birthday candles to blow out</option>
            <option value="scratch">Gold scratch card hiding the date</option>
            <option value="none">Open directly</option>
          </select>
        </Field>
      )}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={!!config.theme.foil} onChange={(e) => patch((c) => ({ ...c, theme: { ...c.theme, foil: e.target.checked } }))} />
        Gold-foil shimmer on the names
      </label>
      {config.theme.layout === "invitation" && config.theme.opening === "mandapam" && (
        <Field label="Opening artwork" hint="Or upload your own: a tall image with space for the names near the top.">
          <select value={config.theme.openingArtUrl ? "uploaded" : config.theme.openingArt} onChange={(e) => e.target.value !== "uploaded" && patch((c) => ({
            ...c, theme: { ...c.theme, openingArt: mandapamArtwork(e.target.value), openingArtUrl: undefined },
          }))}>
            {config.theme.openingArtUrl && <option value="uploaded">Your uploaded artwork</option>}
            {Object.entries(MANDAPAM_ARTWORK_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <label className="btn-secondary relative w-fit cursor-pointer">
            {busy === "artwork" ? "Uploading" : "Upload artwork"}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy === "artwork"} onChange={(e) => onArtwork(e.target.files)} />
          </label>
        </Field>
      )}
      <Field label="Animated sky" hint="A moving sky behind the whole page: stars, moon, sun, clouds, petals, birds. Pick colours that read on it (Night sky and Ocean dusk suit light text).">
        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => patch((c) => ({ ...c, theme: { ...c.theme, scene: "none" } }))}
            className="rounded border p-3 text-left text-sm"
            style={{ borderColor: config.theme.scene === "none" ? "var(--brand)" : "var(--line)", borderWidth: config.theme.scene === "none" ? 2 : 1 }}
          >
            <span className="font-medium">No animated sky</span>
          </button>
          {SCENE_LIST.map((sc) => (
            <button
              key={sc.key}
              type="button"
              onClick={() => patch((c) => ({ ...c, theme: { ...c.theme, scene: sc.key } }))}
              className="overflow-hidden rounded border text-left text-sm"
              style={{ borderColor: config.theme.scene === sc.key ? "var(--brand)" : "var(--line)", borderWidth: config.theme.scene === sc.key ? 2 : 1 }}
            >
              <span className="block h-12" style={{ background: sc.skyEnd ? `${sc.sky}` : sc.sky }} />
              <span className="block p-2">
                <span className="block font-medium">{sc.label}</span>
                <span className="block text-xs" style={{ color: "var(--ink-2)" }}>
                  {sc.blurb}
                </span>
              </span>
            </button>
          ))}
        </div>
      </Field>
      <Field label="Watercolour wash" hint="A painted watercolour behind the page. Ignored when a photo or animated sky is chosen.">
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          <button
            type="button"
            onClick={() => patch((c) => ({ ...c, theme: { ...c.theme, watercolor: "none" } }))}
            className="rounded border p-2 text-xs"
            style={{ borderColor: config.theme.watercolor === "none" ? "var(--brand)" : "var(--line)", borderWidth: config.theme.watercolor === "none" ? 2 : 1 }}
          >
            <span className="mb-1 flex h-10 items-center justify-center rounded" style={{ border: "1px dashed var(--line-2)" }}>-</span>
            None
          </button>
          {(Object.entries(WASHES) as [keyof typeof WASHES, (typeof WASHES)[keyof typeof WASHES]][]).map(([k, w]) => (
            <button
              key={k}
              type="button"
              onClick={() => patch((c) => ({ ...c, theme: { ...c.theme, watercolor: k } }))}
              className="rounded border p-2 text-xs"
              style={{ borderColor: config.theme.watercolor === k ? "var(--brand)" : "var(--line)", borderWidth: config.theme.watercolor === k ? 2 : 1 }}
            >
              <span className="mb-1 block h-10 rounded" style={{ background: `radial-gradient(circle at 25% 30%, ${w.pools[0]}, transparent 70%), radial-gradient(circle at 80% 80%, ${w.pools[2]}, transparent 70%), ${w.base}` }} />
              {w.label}
            </button>
          ))}
        </div>
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={config.theme.bigAmpersand} onChange={(e) => patch((c) => ({ ...c, theme: { ...c.theme, bigAmpersand: e.target.checked } }))} />
        A large soft "&" behind the two names
      </label>
      <Field label="Photo background" hint="A photograph behind the page. Photos are from Unsplash (free licence); credits are in the project README. It is ignored when an animated sky is on.">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => patch((c) => ({ ...c, theme: { ...c.theme, photo: "none" } }))}
            className="rounded border p-2 text-xs"
            style={{ borderColor: config.theme.photo === "none" ? "var(--brand)" : "var(--line)", borderWidth: config.theme.photo === "none" ? 2 : 1 }}
          >
            <span className="mb-1 flex h-12 items-center justify-center rounded" style={{ border: "1px dashed var(--line-2)" }}>-</span>
            No photo
          </button>
          <label
            className="relative cursor-pointer rounded border p-2 text-left text-xs"
            style={{ borderColor: config.theme.photo === "custom" ? "var(--brand)" : "var(--line)", borderWidth: config.theme.photo === "custom" ? 2 : 1 }}
          >
            {config.theme.photoUrl ? (
              <span className="mb-1 block h-12 rounded bg-cover bg-center" style={{ backgroundImage: `url(${config.theme.photoUrl})` }} />
            ) : (
              <span className="mb-1 flex h-12 items-center justify-center rounded" style={{ border: "1px dashed var(--line-2)" }}>
                {busy === "bg-photo" ? "Uploading…" : "+"}
              </span>
            )}
            Your own photo
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => onCustomBackground(e.target.files)} />
          </label>
          {PHOTO_LIST.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => patch((c) => ({ ...c, theme: { ...c.theme, photo: p.key } }))}
              className="rounded border p-2 text-left text-xs"
              style={{ borderColor: config.theme.photo === p.key ? "var(--brand)" : "var(--line)", borderWidth: config.theme.photo === p.key ? 2 : 1 }}
            >
              <span className="mb-1 block h-12 rounded bg-cover bg-center" style={{ backgroundImage: `url(${p.file})` }} />
              {p.label}
              <span className="block" style={{ color: "var(--ink-3)" }}>
                by {p.credit.name}
              </span>
            </button>
          ))}
        </div>
        {config.theme.photo === "custom" && config.theme.photoUrl && (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="field">
              <label htmlFor="photo-opacity">Overlay strength ({config.theme.photoOpacity}%)</label>
              <input
                id="photo-opacity"
                type="range"
                min={0}
                max={90}
                value={config.theme.photoOpacity}
                onChange={(e) => patch((c) => ({ ...c, theme: { ...c.theme, photoOpacity: Number(e.target.value) } }))}
              />
              <span className="text-xs" style={{ color: "var(--ink-3)" }}>
                Higher fades the photo more, so the writing stays easy to read.
              </span>
            </div>
            <fieldset className="field">
              <legend>Overlay colour</legend>
              <div className="flex flex-wrap gap-2">
                {(["dark", "light"] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    className="rounded border px-3 py-1.5 text-xs capitalize"
                    style={{ borderColor: config.theme.photoScrim === s ? "var(--brand)" : "var(--line)", borderWidth: config.theme.photoScrim === s ? 2 : 1 }}
                    onClick={() => patch((c) => ({ ...c, theme: { ...c.theme, photoScrim: s } }))}
                  >
                    {s === "dark" ? "Dark (light text)" : "Light (dark text)"}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
        )}
      </Field>
      <Field label="Page background" hint="A soft painted gradient with paper grain behind the whole page. Your colours still set the text.">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {Object.entries(BACKGROUNDS).map(([k, b]) => (
            <button
              key={k}
              type="button"
              onClick={() => patch((c) => ({ ...c, theme: { ...c.theme, background: k as InviteConfig["theme"]["background"] } }))}
              className="rounded border p-2 text-xs"
              style={{ borderColor: config.theme.background === k ? "var(--brand)" : "var(--line)", borderWidth: config.theme.background === k ? 2 : 1 }}
            >
              <span className="mb-1 block h-10 rounded" style={{ background: b.css ? `${b.css}, ${config.theme.colors.bg}` : config.theme.colors.bg, border: "1px solid var(--line)" }} />
              {b.label}
            </button>
          ))}
        </div>
      </Field>
      <Field label="Headline above the names" hint='"Default" shows the small line and the sentence you set in Basics. "Stacked" shows a large capitals title, like "YOU ARE INVITED TO THE / WEDDING / of".'>
        <select value={config.theme.titleStyle} onChange={(e) => patch((c) => ({ ...c, theme: { ...c.theme, titleStyle: e.target.value as InviteConfig["theme"]["titleStyle"] } }))}>
          <option value="default">Default</option>
          <option value="stacked">Stacked capitals</option>
        </select>
      </Field>
      {config.theme.titleStyle === "stacked" && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Opening line">
            <input value={config.texts.titleLead} onChange={(e) => patch((c) => ({ ...c, texts: { ...c.texts, titleLead: e.target.value } }))} placeholder="You are invited to the" />
          </Field>
          <Field label="Big word">
            <input value={config.texts.title} onChange={(e) => patch((c) => ({ ...c, texts: { ...c.texts, title: e.target.value } }))} placeholder="Wedding" />
          </Field>
          <Field label="Joining word">
            <input value={config.texts.titleJoin} onChange={(e) => patch((c) => ({ ...c, texts: { ...c.texts, titleJoin: e.target.value } }))} placeholder="of" />
          </Field>
        </div>
      )}
      <Field label="Date layout">
        <select value={config.theme.dateStyle} onChange={(e) => patch((c) => ({ ...c, theme: { ...c.theme, dateStyle: e.target.value as InviteConfig["theme"]["dateStyle"] } }))}>
          <option value="stacked">One line: Saturday, 6 March 2027</option>
          <option value="split">Split: 17 | Saturday / February 2027</option>
          <option value="numeric">Numbers: 26 - 08 - 2027</option>
          <option value="formal">Engraved card: Saturday, the twenty-fourth of April, two thousand and twenty-seven</option>
        </select>
      </Field>
      <Field label="Ornament" hint="A drawn motif above the names, matching dividers, and flourishes on the frame corners.">
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {ORNAMENTS.map((o) => (
            <button
              key={o.key}
              type="button"
              onClick={() => patch((c) => ({ ...c, theme: { ...c.theme, ornament: o.key } }))}
              className="flex flex-col items-center gap-1 rounded border p-2 text-xs"
              style={{ borderColor: config.theme.ornament === o.key ? "var(--brand)" : "var(--line)", borderWidth: config.theme.ornament === o.key ? 2 : 1, color: "var(--ink)" }}
            >
              <span className="flex h-10 items-center justify-center" style={{ color: "var(--gold-ink)" }}>
                {o.key === "none" ? "-" : <span className="scale-[0.35]"><Motif kind={o.key} /></span>}
              </span>
              {o.label}
            </button>
          ))}
        </div>
      </Field>
      <Field label="Crest above the names" hint="A symbol or short phrase. Pick one or type your own.">
        <div className="flex flex-wrap gap-2">
          {["", "✦", "✝", "ੴ", "ॐ", "☪", "✡", "❀", "﷽", "بسم الله"].map((g) => (
            <button
              key={g || "none"}
              type="button"
              className="rounded border px-3 py-1.5 text-sm"
              style={{ borderColor: config.texts.crest === g ? "var(--brand)" : "var(--line)", minWidth: "2.5rem" }}
              onClick={() => patch((c) => ({ ...c, texts: { ...c.texts, crest: g } }))}
            >
              {g || "None"}
            </button>
          ))}
        </div>
        <input data-field="crest" value={config.texts.crest} onChange={(e) => patch((c) => ({ ...c, texts: { ...c.texts, crest: e.target.value } }))} placeholder="Or type your own" />
      </Field>
      <Field label="Seal initials" hint="Leave blank to use the first letters of the names">
        <input value={config.texts.sealText} onChange={(e) => patch((c) => ({ ...c, texts: { ...c.texts, sealText: e.target.value } }))} placeholder="M & A" />
      </Field>
    </>
  );
}

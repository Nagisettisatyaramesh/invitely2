"use client";
import { Field } from "../shared";
import type { EditorCtx } from "../shared";

export default function PhotosTab({ config, patch, busy, onPhotos, onHero }: EditorCtx) {
  return (
    <>
      <Field label="Portrait" hint="A round photo above the names. Optional.">
        <div className="flex items-center gap-3">
          {config.heroPhoto && <img src={config.heroPhoto} alt="" className="h-16 w-16 rounded-full object-cover" />}
          <input type="file" accept="image/*" onChange={(e) => onHero(e.target.files)} disabled={busy === "hero"} />
          {config.heroPhoto && (
            <button type="button" className="btn-secondary" onClick={() => patch((c) => ({ ...c, heroPhoto: "" }))}>
              Remove
            </button>
          )}
        </div>
      </Field>
      <Field label="Gallery" hint="Up to 20 photos, 10 MB each. They appear in a 'Moments' section.">
        <input type="file" accept="image/*" multiple onChange={(e) => onPhotos(e.target.files)} disabled={busy === "photos"} />
        {busy === "photos" && <span className="text-xs">Uploading</span>}
      </Field>
      <ul className="grid grid-cols-3 gap-2">
        {config.photos.map((p, i) => (
          <li key={p.url} className="relative">
            <img src={p.url} alt="" className="aspect-square w-full rounded object-cover" />
            <input className="mt-1 w-full rounded border px-1 py-0.5 text-xs" style={{ borderColor: "var(--line)" }} placeholder="Caption" value={p.caption ?? ""} onChange={(e) => patch((c) => { c.photos[i].caption = e.target.value; return c; })} />
            <button type="button" className="absolute right-1 top-1 rounded bg-white/90 px-1.5 text-xs" onClick={() => patch((c) => ({ ...c, photos: c.photos.filter((_, j) => j !== i) }))}>
              ×
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

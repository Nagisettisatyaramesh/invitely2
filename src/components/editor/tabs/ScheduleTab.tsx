"use client";
import type { ScheduleItem } from "@/lib/types";
import { fromLocalInput, toLocalInput } from "@/lib/format";
import { uploadFile } from "../upload";
import { ICONS } from "@/components/icons/registry";
import { Icon as LibIcon } from "@/components/icons/Icon";
import { Field, CEREMONIES } from "../shared";
import type { EditorCtx } from "../shared";

export default function ScheduleTab({ config, patch, invite, busy, setBusy, tz, setSchedule }: EditorCtx) {
  return (
    <>
      {config.schedule.map((e, i) => (
        <div key={i} className="card grid gap-3 p-4">
          <div className="flex items-center justify-between">
            <input className="text-base font-medium" value={e.title} onChange={(ev) => setSchedule(i, "title", ev.target.value)} placeholder="Event name" />
            <div className="flex gap-1">
              <button type="button" className="btn-secondary" disabled={i === 0} onClick={() => patch((c) => { const s = c.schedule; [s[i - 1], s[i]] = [s[i], s[i - 1]]; return c; })}>↑</button>
              <button type="button" className="btn-secondary" disabled={i === config.schedule.length - 1} onClick={() => patch((c) => { const s = c.schedule; [s[i + 1], s[i]] = [s[i], s[i + 1]]; return c; })}>↓</button>
              <button type="button" className="btn-secondary" onClick={() => patch((c) => ({ ...c, schedule: c.schedule.filter((_, j) => j !== i) }))}>×</button>
            </div>
          </div>
          <Field label="Title, translated" hint="Shown small under the ceremony name, e.g. 'Anand Karaj' under ਅਨੰਦ ਕਾਰਜ">
            <input value={e.titleSub ?? ""} onChange={(ev) => setSchedule(i, "titleSub", ev.target.value)} placeholder="Optional" />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Starts">
              <input type="datetime-local" value={toLocalInput(e.start)} onChange={(ev) => setSchedule(i, "start", fromLocalInput(ev.target.value, tz))} />
            </Field>
            <Field label="Ends">
              <input type="datetime-local" value={toLocalInput(e.end)} onChange={(ev) => setSchedule(i, "end", fromLocalInput(ev.target.value, tz))} />
            </Field>
          </div>
          <Field label="Place">
            <input value={e.place} onChange={(ev) => setSchedule(i, "place", ev.target.value)} />
          </Field>
          <Field label="Icon" hint="Shown above the ceremony's name. Automatic picks one from the title. Religious and cultural icons are optional: choose them only if they fit.">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full border" style={{ borderColor: "var(--line-2)" }}>
                {e.icon ? <LibIcon name={e.icon} size={20} /> : <span className="text-xs">Auto</span>}
              </span>
              <select value={e.icon ?? ""} onChange={(ev) => patch((c) => ({ ...c, schedule: c.schedule.map((s2, j) => (j === i ? { ...s2, icon: ev.target.value || undefined } : s2)) }))}>
                <option value="">Automatic</option>
                {(["wedding", "ceremony", "party", "baby", "corporate", "event"] as const).map((cat) => (
                  <optgroup key={cat} label={cat[0].toUpperCase() + cat.slice(1)}>
                    {Object.entries(ICONS)
                      .filter(([, d]) => d.category === cat)
                      .map(([name, d]) => (
                        <option key={name} value={name}>
                          {d.label}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </div>
          </Field>
          <Field label="Dress code">
            <input value={e.dress} onChange={(ev) => setSchedule(i, "dress", ev.target.value)} />
          </Field>
          <Field label="Dress colours" hint="Optional swatches, as hex codes separated by commas: #c8952a, #7b2333">
            <input
              defaultValue={(e.dressColors ?? []).join(", ")}
              onChange={(ev) => {
                const list = ev.target.value.split(/[\s,]+/).filter((h) => /^#[0-9a-fA-F]{6}$/.test(h)).slice(0, 8);
                patch((c) => ({ ...c, schedule: c.schedule.map((s, j) => (j === i ? { ...s, dressColors: list } : s)) }));
              }}
              placeholder="#c8952a, #7b2333"
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Children">
              <select value={e.kids ?? ""} onChange={(ev) => patch((c) => ({ ...c, schedule: c.schedule.map((s, j) => (j === i ? { ...s, kids: (ev.target.value || undefined) as ScheduleItem["kids"] } : s)) }))}>
                <option value="">Do not mention</option>
                <option value="welcome">Children are welcome</option>
                <option value="adults">Adults only</option>
              </select>
            </Field>
            <Field label="Officiant" hint="Optional">
              <input value={e.officiant ?? ""} onChange={(ev) => patch((c) => ({ ...c, schedule: c.schedule.map((s, j) => (j === i ? { ...s, officiant: ev.target.value } : s)) }))} />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={!!e.dry} onChange={(ev) => patch((c) => ({ ...c, schedule: c.schedule.map((s, j) => (j === i ? { ...s, dry: ev.target.checked } : s)) }))} />
            No alcohol at this event
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Venue contact name">
              <input value={e.contactName ?? ""} onChange={(ev) => patch((c) => ({ ...c, schedule: c.schedule.map((s, j) => (j === i ? { ...s, contactName: ev.target.value } : s)) }))} />
            </Field>
            <Field label="Venue contact phone">
              <input value={e.contactPhone ?? ""} onChange={(ev) => patch((c) => ({ ...c, schedule: c.schedule.map((s, j) => (j === i ? { ...s, contactPhone: ev.target.value } : s)) }))} placeholder="+91 98765 43210" />
            </Field>
          </div>
          <Field label="Photos of this ceremony or venue" hint="Up to three">
            <div className="flex flex-wrap items-center gap-2">
              {(e.photos ?? []).map((u) => (
                <span key={u} className="relative">
                  <img src={u} alt="" className="h-16 w-16 rounded object-cover" />
                  <button
                    type="button"
                    aria-label="Remove photo"
                    className="absolute -right-1 -top-1 h-5 w-5 rounded-full bg-black text-xs text-white"
                    onClick={() => patch((c) => ({ ...c, schedule: c.schedule.map((s2, j) => (j === i ? { ...s2, photos: (s2.photos ?? []).filter((x) => x !== u) } : s2)) }))}
                  >
                    ×
                  </button>
                </span>
              ))}
              {(e.photos ?? []).length < 3 && (
                <input
                  type="file"
                  accept="image/*"
                  disabled={busy === `ev${i}`}
                  onChange={async (ev) => {
                    const f = ev.target.files?.[0];
                    ev.target.value = "";
                    if (!f) return;
                    setBusy(`ev${i}`);
                    try {
                      const u = await uploadFile("photos", invite.id, f);
                      patch((c) => ({ ...c, schedule: c.schedule.map((s2, j) => (j === i ? { ...s2, photos: [...(s2.photos ?? []), u].slice(0, 3) } : s2)) }));
                    } catch (err) {
                      alert(err instanceof Error ? err.message : "Upload failed");
                    } finally {
                      setBusy("");
                    }
                  }}
                />
              )}
            </div>
          </Field>
          <Field label="Parking, instructions, anything extra">
            <textarea rows={2} value={e.extra ?? ""} onChange={(ev) => patch((c) => ({ ...c, schedule: c.schedule.map((s, j) => (j === i ? { ...s, extra: ev.target.value } : s)) }))} placeholder="Parking is behind the hall. The gift table is in the foyer." />
          </Field>
          <Field label="Note">
            <textarea rows={2} value={e.note} onChange={(ev) => setSchedule(i, "note", ev.target.value)} />
          </Field>
          <Field label="Map link for this event" hint="Only if it is somewhere other than the main venue">
            <input value={e.mapsUrl ?? ""} onChange={(ev) => patch((c) => ({ ...c, schedule: c.schedule.map((s, j) => (j === i ? { ...s, mapsUrl: ev.target.value } : s)) }))} placeholder="https://maps.app.goo.gl/..." />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                ["bus", "By bus"],
                ["train", "By train"],
                ["car", "By car"],
                ["auto", "By auto"],
              ] as const
            ).map(([k, lab]) => (
              <Field key={k} label={lab}>
                <input
                  value={e.transport?.[k] ?? ""}
                  onChange={(ev) => patch((c) => ({ ...c, schedule: c.schedule.map((s, j) => (j === i ? { ...s, transport: { ...s.transport, [k]: ev.target.value } } : s)) }))}
                  placeholder={k === "bus" ? "Bus 222 to Kovalam stop, 5 min walk" : ""}
                />
              </Field>
            ))}
          </div>
        </div>
      ))}
      <Field label="Add a ceremony" hint="Pick a type and it is added with a sensible name. Rename it any time. Guests only see the ceremonies they are invited to.">
        <select
          value=""
          onChange={(ev) => {
            const t = CEREMONIES.find((x) => x.key === ev.target.value);
            if (!t) return;
            patch((c) => ({ ...c, schedule: [...c.schedule, { key: `${t.key}${Date.now() % 100000}`, title: t.title, start: "", end: "", place: "", dress: "", note: "", kids: t.kids }] }));
          }}
        >
          <option value="">Choose a ceremony type…</option>
          {CEREMONIES.map((t) => (
            <option key={t.key} value={t.key}>
              {t.title} - {t.desc}
            </option>
          ))}
        </select>
      </Field>
    </>
  );
}

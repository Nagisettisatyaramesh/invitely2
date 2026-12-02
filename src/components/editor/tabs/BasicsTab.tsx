"use client";
import { SecondLanguageFields } from "@/components/landing/SecondLanguageFields";
import { LANGUAGES, labelsFor } from "@/lib/i18n";
import { TIMEZONES } from "@/lib/traditions";
import { fromLocalInput, slugify, toLocalInput } from "@/lib/format";
import { Field } from "../shared";
import type { EditorCtx } from "../shared";

export default function BasicsTab({ config, patch, traditions, tz, two, slug, slugDraft, setSlugDraft, slugMsg, changeSlug }: EditorCtx) {
  return (
    <>
      <div className={`grid gap-4 ${two ? "sm:grid-cols-2" : ""}`}>
        <Field label={two ? "Partner one" : "Name / host"}>
          <input data-field="names" value={config.hosts.name1} onChange={(e) => patch((c) => ({ ...c, hosts: { ...c.hosts, name1: e.target.value } }))} />
        </Field>
        {two && (
          <Field label="Partner two">
            <input value={config.hosts.name2} onChange={(e) => patch((c) => ({ ...c, hosts: { ...c.hosts, name2: e.target.value } }))} />
          </Field>
        )}
      </div>
      <Field label="Names, translated" hint="A romanized or translated version shown small under the names, for guests who don't read the script - e.g. AMINA & YUSUF under آمنة و يوسف">
        <input value={config.hosts.nameTranslit} onChange={(e) => patch((c) => ({ ...c, hosts: { ...c.hosts, nameTranslit: e.target.value } }))} placeholder="Optional" />
      </Field>
      <Field label="Subline" hint={config.event.type === "birthday" ? "e.g. Join us for cake" : config.event.type === "corporate" ? "e.g. Annual conference" : "Optional line under the names"}>
        <input data-field="subline" value={config.hosts.subline} onChange={(e) => patch((c) => ({ ...c, hosts: { ...c.hosts, subline: e.target.value } }))} />
      </Field>
      <Field label="Opening line" hint="Small text above the names">
        <input data-field="eyebrow" value={config.texts.eyebrow} onChange={(e) => patch((c) => ({ ...c, texts: { ...c.texts, eyebrow: e.target.value } }))} />
      </Field>
      <Field label="Headline" hint="Under the names">
        <input data-field="headline" value={config.event.headline} onChange={(e) => patch((c) => ({ ...c, event: { ...c.event, headline: e.target.value } }))} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Main date & time" hint="Drives the countdown">
          <input type="datetime-local" value={toLocalInput(config.event.dateTime)} onChange={(e) => patch((c) => ({ ...c, event: { ...c.event, dateTime: fromLocalInput(e.target.value, tz) } }))} />
        </Field>
        <Field label="Timezone">
          <input list="tz-list" value={tz} onChange={(e) => patch((c) => ({ ...c, event: { ...c.event, timezone: e.target.value } }))} />
          <datalist id="tz-list">
            {TIMEZONES.map((z) => (
              <option key={z} value={z} />
            ))}
          </datalist>
        </Field>
      </div>
      <Field label="Date, translated" hint="A translation of the date shown small underneath, e.g. 'Saturday, 6 March 2027' under an Arabic date">
        <input value={config.texts.dateTranslit} onChange={(e) => patch((c) => ({ ...c, texts: { ...c.texts, dateTranslit: e.target.value } }))} placeholder="Optional" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="City">
          <input value={config.event.city} onChange={(e) => patch((c) => ({ ...c, event: { ...c.event, city: e.target.value } }))} />
        </Field>
        <Field label="Language" hint="Resets the wording to that language">
          <select
            value={config.event.language}
            onChange={(e) => {
              const code = e.target.value;
              patch((c) => ({ ...c, event: { ...c.event, language: code }, labels: labelsFor(code) }));
            }}
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </Field>
      {!config.extras.birthdaySurprise && <SecondLanguageFields primary={config.event.language} value={config.extras.alternateLanguage}
        schedule={config.schedule} twoNames={Boolean(config.hosts.name2)}
        onChange={alternateLanguage => patch(c => ({ ...c, extras: { ...c.extras, alternateLanguage } }))} />}

      </div>
      {traditions.length > 1 && (
        <Field label="Tradition" hint="Changing this replaces the schedule with that tradition's ceremonies">
          <select
            value={config.event.tradition}
            onChange={(e) => {
              const t = traditions.find((x) => x.key === e.target.value);
              if (!t) return;
              patch((c) => ({
                ...c,
                event: { ...c.event, tradition: t.key },
                schedule: t.schedule.map((s) => ({ key: s.key, title: s.title, start: "", end: "", place: "", dress: "", note: s.note ?? "" })),
                texts: { ...c.texts, eyebrow: t.eyebrow ?? c.texts.eyebrow },
              }));
            }}
          >
            {traditions.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>
        </Field>
      )}
      <Field label={config.storyLabel || "Story"} hint="A few lines in your own words">
        <input value={config.storyLabel} onChange={(e) => patch((c) => ({ ...c, storyLabel: e.target.value }))} placeholder="Section label" />
        <textarea rows={4} value={config.story} onChange={(e) => patch((c) => ({ ...c, story: e.target.value }))} />
      </Field>
      <Field label="Family / organiser lines" hint="Shown at the bottom">
        <div className="grid gap-2">
          {config.credits.map((k, i) => (
            <div key={i} className="grid grid-cols-[1fr_2fr_auto] gap-2">
              <input value={k.label} placeholder="Daughter of" onChange={(e) => patch((c) => { c.credits[i].label = e.target.value; return c; })} />
              <input value={k.value} placeholder="Names" onChange={(e) => patch((c) => { c.credits[i].value = e.target.value; return c; })} />
              <button type="button" className="btn-secondary" onClick={() => patch((c) => ({ ...c, credits: c.credits.filter((_, j) => j !== i) }))}>
                ×
              </button>
            </div>
          ))}
          <button type="button" className="btn-secondary w-fit" onClick={() => patch((c) => ({ ...c, credits: [...c.credits, { label: "", value: "" }] }))}>
            Add a line
          </button>
        </div>
      </Field>
      <Field label="Footer note">
        <input value={config.texts.footerNote} onChange={(e) => patch((c) => ({ ...c, texts: { ...c.texts, footerNote: e.target.value } }))} placeholder="No gifts, please. Your presence is the present." />
      </Field>
      <div className="card grid gap-2 p-4">
        <span className="label text-xs font-medium uppercase tracking-[0.08em]" style={{ color: "var(--ink-2)" }}>
          Web address
        </span>
        <div className="flex items-center gap-2">
          <input value={slugDraft} onChange={(e) => setSlugDraft(slugify(e.target.value))} className="flex-1 rounded border px-2 py-1.5 text-sm" style={{ borderColor: "var(--line)" }} />
          <button type="button" className="btn-secondary" onClick={changeSlug} disabled={slugDraft === slug}>
            Change
          </button>
        </div>
        {slugMsg && (
          <p className="text-xs" style={{ color: "var(--ink-2)" }}>
            {slugMsg}
          </p>
        )}
      </div>
    </>
  );
}

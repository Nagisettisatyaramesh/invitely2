"use client";

import { useId } from "react";
import type { AlternateLanguage } from "@/lib/alternate-language";
import type { ScheduleItem } from "@/lib/types";

export function SecondLanguageFields({ primary, value, schedule, twoNames, onChange }: {
  primary: string;
  value?: AlternateLanguage;
  schedule: ScheduleItem[];
  twoNames: boolean;
  onChange: (value: AlternateLanguage | undefined) => void;
}) {
  const selectId = useId();
  const languages = [{ key: "en", label: "English" }, { key: "te", label: "Telugu" }] as const;
  function select(key: string) {
    const language = languages.find(item => item.key === key)?.key;
    onChange(language ? { language, name1: "", name2: "", headline: "", eyebrow: "", schedule: {} } : undefined);
  }
  return <details>
    <summary>Guest language switch</summary>
    <div className="mt-3 grid gap-3">
      <div className="field"><label htmlFor={selectId}>Second language</label>
        <select id={selectId} value={value?.language ?? ""} onChange={event => select(event.target.value)}>
          <option value="">One language</option>
          {languages.filter(item => item.key !== primary).map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
        </select>
      </div>
      {value && <>
        <p>Enter your own translations. Empty fields keep the original wording.</p>
        <label className="field">First name in the second language
          <input maxLength={120} value={value.name1} onChange={event => onChange({ ...value, name1: event.target.value })} />
        </label>
        {twoNames && <label className="field">Second name in the second language
          <input maxLength={120} value={value.name2} onChange={event => onChange({ ...value, name2: event.target.value })} />
        </label>}
        <label className="field">Translated opening line
          <input maxLength={180} value={value.eyebrow} onChange={event => onChange({ ...value, eyebrow: event.target.value })} />
        </label>
        <label className="field">Translated invitation wording
          <textarea rows={2} maxLength={400} value={value.headline} onChange={event => onChange({ ...value, headline: event.target.value })} />
        </label>
        {schedule.map(item => <label className="field" key={item.key}>Translate {item.title}
          <input maxLength={120} value={value.schedule[item.key] ?? ""} onChange={event => onChange({ ...value, schedule: { ...value.schedule, [item.key]: event.target.value } })} />
        </label>)}
      </>}
    </div>
  </details>;
}

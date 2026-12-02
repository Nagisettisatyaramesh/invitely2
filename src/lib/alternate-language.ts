import { labelsFor } from "./i18n";
import type { InviteConfig } from "./types";

export type AlternateLanguage = {
  language: "en" | "te";
  name1: string;
  name2: string;
  headline: string;
  eyebrow: string;
  schedule: Record<string, string>;
};

export function readAlternateLanguage(raw: unknown): AlternateLanguage | undefined {
  if (!raw || typeof raw !== "object") return;
  const value = raw as Partial<AlternateLanguage>;
  if (value.language !== "en" && value.language !== "te") return;
  const trim = (input: unknown, size: number) => typeof input === "string" ? input.trim().slice(0, size) : "";
  const schedule = value.schedule && typeof value.schedule === "object" ? Object.entries(value.schedule) : [];
  return {
    language: value.language,
    name1: trim(value.name1, 120),
    name2: trim(value.name2, 120),
    headline: trim(value.headline, 400),
    eyebrow: trim(value.eyebrow, 180),
    schedule: Object.fromEntries(schedule.slice(0, 40).map(([key, title]) => [key, trim(title, 120)])),
  };
}

export function translatedInvitation(config: InviteConfig, value: AlternateLanguage): InviteConfig {
  return {
    ...config,
    hosts: { ...config.hosts, name1: value.name1 || config.hosts.name1, name2: value.name2 || config.hosts.name2 },
    event: { ...config.event, language: value.language, headline: value.headline || config.event.headline },
    texts: { ...config.texts, eyebrow: value.eyebrow || config.texts.eyebrow },
    labels: labelsFor(value.language),
    schedule: config.schedule.map(item => ({ ...item, title: value.schedule[item.key] || item.title })),
  };
}

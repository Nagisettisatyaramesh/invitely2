// The languages an invitation can be written in: name, locale, text direction and script
// font. Small on purpose, so guest pages can use it; the interface text for each language
// is in i18n.ts.
export type Language = {
  code: string;
  label: string;
  dir: "ltr" | "rtl";
  locale: string; // for date formatting
  script?: { family: string; google: string }; // an extra Google font that covers the script
};

export const LANGUAGES: Language[] = [
  { code: "en", label: "English", dir: "ltr", locale: "en-IN" },
  { code: "hi", label: "हिन्दी (Hindi)", dir: "ltr", locale: "hi-IN", script: { family: "Noto Serif Devanagari", google: "family=Noto+Serif+Devanagari:wght@400;500" } },
  { code: "ta", label: "தமிழ் (Tamil)", dir: "ltr", locale: "ta-IN", script: { family: "Noto Serif Tamil", google: "family=Noto+Serif+Tamil:wght@400;500" } },
  { code: "te", label: "తెలుగు (Telugu)", dir: "ltr", locale: "te-IN", script: { family: "Noto Serif Telugu", google: "family=Noto+Serif+Telugu:wght@400;500" } },
  { code: "kn", label: "ಕನ್ನಡ (Kannada)", dir: "ltr", locale: "kn-IN", script: { family: "Noto Serif Kannada", google: "family=Noto+Serif+Kannada:wght@400;500" } },
  { code: "ar", label: "العربية (Arabic)", dir: "rtl", locale: "ar", script: { family: "Noto Naskh Arabic", google: "family=Noto+Naskh+Arabic:wght@400;500" } },
  { code: "pa", label: "ਪੰਜਾਬੀ (Punjabi)", dir: "ltr", locale: "pa-IN", script: { family: "Noto Sans Gurmukhi", google: "family=Noto+Sans+Gurmukhi:wght@400;500" } },
  { code: "ur", label: "اردو (Urdu)", dir: "rtl", locale: "ur", script: { family: "Noto Nastaliq Urdu", google: "family=Noto+Nastaliq+Urdu:wght@400;500" } },
  { code: "he", label: "עברית (Hebrew)", dir: "rtl", locale: "he", script: { family: "Noto Serif Hebrew", google: "family=Noto+Serif+Hebrew:wght@400;500" } },
  { code: "es", label: "Español", dir: "ltr", locale: "es" },
  { code: "fr", label: "Français", dir: "ltr", locale: "fr" },
  { code: "de", label: "Deutsch", dir: "ltr", locale: "de" },
  { code: "pt", label: "Português", dir: "ltr", locale: "pt" },
  { code: "other", label: "Another language (edit every label yourself)", dir: "ltr", locale: "en" },
];

export function language(code: string): Language {
  return LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];
}


export function fill(s: string, vars: Record<string, string>) {
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
}

import { Cake, Church, Flower2, Gem, Heart, House, Music, PartyPopper, Presentation, Sparkles, Sun, Users, Utensils, Wine } from "lucide-react";
import type { LucideIcon } from "lucide-react";

// A small icon for a ceremony, chosen from words in its key or title.
const RULES: [RegExp, LucideIcon][] = [
  [/mehnd|mehend|henna|haldi|turmeric|mangal snan/i, Flower2],
  [/sangeet|music|dance|dj|band|qawwali/i, Music],
  [/engag|betroth|ring|nischay|sagai|roka/i, Gem],
  [/church|mass|liturg|blessing|prayer|puja|pooja|pravesh|gurdwara|anand|nikah|mosque/i, Church],
  [/house|home|griha|gruha/i, House],
  [/birthday|cake|party/i, Cake],
  [/lunch|dinner|sadya|feast|walima|reception|banquet|food/i, Utensils],
  [/cocktail|drinks|toast/i, Wine],
  [/keynote|talk|session|conference|summit|registration|workshop/i, Presentation],
  [/network|meet|mixer/i, Users],
  [/sunrise|morning|muhurat|muhurtham|thali/i, Sun],
  [/wedding|vivah|kalyan|marriage|ceremony/i, Heart],
];

// An engraved illustration for a ceremony (public/ceremony/<name>.webp), or null when none fits
// (corporate sessions and the like keep their line icon). Checked before eventIcon.
const ART: [RegExp, string][] = [
  [/mehnd|mehend|henna|haldi|turmeric|holud|pithi|halad|juron|mangal snan|pelli-prep|pellikuthuru/i, "haldi"],
  [/sangeet|music|dance|qawwali|garba/i, "sangeet"],
  [/engag|betroth|ring|nischay|sagai|roka|kurmai|nichayathartham/i, "rings"],
  [/church|mass|liturg|syrian|christian|madhavsaro/i, "church"],
  [/nikah|walima|mosque|muslim/i, "lantern"],
  [/house|home|griha|gruha|pravesh|openhouse/i, "home"],
  [/sadya|sadhya|lunch|brunch|feast|meal/i, "sadya"],
  [/reception|dinner|banquet|cocktail/i, "reception"],
  [/birthday|cake|party/i, "cake"],
  [/muhurat|muhurtham|thali|lagna|lagan|kalash|mangala krutya/i, "kalash"],
  [/blessing|prayer|puja|pooja|gurdwara|anand|jain|parsi|ketubah|jewish|manthrakodi/i, "diya"],
  [/wedding|biya|vivah|phera|saat phere|saptapadi|varmala|jaimala|kanyadaan|kalyan|marriage|ceremony|hindu|sikh/i, "mandap"],
];
export function eventArt(key: string, title: string): string | null {
  const s = `${key} ${title}`;
  for (const [re, name] of ART) if (re.test(s)) return name;
  return null;
}

export function eventIcon(key: string, title: string): LucideIcon {
  const s = `${key} ${title}`;
  for (const [re, Icon] of RULES) if (re.test(s)) return Icon;
  return s.length % 2 ? Sparkles : PartyPopper;
}

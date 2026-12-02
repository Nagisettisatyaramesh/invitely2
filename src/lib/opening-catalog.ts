import { ILLUSTRATED_REVEALS } from "./mandapam-artwork";
import type { Template } from "./templates";

export const OPENING_CHOICES = [
  ["envelope", "Wax seal"],
  ["doors", "3D Palace doors"],
  ["ticket", "Travel ticket"],
  ["lamp", "Brass lamp"],
  ["scroll", "Parchment scroll"],
  ["gift", "Gift box"],
  ["letter", "Love letter"],
  ["lotus", "Lotus bloom"],
  ["surprise", "Birthday surprise"],
  ["curtain", "Velvet curtain"],
  ["candles", "Candles"],
  ["scratch", "Scratch reveal"],
  ["none", "Open directly"],
] as const;

export function openingOf(template: Template): (typeof OPENING_CHOICES)[number][0] {
  if (template.surprise) return "surprise";
  if (template.opening === "mandapam") return ILLUSTRATED_REVEALS[template.openingArt ?? "temple"]?.kind ?? "envelope";
  return template.opening ?? "envelope";
}

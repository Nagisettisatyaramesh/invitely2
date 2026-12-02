import type { MandapamArtwork } from "./mandapam-artwork";

// Painted scenes: an invitation's artwork as separate painted layers, so the scene can build
// itself in when the guest opens it and change its props for each ceremony as they scroll,
// as Indian video invitations do, but live: names stay real text and it weighs a fraction.

export type Ceremony = "haldi" | "mehendi" | "sangeet" | "wedding" | "reception";

export type SceneLayer = {
  src: string;
  // Where the layer sits on the scene, and how it comes in when the invitation opens.
  place: "arch" | "garland" | "left" | "right";
  // Seconds after the opening tap.
  at: number;
};

export type PaintedSceneDef = {
  backdrop: string;
  layers: SceneLayer[];
  props: Record<Ceremony, string>;
  petals: string[];
};

const haveli = (file: string) => `/scenes/haveli/${file}.webp`;

export const PAINTED_SCENES: Partial<Record<MandapamArtwork, PaintedSceneDef>> = {
  jaipur: {
    backdrop: haveli("backdrop"),
    layers: [
      { src: haveli("arch"), place: "arch", at: 0 },
      { src: haveli("foliage-left"), place: "left", at: 0.25 },
      { src: haveli("foliage-right"), place: "right", at: 0.4 },
      { src: haveli("garland"), place: "garland", at: 0.7 },
    ],
    props: {
      haldi: haveli("props-haldi"),
      mehendi: haveli("props-mehendi"),
      sangeet: haveli("props-sangeet"),
      wedding: haveli("props-wedding"),
      reception: haveli("props-reception"),
    },
    petals: [haveli("petal-1"), haveli("petal-2"), haveli("petal-3")],
  },
};

const CEREMONY: [RegExp, Ceremony][] = [
  [/haldi|turmeric|pithi|mangal snan|gaye holud|pellikuthuru/i, "haldi"],
  [/mehnd|mehend|henna/i, "mehendi"],
  [/sangeet|music|dance|dhol|garba|qawwali|cocktail/i, "sangeet"],
  [/reception|dinner|banquet|walima/i, "reception"],
  [/phera|wedding|vivah|kalyan|marriage|muhurat|muhurtham|lagna|nikah|anand karaj|ceremony/i, "wedding"],
];

export function ceremonyOf(key: string, title: string): Ceremony | null {
  const s = `${key} ${title}`;
  for (const [re, c] of CEREMONY) if (re.test(s)) return c;
  return null;
}

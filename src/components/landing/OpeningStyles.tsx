import { sampleFromTemplate, templateByKey } from "@/lib/templates";
import { TemplateThumb } from "./TemplateThumb";
import { OpeningPicker } from "./OpeningPicker";

const picks = [
  { key: "telugu-mandapam", filter: "envelope", label: "Wax seal", icon: "/animations/ring.json", detail: "Tap the seal and lift the illustrated letter from its envelope." },
  { key: "goa-weekend", filter: "ticket", label: "Travel ticket", icon: "/animations/airplane.json", detail: "Tear the ticket stub and the airplane takes off across the sky, into the wedding weekend." },
  { key: "kolam-and-brass", filter: "lamp", label: "Brass lamp", icon: "/animations/diya-lamp.json", detail: "Tap the unlit diya: it lights up and glows as the brass lamp catches, and the invitation begins." },
  { key: "the-next-chapter", filter: "scroll", label: "Parchment scroll", icon: "/animations/crown.json", detail: "Unroll the parchment to reveal the celebration." },
  { key: "confetti-box", filter: "gift", label: "Gift box", icon: "/animations/gift-box.json", detail: "The gift jiggles until it is tapped, then bursts open with confetti and the invitation rises out." },
  { key: "telugu-garden", filter: "lotus", label: "Lotus bloom", icon: "/animations/lotus.json", detail: "Tap the closed lotus bud: it blooms open on the water, petals scatter, and the invitation unfolds." },
  { key: "engagement", filter: "letter", label: "Love letter", icon: "/animations/love-letter.json", detail: "Tap the sealed love letter: it opens, hearts fly out, and the invitation follows." },
  { key: "birthday-surprise", filter: "surprise", label: "Birthday letter", icon: "/animations/birthday-cake.json", iconRest: 40, detail: "Open the gift, make a wish and blow out the cake's candles, then read the letter inside." },
] as const;

export function OpeningStyles() {
  const choices = picks.flatMap(pick => {
    const template = templateByKey(pick.key);
    return template ? [{ ...pick, name: template.name, sample: sampleFromTemplate(template), poster: <TemplateThumb t={template} /> }] : [];
  });
  return <OpeningPicker choices={choices} />;
}

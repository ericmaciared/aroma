import type { AccordKey } from "@/design/tokens";

/** One editorial line per accord family, for spotlights and accord tiles. */
export const ACCORD_COPY: Record<AccordKey, { line: string; notes: string }> = {
  citrus: { line: "The first bright minute of a perfume, peeled open.", notes: "Bergamot, lemon, mandarin" },
  green: { line: "Snapped stems, cut grass, and the shade under leaves.", notes: "Galbanum, fig leaf, oakmoss" },
  aquatic: { line: "Salt on skin and air that has crossed the sea.", notes: "Sea notes, ozone, seaweed" },
  white: { line: "Night flowers, heady and creamy, heavier than they look.", notes: "Jasmine, tuberose, orange blossom" },
  rose: { line: "The oldest story in perfume, told a thousand ways.", notes: "Damask rose, geranium, peony" },
  powdery: { line: "Soft focus: the inside of a compact, a cashmere cuff.", notes: "Iris, violet, aldehydes" },
  fruity: { line: "Ripe, juicy and a little playful.", notes: "Pear, blackcurrant, peach" },
  gourmand: { line: "Things you would eat, worn instead.", notes: "Vanilla, tonka, cocoa" },
  spicy: { line: "Warmth that prickles before it glows.", notes: "Pepper, cardamom, cinnamon" },
  woody: { line: "The quiet backbone most perfumes stand on.", notes: "Cedar, sandalwood, vetiver" },
  amber: { line: "Resins and balsams that glow like late light.", notes: "Labdanum, benzoin, myrrh" },
  smoky: { line: "Leather, incense and a fire that went out an hour ago.", notes: "Birch tar, oud, incense" },
  musky: { line: "Skin, but better. The part that stays.", notes: "White musk, ambrette, civet" },
  aromatic: { line: "Herbs crushed between the fingers.", notes: "Lavender, rosemary, sage" },
};

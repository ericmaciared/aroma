import { getHome } from "@/lib/catalog";
import { OG_SIZE, siteCard } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Aroma: every perfume, in one open room. Three bottles on a soft colour field.";

export default async function Image() {
  const { featured } = await getHome();
  return siteCard({
    title: "Every perfume,",
    emphasis: "in one open room.",
    bottles: featured.filter((p) => p.image).slice(0, 3).map((p) => ({ image: p.image, field: { accords: p.accords, seed: p.slug } })),
  });
}

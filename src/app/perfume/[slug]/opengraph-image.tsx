import { getPerfume } from "@/lib/catalog";
import { cardOf } from "@/lib/catalog/cards";
import { OG_SIZE, perfumeCard, siteCard } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "A perfume bottle on its colour field, with its name and main accords";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getPerfume((await params).slug);
  if (!p) return siteCard({ title: "Every perfume,", emphasis: "in one open room.", bottles: [] });
  return perfumeCard({ name: p.name, house: p.house.name, year: cardOf(p.slug)?.year ?? p.year, field: { accords: p.accords, seed: p.slug }, image: p.image });
}

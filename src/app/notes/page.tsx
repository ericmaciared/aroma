import type { Metadata } from "next";
import { EntityIndex } from "@/components/catalog";
import { NotesGlobe, type Origins } from "@/components/world";
import { getIndex, globeNotes, originOf } from "@/lib/catalog";

export const metadata: Metadata = { title: "Notes", description: "Every perfume note, A to Z, each with the perfumes that use it, and a globe of where each one grows.", alternates: { canonical: "/notes" } };

export default async function Page() {
  const origins: Origins = {};
  for (const n of await getIndex("note")) {
    const o = originOf(n.slug);
    if (o) origins[n.slug] = [o.note, o.places.map((p) => p.name)];
  }
  return <EntityIndex kind="note" aside={<NotesGlobe notes={globeNotes()} origins={origins} />} />;
}

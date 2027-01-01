import type { Metadata } from "next";
import { EntityIndex } from "@/components/catalog";
import { NotesView, type Origins } from "@/components/world";
import { getIndex, globeNotes, originOf } from "@/lib/catalog";

export const metadata: Metadata = { title: "Notes", description: "Every perfume note, A to Z or by accord, each with the perfumes that use it, and a globe of where each one grows.", alternates: { canonical: "/notes" } };

export default async function Page() {
  const origins: Origins = {};
  const index = await getIndex("note");
  for (const n of index) {
    const o = originOf(n.slug);
    if (o) origins[n.slug] = [o.note, o.places.map((p) => p.name)];
  }
  return (
    <NotesView notes={globeNotes(new Set(index.map((n) => n.slug)))} origins={origins}>
      <EntityIndex kind="note" />
    </NotesView>
  );
}

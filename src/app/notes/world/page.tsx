import type { Metadata } from "next";
import { MapButton, NoteGlobe } from "@/components/world";
import { PageTransition } from "@/components/motion";
import { getIndex, globeNotes } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Where perfume grows",
  description: "A globe of where perfume notes come from: the fields, forests and coasts behind bergamot, rose, vanilla and vetiver, the months they're picked, and the journey of any perfume back to its sources.",
  alternates: { canonical: "/notes/world" },
};

export default async function Page() {
  const used = new Set((await getIndex("note")).map((n) => n.slug));
  return (
    <PageTransition>
      <main>
        <NoteGlobe notes={globeNotes(used)} />
        <MapButton to="list" />
      </main>
    </PageTransition>
  );
}

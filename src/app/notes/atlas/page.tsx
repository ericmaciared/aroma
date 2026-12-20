import type { Metadata } from "next";
import { NotesAtlas } from "@/components/world";
import { PageTransition } from "@/components/motion";
import { atlasChapters, globeNotes } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Where notes come from",
  description: "An atlas of perfume's raw materials, from the citrus coast of Calabria and the flower fields of Grasse to the vanilla islands and the lab.",
  alternates: { canonical: "/notes/atlas" },
};

export default function Page() {
  return (
    <PageTransition>
      <main>
        <NotesAtlas notes={globeNotes()} chapters={atlasChapters()} />
      </main>
    </PageTransition>
  );
}

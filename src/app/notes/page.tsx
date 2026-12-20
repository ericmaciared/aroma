import type { Metadata } from "next";
import { EntityIndex } from "@/components/catalog";
import { NotesAtlas } from "@/components/world";
import { atlasChapters, globeNotes } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Notes",
  description: "Where perfume notes come from, from the citrus coast of Calabria to the flower fields of Grasse, and every note A to Z with the perfumes that use it.",
  alternates: { canonical: "/notes" },
};

export default function Page() {
  return <EntityIndex kind="note" intro={<NotesAtlas notes={globeNotes()} chapters={atlasChapters()} />} />;
}

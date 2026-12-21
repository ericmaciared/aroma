import type { Metadata } from "next";
import { EntityIndex } from "@/components/catalog";
import { MapButton } from "@/components/world";

export const metadata: Metadata = { title: "Notes", description: "Every perfume note, A to Z or by accord, each with the perfumes that use it, and a globe of where each one grows.", alternates: { canonical: "/notes" } };

export default function Page() {
  return (
    <>
      <EntityIndex kind="note" />
      <MapButton to="map" />
    </>
  );
}

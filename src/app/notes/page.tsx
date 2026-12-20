import type { Metadata } from "next";
import { EntityIndex } from "@/components/catalog";

export const metadata: Metadata = { title: "Notes", description: "Every perfume note, A to Z, each with the perfumes that use it and the notes it is paired with.", alternates: { canonical: "/notes" } };

export default function Page() {
  return <EntityIndex kind="note" />;
}

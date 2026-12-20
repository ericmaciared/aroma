import type { Metadata } from "next";
import { EntityIndex } from "@/components/catalog";

export const metadata: Metadata = { title: "Perfumers", description: "The perfumers behind the catalogue, each with the perfumes they composed and the houses they worked for.", alternates: { canonical: "/perfumers" } };

export default function Page() {
  return <EntityIndex kind="perfumer" />;
}

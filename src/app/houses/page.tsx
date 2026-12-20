import type { Metadata } from "next";
import { EntityIndex } from "@/components/catalog";

export const metadata: Metadata = { title: "Houses", description: "Every perfume house in the catalogue, each with its perfumes, signature notes and perfumers.", alternates: { canonical: "/houses" } };

export default function Page() {
  return <EntityIndex kind="house" />;
}

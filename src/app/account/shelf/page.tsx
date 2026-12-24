import type { Metadata } from "next";
import { PageTransition } from "@/components/motion";
import { MyShelf } from "@/components/shelf";
import { getHome } from "@/lib/catalog";

export const metadata: Metadata = { title: "Your shelf", robots: { index: false } };

/** Your collection. The page is the same for everyone; the bottles are read from the account in the browser. */
export default async function ShelfPage() {
  const { accords } = await getHome();
  return <PageTransition><main><MyShelf catalogue={accords} /></main></PageTransition>;
}

import type { Metadata } from "next";
import { PageTransition } from "@/components/motion";
import { MyShelf } from "@/components/shelf";

export const metadata: Metadata = { title: "Your shelf", robots: { index: false } };

/** Your collection. The page is the same for everyone; the bottles are read from the account in the browser. */
export default function ShelfPage() {
  return <PageTransition><main><MyShelf /></main></PageTransition>;
}

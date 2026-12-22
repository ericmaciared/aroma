import type { Metadata } from "next";
import { PageTransition } from "@/components/motion";
import { ShelfView } from "@/components/shelf";

export const metadata: Metadata = { title: "Your shelf", robots: { index: false } };

/** Your shelf. The page is the same for everyone; the bottles come from this browser or the account once it runs. */
export default function ShelfPage() {
  return (
    <PageTransition>
      <ShelfView />
    </PageTransition>
  );
}

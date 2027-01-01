import Link from "next/link";
import type { ReactNode } from "react";

/** A bottle's link to its page. One we haven't researched yet has no page, so it just stands there. */
export const ToPage = ({ slug, hidden, children }: { slug: string; hidden?: boolean; children: ReactNode }) =>
  hidden ? <a>{children}</a> : <Link href={`/perfume/${slug}`}>{children}</Link>;

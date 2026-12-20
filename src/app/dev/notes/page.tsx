import { Suspense } from "react";
import { DevSkeleton } from "@/components/dev";
import { requireDev } from "@/lib/dev";
import { catalogHealth } from "@/lib/catalog/health";
import { openReportCounts } from "@/lib/reports";
import { searchHref } from "@/lib/catalog";
import { accordLabel } from "@/design/tokens";
import { ImageGrid } from "@/components/dev/ImageGrid";
import styles from "../dev.module.css";

export const metadata = { title: "Notes" };

async function NotesContent() {
  await requireDev();
  const [{ notes }, reports] = await Promise.all([catalogHealth(), openReportCounts()]);
  const withImage = notes.filter((n) => n.image).length;
  return (
    <section className={styles.section}>
      <p className="small mute">
        {withImage} of {notes.length} notes have a painting, from <code>src/lib/catalog/note-art.json</code> (rebuilt by <code>scripts/note-art.mjs</code>).
        Notes without one show their accord colour, most used first.
      </p>
      <ImageGrid tiles={notes.map((n) => ({
        subject: "note", slug: n.slug, title: n.name,
        subtitle: `${n.family ? accordLabel(n.family) : "No family"} · ${n.uses} perfume${n.uses === 1 ? "" : "s"}`,
        href: searchHref({ q: n.name }), image: n.image, swatch: n.family ? `var(--accord-${n.family})` : undefined,
        reports: reports.get(`note:${n.slug}`) ?? 0,
      }))} />
    </section>
  );
}

export default function Notes() {
  return <Suspense fallback={<DevSkeleton variant="tiles" label="Loading note paintings" />}><NotesContent /></Suspense>;
}

import { Suspense } from "react";
import { DevSkeleton } from "@/components/dev";
import { requireDev } from "@/lib/dev";
import { catalogHealth } from "@/lib/catalog/health";
import { openReportCounts } from "@/lib/reports";
import { ImageGrid } from "@/components/dev/ImageGrid";
import styles from "../dev.module.css";

export const metadata = { title: "Bottle images" };

async function ImagesContent({ searchParams }: PageProps<"/dev/images">) {
  await requireDev();
  const problemsFirst = (await searchParams).show === "problems";
  const [{ perfumes }, reports] = await Promise.all([catalogHealth(), openReportCounts()]);
  return (
    <section className={styles.section}>
      <ImageGrid problemsFirst={problemsFirst} tiles={perfumes.map((p) => ({
        subject: "bottle", slug: p.slug, title: p.name, subtitle: p.house, href: `/perfume/${p.slug}`,
        image: p.image, reports: reports.get(`bottle:${p.slug}`) ?? 0,
      }))} />
    </section>
  );
}

export default function Images(props: PageProps<"/dev/images">) {
  return <Suspense fallback={<DevSkeleton variant="tiles" label="Loading bottle images" />}><ImagesContent {...props} /></Suspense>;
}

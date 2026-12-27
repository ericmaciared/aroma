import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ContentIn, PageTransition, SkeletonOut } from "@/components/motion";
import { SimilarMap, SimilarSkeleton } from "@/components/similar";
import { ScentField } from "@/components/ui";
import { getPerfume, getSimilar, listPerfumeSlugs } from "@/lib/catalog";
import styles from "./similar.module.css";

/** The most rated perfumes' maps are ready before anyone visits; the rest are built and kept on their first visit. */
const PREBUILT = 500;

export async function generateStaticParams() {
  return (await listPerfumeSlugs()).slice(0, PREBUILT).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/perfume/[slug]/similar">): Promise<Metadata> {
  const p = await getPerfume((await params).slug);
  if (!p) return { title: "Not found" };
  const title = `Perfumes similar to ${p.name}`;
  const description = `Perfumes close to ${p.name} by ${p.house.name}, and how each one differs: sweeter, fresher, woodier or longer lasting.`;
  return { title, description, alternates: { canonical: `/perfume/${p.slug}/similar` }, openGraph: { title, description, url: `/perfume/${p.slug}/similar` } };
}

export default function SimilarPage(props: PageProps<"/perfume/[slug]/similar">) {
  return (
    <PageTransition>
      <Suspense fallback={<SkeletonOut><main className={styles.page}><SimilarSkeleton /></main></SkeletonOut>}>
        <ContentIn><div><SimilarTo params={props.params} /></div></ContentIn>
      </Suspense>
    </PageTransition>
  );
}

async function SimilarTo({ params }: Pick<PageProps<"/perfume/[slug]/similar">, "params">) {
  const similar = await getSimilar((await params).slug);
  if (!similar) notFound();
  const { perfume: p, branches } = similar;
  return (
    <main className={`${styles.page} ${styles.coloured}`}>
      <div className={styles.backdrop} aria-hidden><ScentField accords={p.accords} seed={p.slug} drift className={styles.field} /></div>
      <Link href={`/perfume/${p.slug}`} className={styles.back}><span aria-hidden>←</span> Back to {p.name}</Link>
      {branches.length > 0 ? <SimilarMap similar={similar} /> : (
        <div className={styles.none}>
          <h1>{p.name}</h1>
          <p>We don’t know enough about how this one smells to compare it yet.</p>
        </div>
      )}
    </main>
  );
}

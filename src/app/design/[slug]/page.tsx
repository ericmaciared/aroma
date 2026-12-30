import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";
import { fieldAccent } from "@/design/field";
import { accordLabel } from "@/design/tokens";
import { AccordBars, Button, Chip, ScentField, Wordmark } from "@/components/ui";
import { SAMPLES, sample } from "../samples";
import styles from "./perfume.module.css";

export function generateStaticParams() {
  return SAMPLES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/design/[slug]">): Promise<Metadata> {
  const p = sample((await params).slug);
  return { title: p ? `${p.name} (sample)` : "Not found" };
}

/** Sample perfume page: shows the card-to-page morph and the page layout with the design system. */
export default async function SamplePerfume({ params }: PageProps<"/design/[slug]">) {
  const p = sample((await params).slug);
  if (!p) notFound();
  return (
    <main className={styles.page}>
      <ViewTransition name={`field-${p.seed}`} share="morph" default="none">
        <ScentField {...p} drift className={styles.field}>
          <Image className={styles.bottle} src={p.image} alt={`${p.name} by ${p.house}`} width={720} height={900} unoptimized priority sizes="(max-width: 800px) 90vw, 45vw" />
        </ScentField>
      </ViewTransition>
      <div className={`${styles.info} reveal`}>
        <Link href="/design" className="small mute">← Design system</Link>
        <p className="label mute" style={{ marginTop: 24 }}>{p.house} · {p.year}</p>
        <h1>{p.name}</h1>
        <div className="row">{p.accords.map((a) => <Chip key={a.key} accord={a.key}>{accordLabel(a.key)}</Chip>)}</div>
        <AccordBars accords={p.accords} />
        <div className="row" style={{ marginTop: 32 }}><Button>Add to collection</Button><Button variant="ghost">Compare</Button></div>
        <p className="small mute" style={{ marginTop: 32 }}>Sample page for the design system. Accords are placeholders.</p>
        <Wordmark size={28} dot={fieldAccent(p)} />
      </div>
    </main>
  );
}

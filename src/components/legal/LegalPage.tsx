import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { PageTransition, Words } from "@/components/motion";
import { LEGAL, LEGAL_PAGES } from "@/lib/legal";
import styles from "./LegalPage.module.css";

type Href = (typeof LEGAL_PAGES)[number]["href"];

export function legalMetadata(href: Href, title: string, description: string): Metadata {
  return { title, description, alternates: { canonical: href }, robots: LEGAL.published ? undefined : { index: false, follow: false } };
}

/** The shared layout of the legal pages: a title, when it was last changed, then headed sections. */
export function LegalPage({ href, title, emphasis, lead, children }: { href: Href; title: string; emphasis: string; lead: string; children: ReactNode }) {
  const updated = new Date(LEGAL.updated).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return (
    <PageTransition>
      <main className="band">
        <div className="wrap">
          <header className={styles.head}>
            <p className="label mute">Last updated {updated}</p>
            <Words as="h1" text={title} emphasis={emphasis} />
            <p className="lead">{lead}</p>
            <nav className={`${styles.others} small`} aria-label="Legal pages">
              {LEGAL_PAGES.filter((p) => p.href !== href).map((p) => <Link key={p.href} href={p.href}>{p.title}</Link>)}
            </nav>
          </header>
          {!LEGAL.published && <p className={`notice ${styles.draft}`} role="note">This is a draft and isn’t in force yet. The highlighted parts are still to be filled in.</p>}
          {children}
        </div>
      </main>
    </PageTransition>
  );
}

export function LegalSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className={styles.section}>
      <h2>{title}</h2>
      <div className={styles.text}>{children}</div>
    </section>
  );
}

/** A detail from `LEGAL`, or a highlighted gap that says what goes there. */
export function Blank({ value, name }: { value: string | null; name: string }) {
  return value ?? <mark className={styles.blank}>{name}</mark>;
}

export function ContactEmail() {
  return LEGAL.email ? <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a> : <Blank value={null} name="contact email" />;
}

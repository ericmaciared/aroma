import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { PageTransition, Words } from "@/components/motion";
import { LANGUAGES, LEGAL_PAGES, legalHref, type Block, type Language, type LegalPageName, type Section } from "@/content/legal";
import { LEGAL } from "@/lib/legal";
import { SITE_URL } from "@/lib/site";
import styles from "./LegalPage.module.css";

type Props = { page: LegalPageName; language: Language };
const ALL = Object.keys(LANGUAGES) as Language[];

export function legalMetadata({ page, language }: Props): Metadata {
  const { name, description } = LANGUAGES[language].pages[page];
  return {
    title: name, description,
    alternates: { canonical: legalHref(page, language), languages: Object.fromEntries(ALL.map((l) => [l, legalHref(page, l)])) },
    robots: LEGAL.published ? undefined : { index: false, follow: false },
  };
}

/** A legal page in one language, from its text in src/content/legal. */
export function LegalPage({ page, language }: Props) {
  const { labels, pages } = LANGUAGES[language];
  const { title, emphasis, lead } = pages[page];
  const sections: Record<string, Section> = { ...pages[page].sections };
  // The tax number and address join the owner's details once there are any.
  const extra = ([[labels.taxId, LEGAL.taxId], [labels.address, LEGAL.address]] as const).flatMap(([k, v]): [string, string][] => (v ? [[k, v]] : []));
  if (page === "legal" && extra.length) sections.owner = { ...sections.owner, body: [...sections.owner.body, { terms: extra }] };
  const updated = new Date(LEGAL.updated).toLocaleDateString(language === "en" ? "en-GB" : language, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <PageTransition>
      <main className="band" lang={language}>
        <div className="wrap">
          <header className={styles.head}>
            <p className="label mute">{labels.updated} {updated}</p>
            <Words as="h1" text={title} emphasis={emphasis} />
            <p className="lead">{lead}</p>
            <nav className={`${styles.others} small`} aria-label={labels.pages}>
              {LEGAL_PAGES.filter((p) => p !== page).map((p) => <Link key={p} href={legalHref(p, language)}>{pages[p].name}</Link>)}
              {ALL.filter((l) => l !== language).map((l) => <Link key={l} href={legalHref(page, l)} lang={l} hrefLang={l}>{LANGUAGES[l].language}</Link>)}
            </nav>
          </header>
          {!LEGAL.published && <p className={`notice ${styles.draft}`} role="note">{labels.draft}</p>}
          {Object.entries(sections).map(([id, s]) => (
            <section key={id} id={id} className={styles.section}>
              <h2>{s.title}</h2>
              <div className={styles.text}>{s.body.map((b, i) => <Body key={i} block={b} language={language} />)}</div>
            </section>
          ))}
        </div>
      </main>
    </PageTransition>
  );
}

function Body({ block, language }: { block: Block; language: Language }) {
  if (typeof block === "string") return <p>{inline(block, language)}</p>;
  if ("list" in block) return <ul>{block.list.map((t) => <li key={t}>{inline(t, language)}</li>)}</ul>;
  return <dl>{block.terms.map(([term, text]) => <div key={term}><dt>{term}</dt><dd>{inline(text, language)}</dd></div>)}</dl>;
}

/** Turns **bold**, [links](/terms) and {details} into elements. */
function inline(text: string, language: Language): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)|\{\w+\})/).map((part, i) => {
    if (part.startsWith("**")) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("{")) return <span key={i}>{detail(part.slice(1, -1), language)}</span>;
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (!link) return part;
    const [, label, href] = link;
    if (!href.startsWith("/")) return <a key={i} href={href} rel="noreferrer">{label}</a>;
    const [page, hash] = href.slice(1).split("#");
    return <Link key={i} href={legalHref(page as LegalPageName, language) + (hash ? `#${hash}` : "")}>{label}</Link>;
  });
}

function detail(name: string, language: Language): ReactNode {
  switch (name) {
    case "owner": return LEGAL.owner;
    case "country": return new Intl.DisplayNames([language], { type: "region" }).of(LEGAL.country);
    case "email": return LEGAL.email ? <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a> : <mark className={styles.blank}>{LANGUAGES[language].labels.email}</mark>;
    case "authority": return <a href={LEGAL.authority.url} lang="es" rel="noreferrer">{LEGAL.authority.name}</a>;
    case "age": return LEGAL.minimumAge;
    case "site": return SITE_URL.host;
    default: throw new Error(`Unknown detail {${name}} in the legal text (${language}).`);
  }
}

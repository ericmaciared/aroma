import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { version as nextVersion } from "next/package.json";
import { devAccess } from "@/lib/dev";
import { catalogHealth, GAPS } from "@/lib/catalog/health";
import { refreshCatalogue, toggleOverlay } from "./actions";
import styles from "./dev.module.css";

export const metadata: Metadata = { title: "Dev mode", robots: { index: false, follow: false } };

export default function DevPage() {
  return (
    <main className="wrap band">
      <Suspense fallback={<p className="mute" role="status">Checking access…</p>}>
        <Dev />
      </Suspense>
    </main>
  );
}

/** How many perfumes to list under each gap before cutting the list short. */
const SHOW = 60;

async function Dev() {
  const access = await devAccess();
  if (!access.allowed) notFound();
  const health = await catalogHealth();
  const { counts, supabase } = health;
  const env = process.env;
  const sha = env.VERCEL_GIT_COMMIT_SHA;
  const repo = env.VERCEL_GIT_REPO_OWNER && env.VERCEL_GIT_REPO_SLUG ? `https://github.com/${env.VERCEL_GIT_REPO_OWNER}/${env.VERCEL_GIT_REPO_SLUG}` : null;

  return (
    <>
      <header className={styles.head}>
        <div>
          <p className="label mute">Dev mode</p>
          <h1>Behind the room</h1>
          <p className="small mute">
            {access.via === "local" ? "Open because the app runs with next dev." : `Open for ${access.email}, listed in DEV_EMAILS.`}
          </p>
        </div>
        <div className="row">
          <form action={toggleOverlay}>
            <button className={`button${access.on ? "" : " ghost"}`} aria-pressed={access.on}>
              {access.on ? "Overlays on" : "Overlays off"}
            </button>
          </form>
          <form action={refreshCatalogue}><button className="button ghost">Refresh catalogue cache</button></form>
        </div>
      </header>
      <p className="small mute">Overlays add a dev bar to every page and a data panel under each perfume, in this browser only.</p>

      <section className={styles.section}>
        <h2 className={styles.h}>Catalogue</h2>
        <div className={styles.panel}>
          <p><span className={styles.pill} data-tone={health.source === "supabase" ? "ok" : "warn"}>{health.source === "supabase" ? "Supabase" : "Fixture"}</span> {health.reason}</p>
          <dl className={styles.facts}>
            <dt>Supabase configured</dt><dd>{supabase.configured ? "Yes" : "No"}</dd>
            <dt>Supabase reachable</dt><dd>{supabase.configured ? (supabase.reachable ? "Yes" : "No") : "–"}</dd>
            {supabase.error && <><dt>Error</dt><dd className={styles.code}>{supabase.error}</dd></>}
            {supabase.projectRef && (
              <><dt>Project</dt><dd><a href={`https://supabase.com/dashboard/project/${supabase.projectRef}/editor`} target="_blank" rel="noreferrer">{supabase.projectRef} ↗</a></dd></>
            )}
          </dl>
        </div>
        <div className="stats">
          {(Object.entries(counts) as [string, number][]).map(([label, n]) => (
            <div key={label}><span className="big">{n.toLocaleString("en")}</span><span className="mute">{label}</span></div>
          ))}
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h}>Data gaps</h2>
        <p className="small mute">Perfumes missing something, most rated first. Each opens its page.</p>
        <div className={styles.gaps}>
          {GAPS.map(({ key, label }) => {
            const list = health.gaps[key];
            const share = counts.perfumes ? Math.round((list.length / Math.max(counts.perfumes, 1)) * 100) : 0;
            return (
              <details key={key} className={styles.gap}>
                <summary>
                  <span>{label}</span>
                  <span className={styles.count} data-tone={list.length ? "warn" : "ok"}>{list.length}{list.length > 0 && <small> · {share}%</small>}</span>
                </summary>
                {list.length > 0 ? (
                  <ul>
                    {list.slice(0, SHOW).map((p) => (
                      <li key={p.slug}><Link href={`/perfume/${p.slug}`}>{p.name}</Link> <span className="mute">{p.house}</span></li>
                    ))}
                    {list.length > SHOW && <li className="mute">and {list.length - SHOW} more</li>}
                  </ul>
                ) : <p className="small mute">None.</p>}
              </details>
            );
          })}
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h}>Environment</h2>
        <dl className={`${styles.facts} ${styles.panel}`}>
          <dt>Mode</dt><dd className={styles.code}>{env.NODE_ENV}{env.VERCEL_ENV ? ` · Vercel ${env.VERCEL_ENV}` : ""}</dd>
          <dt>Commit</dt>
          <dd className={styles.code}>
            {sha ? (repo ? <a href={`${repo}/commit/${sha}`} target="_blank" rel="noreferrer">{sha.slice(0, 7)} ↗</a> : sha.slice(0, 7)) : "local"}
            {env.VERCEL_GIT_COMMIT_REF && ` on ${env.VERCEL_GIT_COMMIT_REF}`}
          </dd>
          <dt>Next.js</dt><dd className={styles.code}>{nextVersion}</dd>
          <dt>CATALOG_SOURCE</dt><dd className={styles.code}>{env.CATALOG_SOURCE ?? "unset"}</dd>
          <dt>DEV_EMAILS</dt><dd className={styles.code}>{(env.DEV_EMAILS ?? "").split(",").filter((e) => e.trim()).length} listed</dd>
        </dl>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h}>Pages and tools</h2>
        <ul className={styles.tools}>
          <li><Link href="/design">Design system</Link><span className="small mute">Tokens and components, live</span></li>
          <li><Link href="/map">Scent map</Link><span className="small mute">Every perfume on the accord wheel</span></li>
          <li><Link href="/search">Search</Link><span className="small mute">All filters, from the URL</span></li>
          <li><a href="/sitemap.xml">sitemap.xml</a><span className="small mute">What search engines see</span></li>
          <li><a href="/robots.txt">robots.txt</a><span className="small mute">Crawl rules</span></li>
          <li><a href="/opengraph-image">Share image</a><span className="small mute">The home page card</span></li>
        </ul>
      </section>
    </>
  );
}

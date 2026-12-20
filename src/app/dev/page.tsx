import { Suspense } from "react";
import { DevSkeleton } from "@/components/dev";
import Link from "next/link";
import { version as nextVersion } from "next/package.json";
import { requireDev } from "@/lib/dev";
import { catalogHealth, GAPS } from "@/lib/catalog/health";
import { adminClient } from "@/lib/admin";
import { listReports } from "@/lib/reports";
import styles from "./dev.module.css";

export const metadata = { title: "Overview" };

async function OverviewContent() {
  await requireDev();
  const [health, open] = await Promise.all([catalogHealth(), listReports("open")]);
  const { counts, supabase } = health;
  const env = process.env;
  const sha = env.VERCEL_GIT_COMMIT_SHA;
  const repo = env.VERCEL_GIT_REPO_OWNER && env.VERCEL_GIT_REPO_SLUG ? `https://github.com/${env.VERCEL_GIT_REPO_OWNER}/${env.VERCEL_GIT_REPO_SLUG}` : null;
  const gapCount = (key: string) => health.perfumes.filter((p) => p.gaps.includes(key as never)).length;
  const notesWithoutImage = health.notes.filter((n) => !n.image).length;

  // Everything that is failing or missing, worst first.
  const issues: { tone: "bad" | "warn"; text: string; href?: string }[] = [];
  if (supabase.error) issues.push({ tone: "bad", text: `Supabase can't be reached: ${supabase.error}` });
  if (!adminClient()) issues.push({ tone: "warn", text: "SUPABASE_SERVICE_ROLE_KEY isn't set, so image reports can't be saved." });
  else if (open.error) issues.push({ tone: "bad", text: open.error });
  for (const w of health.warnings) issues.push({ tone: "warn", text: w });
  if (open.reports.length) issues.push({ tone: "warn", text: `${open.reports.length} open image report${open.reports.length > 1 ? "s" : ""}`, href: "/dev/reports" });
  if (gapCount("bottle")) issues.push({ tone: "warn", text: `${gapCount("bottle")} perfumes have no bottle image`, href: "/dev/images?show=problems" });
  if (notesWithoutImage) issues.push({ tone: "warn", text: `${notesWithoutImage} of ${health.notes.length} notes have no painting yet`, href: "/dev/notes" });

  return (
    <>
      <section className={styles.section}>
        <h2 className={styles.h}>Needs attention</h2>
        {issues.length ? (
          <ul className={styles.issues}>
            {issues.map((i) => (
              <li key={i.text} data-tone={i.tone}>{i.href ? <Link href={i.href}>{i.text}</Link> : i.text}</li>
            ))}
          </ul>
        ) : <p className="mute">Nothing is failing.</p>}
      </section>

      <section className={styles.section}>
        <h2 className={styles.h}>Catalogue</h2>
        <div className={styles.panel}>
          <p><span className={styles.pill} data-tone={health.source === "supabase" ? "ok" : "warn"}>{health.source === "supabase" ? "Supabase" : "Fixture"}</span> {health.reason}</p>
          <dl className={styles.facts}>
            <dt>Supabase configured</dt><dd>{supabase.configured ? "Yes" : "No"}</dd>
            <dt>Supabase reachable</dt><dd>{supabase.configured ? (supabase.reachable ? "Yes" : "No") : "–"}</dd>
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
        <h2 className={styles.h}>Missing data</h2>
        <div className={styles.gaps}>
          {GAPS.map(({ key, label }) => {
            const n = gapCount(key);
            const share = counts.perfumes ? Math.round((n / counts.perfumes) * 100) : 0;
            return (
              <Link key={key} href={`/dev/perfumes?gap=${key}`} className={styles.gap}>
                <span>{label}</span>
                <span className={styles.count} data-tone={n ? "warn" : "ok"}>{n}{n > 0 && <small> · {share}%</small>}</span>
              </Link>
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
          <dt>Service role key</dt><dd className={styles.code}>{env.SUPABASE_SERVICE_ROLE_KEY ? "set" : "unset"}</dd>
          <dt>DEV_EMAILS</dt><dd className={styles.code}>{(env.DEV_EMAILS ?? "").split(",").filter((e) => e.trim()).length} listed</dd>
        </dl>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h}>Pages and tools</h2>
        <ul className={styles.tools}>
          <li><Link href="/design">Design system</Link><span className="small mute">Tokens and components, live</span></li>
          <li><Link href="/map">Scent map</Link><span className="small mute">Every perfume on the accord wheel</span></li>
          <li><a href="/sitemap.xml">sitemap.xml</a><span className="small mute">What search engines see</span></li>
          <li><a href="/robots.txt">robots.txt</a><span className="small mute">Crawl rules</span></li>
          <li><a href="/opengraph-image">Share image</a><span className="small mute">The home page card</span></li>
        </ul>
      </section>
    </>
  );
}

export default function Overview() {
  return <Suspense fallback={<DevSkeleton label="Loading the overview" />}><OverviewContent /></Suspense>;
}

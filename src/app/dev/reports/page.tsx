import { Suspense } from "react";
import { DevSkeleton } from "@/components/dev";
import Link from "next/link";
import { requireDev } from "@/lib/dev";
import { listReports, PROBLEMS, type ReportStatus } from "@/lib/reports";
import { searchHref } from "@/lib/catalog";
import { setReportStatus } from "../actions";
import styles from "../dev.module.css";

export const metadata = { title: "Reports" };
const STATUSES: ReportStatus[] = ["open", "fixed", "dismissed"];
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

async function ReportsContent({ searchParams }: PageProps<"/dev/reports">) {
  await requireDev();
  const sp = await searchParams;
  const status = STATUSES.find((s) => s === sp.status) ?? "open";
  const { reports, error } = await listReports(status);

  return (
    <section className={styles.section}>
      <nav className={styles.toolbar} aria-label="Report status">
        {STATUSES.map((s) => (
          <Link key={s} href={`/dev/reports?status=${s}`} className={styles.filter} aria-current={s === status ? "page" : undefined}>
            {s[0].toUpperCase() + s.slice(1)}
          </Link>
        ))}
      </nav>
      {error && <p className="notice error">{error}</p>}
      {!error && !reports.length && <p className="mute">No {status} reports. Report an image from Bottle images, Notes, or the dev panel under a perfume.</p>}
      <ul className={styles.reports}>
        {reports.map((r) => (
          <li key={r.id}>
            <div className={styles.thumb}>
              {/* eslint-disable-next-line @next/next/no-img-element -- show the reported image as is, even if broken */}
              {r.image_url ? <img src={r.image_url} alt="" loading="lazy" /> : <span className={styles.missing}>No image</span>}
            </div>
            <div className={styles.reportText}>
              <p>
                <span className={styles.chip}>{PROBLEMS[r.problem]}</span>{" "}
                <Link href={r.subject === "bottle" ? `/perfume/${r.slug}` : searchHref({ q: r.slug.replace(/-/g, " ") })}>{r.slug}</Link>
                <span className="mute"> · {r.subject}</span>
              </p>
              {r.comment && <p>{r.comment}</p>}
              <p className="small mute">{when(r.created_at)}{r.reported_by && ` · ${r.reported_by}`}{r.resolved_at && ` · ${r.status} ${when(r.resolved_at)}`}</p>
            </div>
            <div className={styles.reportButtons}>
              {STATUSES.filter((s) => s !== r.status).map((s) => (
                <form key={s} action={setReportStatus}>
                  <input type="hidden" name="id" value={r.id} />
                  <input type="hidden" name="status" value={s} />
                  <button className="button ghost">{s === "open" ? "Reopen" : s === "fixed" ? "Fixed" : "Dismiss"}</button>
                </form>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function Reports(props: PageProps<"/dev/reports">) {
  return <Suspense fallback={<DevSkeleton label="Loading reports" />}><ReportsContent {...props} /></Suspense>;
}

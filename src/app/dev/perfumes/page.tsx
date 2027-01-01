import { Suspense } from "react";
import { DevSkeleton } from "@/components/dev";
import Link from "next/link";
import { requireDev } from "@/lib/dev";
import { catalogHealth, GAPS, type Gap } from "@/lib/catalog/health";
import styles from "../dev.module.css";

export const metadata = { title: "Perfumes" };
const SHOW = 300;
const LABEL = Object.fromEntries(GAPS.map((g) => [g.key, g.label.replace(/^No /, "")])) as Record<Gap, string>;

async function PerfumesContent({ searchParams }: PageProps<"/dev/perfumes">) {
  await requireDev();
  const sp = await searchParams;
  const gap = GAPS.find((g) => g.key === sp.gap)?.key;
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const { perfumes } = await catalogHealth();
  const rows = perfumes
    .filter((p) => (gap ? p.gaps.includes(gap) : p.gaps.length > 0))
    .filter((p) => !q || `${p.name} ${p.house} ${p.slug}`.toLowerCase().includes(q));

  return (
    <section className={styles.section}>
      <form className={styles.toolbar}>
        <select name="gap" defaultValue={gap ?? ""} aria-label="Missing">
          <option value="">Missing anything</option>
          {GAPS.map((g) => <option key={g.key} value={g.key}>{g.label}</option>)}
        </select>
        <input name="q" defaultValue={q} placeholder="Name, house or slug" aria-label="Search" />
        <button className="button ghost">Filter</button>
      </form>
      <p className="small mute">{rows.length} of {perfumes.length} perfumes, best known first.{rows.length > SHOW && ` Showing the first ${SHOW}.`}</p>
      <table className={styles.table}>
        <thead><tr><th>Perfume</th><th>House</th><th>Missing</th></tr></thead>
        <tbody>
          {rows.slice(0, SHOW).map((p) => (
            <tr key={p.slug}>
              <td>{p.gaps.includes("research") ? p.name : <Link href={`/perfume/${p.slug}`}>{p.name}</Link>}</td>
              <td className="mute">{p.house}</td>
              <td><span className={styles.chips}>{p.gaps.map((g) => <span key={g} className={styles.chip}>{LABEL[g]}</span>)}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export default function Perfumes(props: PageProps<"/dev/perfumes">) {
  return <Suspense fallback={<DevSkeleton label="Loading perfumes" />}><PerfumesContent {...props} /></Suspense>;
}

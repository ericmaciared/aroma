"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import styles from "./Dev.module.css";

const TABS = [
  ["/dev", "Overview"],
  ["/dev/perfumes", "Perfumes"],
  ["/dev/images", "Bottle images"],
  ["/dev/notes", "Notes"],
  ["/dev/reports", "Reports"],
  ["/design", "Design system"],
] as const;

export function DevTabs({ openReports }: { openReports: number }) {
  const path = usePathname();
  const nav = useRef<HTMLElement>(null);
  // On phones the tabs scroll sideways: keep the current one in view.
  useEffect(() => { nav.current?.querySelector("[aria-current]")?.scrollIntoView({ inline: "center", block: "nearest" }); }, [path]);
  return (
    <nav ref={nav} className={styles.tabs} aria-label="Dev dashboard">
      {TABS.map(([href, label]) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>
          {label}
          {href === "/dev/reports" && openReports > 0 && <span className={styles.badge}>{openReports}</span>}
        </Link>
      ))}
    </nav>
  );
}

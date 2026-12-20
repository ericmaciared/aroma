import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { DevTabs } from "@/components/dev/DevTabs";
import { DevSkeleton } from "@/components/dev";
import { requireDev } from "@/lib/dev";
import { listReports } from "@/lib/reports";
import { refreshCatalogue, toggleOverlay } from "./actions";
import styles from "./dev.module.css";

export const metadata: Metadata = { title: { default: "Dev dashboard", template: "%s · Dev · Aroma" }, robots: { index: false, follow: false } };

export default function DevLayout({ children }: { children: ReactNode }) {
  return (
    <main className="wrap band">
      <Suspense fallback={<DevSkeleton variant="head" />}>
        <Gate>{children}</Gate>
      </Suspense>
    </main>
  );
}

/** Everyone without dev access gets a 404 before any of the dashboard renders. */
async function Gate({ children }: { children: ReactNode }) {
  const access = await requireDev();
  const { reports } = await listReports("open");
  return (
    <>
      <header className={styles.head}>
        <div>
          <p className="label mute">Dev dashboard</p>
          <p className="small mute">
            {access.via === "local" ? "Open because the app runs with next dev." : `Open for ${access.email}, listed in DEV_EMAILS.`}
          </p>
        </div>
        <div className="row" style={{ marginBlock: 0 }}>
          <form action={toggleOverlay}>
            <button className={`button${access.on ? "" : " ghost"}`} aria-pressed={access.on} title="A dev bar on every page and a data panel under each perfume, in this browser">
              {access.on ? "Overlays on" : "Overlays off"}
            </button>
          </form>
          <form action={refreshCatalogue}><button className="button ghost">Refresh catalogue cache</button></form>
        </div>
      </header>
      <DevTabs openReports={reports.length} />
      {children}
    </>
  );
}

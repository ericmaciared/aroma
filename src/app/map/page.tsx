import type { Metadata } from "next";
import { ScentMap } from "@/components/map";
import { PageTransition, Words } from "@/components/motion";
import { getMapPoints } from "@/lib/catalog";
import styles from "./map.module.css";

export const metadata: Metadata = {
  title: "Scent map",
  description: "Every perfume on one wheel of accords. Move through citrus, woods, florals and amber, and see what smells like where you are.",
};

export default async function MapPage() {
  const points = await getMapPoints();
  return (
    <PageTransition>
      <main className="band">
        <div className="wrap">
          <header className={styles.head}>
            <p className="label mute">Scent map</p>
            <Words as="h1" text="Find a perfume by" emphasis="how it smells." />
            <p className="mute">Every perfume sits on the wheel by its mix of accords. Drag the point, or pick an accord, and the closest bottles come to you.</p>
          </header>
          <ScentMap points={points} />
        </div>
      </main>
    </PageTransition>
  );
}

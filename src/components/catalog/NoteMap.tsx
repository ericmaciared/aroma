import Link from "next/link";
import type { Place } from "@/lib/catalog";
import { countryPath, MAP_H, MAP_W, projection } from "@/lib/geo/world";
import styles from "./NoteMap.module.css";

/*
 * Where a note comes from, on a world map. The land is the static public/world.svg (cached once by
 * the browser); this draws only the countries it is grown in and a numbered dot per place, matching
 * the list below. No map tiles and no client script.
 */
export function NoteMap({ places, color, name, slug }: { places: Place[]; color: string; name: string; slug?: string }) {
  if (!places.length) return null;
  const tinted = [...new Set(places.map((p) => p.id).filter((id): id is string => !!id))]
    .map((id) => ({ id, d: countryPath(id) })).filter((c) => c.d);
  const dots = places.map((p) => projection(p.at));
  return (
    <figure className={styles.figure} style={{ ["--tint" as string]: color }}>
      <div className={styles.frame}>
        <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} className={styles.map} role="img" aria-label={`Map of where ${name.toLowerCase()} comes from: ${places.map((p) => p.name).join(", ")}`}>
          {tinted.map((c) => <path key={c.id} d={c.d!} className={styles.grown} />)}
          {dots.map((xy, i) => xy && (
            <g key={i} transform={`translate(${xy[0].toFixed(1)} ${xy[1].toFixed(1)})`} className={styles.dot}>
              <circle r={17} className={styles.halo} />
              <circle r={12} />
              <text y={4.5} textAnchor="middle">{i + 1}</text>
            </g>
          ))}
        </svg>
      </div>
      <ol className={styles.places}>
        {places.map((p, i) => (
          <li key={p.name + i}>
            <span className={styles.num}>{i + 1}</span>
            <span>{p.name}{p.name !== p.country && <span className="mute">, {p.country}</span>}</span>
          </li>
        ))}
      </ol>
      {slug && <Link href={`/notes/world?note=${slug}`} className={styles.globe}>See it on the globe →</Link>}
    </figure>
  );
}

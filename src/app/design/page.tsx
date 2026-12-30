import type { Metadata } from "next";
import Image from "next/image";
import { tokens, ACCORDS, accordColor, accordLabel } from "@/design/tokens";
import { fieldAccent } from "@/design/field";
import { AccordBars, BottleCard, Button, Chip, ScentField, SearchField, Wordmark } from "@/components/ui";
import { noteArt } from "@/lib/catalog/note-art";
import { SAMPLES } from "./samples";
import { ThemeToggle } from "./ThemeToggle";
import { ChipDemo } from "./ChipDemo";
import styles from "./design.module.css";

export const metadata: Metadata = { title: "Design system" };

export default function DesignPage() {
  const hero = SAMPLES[3];
  return (
    <main>
      <section className="band">
        <div className="wrap">
          <div className={styles.head}>
            <p className="label mute">Aroma design system · live from code</p>
            <ThemeToggle />
          </div>
          <h1 className={styles.hero}>The house stays quiet. Each perfume brings the colour.</h1>
          <p className="lead" style={{ marginTop: 20 }}>Every value on this page comes from <code>src/design/tokens.json</code>. Change a token there, run <code>bun run tokens</code>, and the app and this page change together.</p>
        </div>
      </section>

      <section className="band"><div className="wrap">
        <h2>Wordmark</h2>
        <div className={styles.logos}>
          <div className={styles.panel}><Wordmark size={56} /></div>
          <div className={styles.panel} style={{ background: "var(--color-ink)", color: "var(--color-stone)" }}><Wordmark size={56} /></div>
          <ScentField {...hero} className={styles.logoField}><Wordmark size={56} dot={fieldAccent(hero)} /></ScentField>
          <div className={styles.panel}><Wordmark mark size={56} /></div>
        </div>
        <p className="small mute" style={{ marginTop: 12 }}>The dot is Pollen by default and takes the perfume’s accent on its own page and share cards.</p>
      </div></section>

      <section className="band"><div className="wrap">
        <h2>House colours</h2>
        <div className={styles.swatches}>
          {Object.entries(tokens.color).map(([k, v]) => (
            <div key={k} className={styles.swatch}>
              <i style={{ background: `var(--color-${k.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())})` }} />
              <b>{k}</b><span className="small mute">{v.light}{v.dark !== v.light ? ` / ${v.dark}` : ""}</span><span className="small mute">{v.note}</span>
            </div>
          ))}
        </div>
        <h3 style={{ marginTop: 40 }}>Accord families</h3>
        <p className="small mute">The 14 families every note maps to. They only ever appear inside a perfume’s field, chips and bars.</p>
        <div className={styles.accords}>
          {ACCORDS.map((k) => <div key={k} style={{ background: accordColor(k) }}><span className="label">{accordLabel(k)}</span></div>)}
        </div>
      </div></section>

      <section className="band"><div className="wrap">
        <h2>Type</h2>
        <p className="small mute">Manrope 400, 500 and 600. Tight tracking on large sizes.</p>
        <div className={styles.type}>
          {Object.entries(tokens.type).map(([k, v]) => (
            <div key={k}>
              <span className="small mute">{k} · {v.size.startsWith("clamp") ? v.size.split(",").pop()!.replace(")", "").trim() : v.size} · {v.weight}</span>
              <p style={{ fontFamily: `var(--type-${k}-family)`, fontSize: `var(--type-${k}-size)`, fontWeight: `var(--type-${k}-weight)` as never, lineHeight: `var(--type-${k}-leading)`, letterSpacing: `var(--type-${k}-tracking)` }}>
                {k === "wordmark" ? "aroma." : k === "label" ? "Lasts 7 hours · moderate trail" : k === "body" || k === "small" ? "Wet stone after a spring shower, then warm skin." : "By the Fireplace"}
              </p>
            </div>
          ))}
        </div>
      </div></section>

      <section className="band"><div className="wrap">
        <h2>Space and shape</h2>
        <div className={styles.space}>
          {Object.entries(tokens.space).map(([k, v]) => <div key={k}><i style={{ width: v, height: v }} /><span className="small mute">{k} · {v}</span></div>)}
        </div>
        <div className={styles.radii}>
          {Object.entries(tokens.radius).map(([k, v]) => <div key={k} style={{ borderRadius: v }}><span className="small">{k} · {v}</span></div>)}
        </div>
      </div></section>

      <section className="band"><div className="wrap">
        <h2>Components</h2>
        <div className={styles.comp}>
          <div className={styles.panel}>
            <h3>Buttons</h3>
            <div className="row"><Button>Add to collection</Button><Button variant="ghost">Compare</Button><Button variant="quiet">Share</Button></div>
            <div className="row"><Button size="sm">Follow</Button><Button size="sm" variant="ghost">Following</Button><Button size="sm" disabled>Disabled</Button></div>
          </div>
          <div className={styles.panel}>
            <h3>Search</h3>
            <div style={{ marginTop: 16 }}><SearchField /></div>
          </div>
          <div className={styles.panel}>
            <h3>Notes</h3>
            <div className="row">
              <Chip accord="citrus" art={noteArt("bergamot")}>Bergamot</Chip><Chip accord="rose" art={noteArt("rose")}>Rose</Chip><Chip accord="spicy" art={noteArt("saffron")}>Saffron</Chip><Chip accord="citrus">Bergamot</Chip><Chip accord="powdery">Orris</Chip><Chip accord="aquatic">Rain accord</Chip><Chip accord="woody">Vetiver</Chip><Chip>Plain chip</Chip>
            </div>
            <p className="small mute">As filters (tap to toggle):</p>
            <ChipDemo />
          </div>
          <div className={styles.panel}>
            <h3>Accords</h3>
            <div style={{ marginTop: 16 }}><AccordBars accords={SAMPLES[4].accords} /></div>
          </div>
        </div>
      </div></section>

      <section className="band"><div className="wrap">
        <h2>Bottles on their fields</h2>
        <p className="small mute">Real cut-out photos on fields made from each perfume’s accords. Hover for the lift, tap to see the card morph into its page.</p>
        <div className={styles.grid}>
          {SAMPLES.map((p, i) => <BottleCard key={p.slug} {...p} href={`/design/${p.slug}`} priority={i < 4} />)}
        </div>
      </div></section>

      <section className="band"><div className="wrap">
        <h2>Motion</h2>
        <p className="small mute">Flowy and liquid for big moves, snappy for interactions. Only transform and opacity animate, and everything respects reduced motion.</p>
        <table className={styles.tokens}>
          <thead><tr><th>Token</th><th>Duration</th><th>Easing</th><th>Use</th><th /></tr></thead>
          <tbody>
            {Object.entries(tokens.motion).map(([k, v]) => (
              <tr key={k}><td><b>{k}</b></td><td>{v.duration}</td><td><code className="small">{v.easing}</code></td><td className="small mute">{v.use}</td>
                <td><span className={styles.curve}><i style={{ animationDuration: k === "drift" ? "4s" : k === "snap" ? "1.2s" : k === "move" ? "1.5s" : "1.8s", animationTimingFunction: `var(--ease-${k})` }} /></span></td></tr>
            ))}
          </tbody>
        </table>
        <div className={styles.motion}>
          <ScentField {...SAMPLES[1]} drift className={styles.motionField}><span className="label">Drift: the field breathes</span></ScentField>
          <div className={`${styles.panel} ${styles.liftDemo} lift press`}><span className="label">Lift and press: hover, then hold</span></div>
          <ScentField {...SAMPLES[6]} className={styles.motionField}><span className={`${styles.floatBottle} float`}><Image src={SAMPLES[6].image} alt="" width={720} height={900} unoptimized /></span></ScentField>
        </div>
      </div></section>
    </main>
  );
}

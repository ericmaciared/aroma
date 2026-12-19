import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { ImageResponse } from "next/og";
import { accordColor, accordLabel } from "@/design/tokens";
import { fieldAccent, mix, scentField, type FieldInput } from "@/design/field";

/** Share card size for Open Graph and X. */
export const OG_SIZE = { width: 1200, height: 630 };

const fonts = Promise.all([
  readFile(path.join(process.cwd(), "src/assets/fonts/InstrumentSerif-Regular.ttf")),
  readFile(path.join(process.cwd(), "src/assets/fonts/InstrumentSerif-Italic.ttf")),
]).then(([regular, italic]) => [
  { name: "Instrument", data: regular, style: "normal" as const, weight: 400 as const },
  { name: "Instrument", data: italic, style: "italic" as const, weight: 400 as const },
]);

/** A bottle image as a PNG data URL (share images can't draw WebP). Local paths read from /public. */
export async function bottleDataUrl(src: string | null, height = 560) {
  if (!src) return null;
  try {
    const input = src.startsWith("/") ? await readFile(path.join(process.cwd(), "public", src)) : Buffer.from(await (await fetch(src)).arrayBuffer());
    const png = await sharp(input).trim().resize({ height, fit: "inside" }).png().toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}

const ON_FIELD = "#1d1c1a";

/** The colour field for share images. The image renderer blends `transparent` through black, so fade each glow to its own colour at zero alpha instead. */
const ogField = (field: FieldInput) => scentField(field).replace(/(#[0-9a-f]{6}) 0, transparent/g, "$1 0, $100");

/** One perfume: its colour field, the bottle large on the right, name and accords on the left. */
export async function perfumeCard({ name, house, year, field, image }: { name: string; house: string; year: number | null; field: FieldInput; image: string | null }) {
  const bottle = await bottleDataUrl(image, 470);
  const accords = field.accords.slice(0, 3);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", backgroundImage: ogField(field), color: ON_FIELD, fontFamily: "Instrument", padding: 64 }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 640 }}>
          <div style={{ display: "flex", fontSize: 40, letterSpacing: -1 }}>aroma<span style={{ color: fieldAccent(field) }}>.</span></div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 30, opacity: 0.75 }}>{[house, year].filter(Boolean).join(" · ")}</div>
            <div style={{ display: "flex", fontSize: name.length > 18 ? 88 : 112, lineHeight: 0.95, letterSpacing: -2, marginTop: 8 }}>{name}</div>
            <div style={{ display: "flex", gap: 12, marginTop: 32 }}>
              {accords.map((a) => (
                <div key={a.key} style={{ display: "flex", fontSize: 28, fontStyle: "italic", padding: "6px 22px", borderRadius: 999, background: mix(accordColor(a.key), "#ffffff", 0.25), border: `1px solid ${mix(accordColor(a.key), ON_FIELD, 0.25)}` }}>
                  {accordLabel(a.key)}
                </div>
              ))}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {bottle && <img src={bottle} alt="" height={470} style={{ objectFit: "contain" }} />}
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: await fonts },
  );
}

/** The site card: the headline beside a fan of bottles on a soft field. */
export async function siteCard({ title, emphasis, bottles }: { title: string; emphasis: string; bottles: { image: string | null; field: FieldInput }[] }) {
  const images = (await Promise.all(bottles.slice(0, 3).map((b) => bottleDataUrl(b.image, 400)))).filter(Boolean) as string[];
  const base = bottles[0]?.field ?? { accords: [{ key: "amber" as const, strength: 100 }], seed: "aroma" };
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", backgroundImage: ogField(base), color: ON_FIELD, fontFamily: "Instrument", padding: 64 }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 540 }}>
          <div style={{ display: "flex", fontSize: 40, letterSpacing: -1 }}>aroma<span style={{ color: fieldAccent(base) }}>.</span></div>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 92, lineHeight: 0.95, letterSpacing: -2 }}>
            <span>{title}</span>
            <span style={{ fontStyle: "italic" }}>{emphasis}</span>
          </div>
        </div>
        <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", paddingLeft: 40 }}>
          {images.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={src} alt="" height={i === 1 ? 400 : 320} style={{ objectFit: "contain", marginLeft: i ? -24 : 0, transform: `rotate(${(i - 1) * 5}deg)` }} />
          ))}
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: await fonts },
  );
}

import { geoEqualEarth, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import type { GeometryCollection, Topology } from "topojson-specification";
import world from "world-atlas/countries-110m.json";

/*
 * The world map behind note origins: Natural Earth countries at 1:110m on an Equal Earth projection.
 * The plain land is a static file, public/world.svg, written by `bun scripts/world-map.ts`;
 * pages draw only the tinted countries and dots over it, with this same projection.
 */
export const MAP_W = 1000, MAP_H = 470;

const topo = world as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
export const countries = (feature(topo, topo.objects.countries) as FeatureCollection<Geometry, { name: string }>).features
  .filter((f) => f.id !== "010"); // Antarctica takes space and grows nothing we list

export const projection = geoEqualEarth().fitSize([MAP_W, MAP_H], { type: "FeatureCollection", features: countries });
export const mapPath = geoPath(projection).digits(1);

/** A country's outline as an SVG path, by ISO 3166 numeric code. */
const byId = new Map(countries.map((f) => [String(f.id), f]));
export const countryPath = (id: string) => {
  const f = byId.get(id);
  return f ? mapPath(f as Feature) : null;
};

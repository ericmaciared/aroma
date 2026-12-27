const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", eacute: "é", egrave: "è", rsquo: "’", reg: "®" };
export const decode = (s) => s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (all, e) => {
  if (e[0] !== "#") return ENTITIES[e.toLowerCase()] ?? all;
  return String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1)));
});
export const text = (html) => decode(html.replace(/<[^>]+>/g, " ")).replace(/[\u200b\u00ad]/g, "").replace(/\s+/g, " ").trim();
export const first = (rx, s) => { const m = s.match(rx); return m ? text(m[1]) : null; };
export const locs = (xml) => [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) => decode(m[1]));

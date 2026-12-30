// The steps behind /add-brand (.claude/skills/add-brand/SKILL.md). Claude does the reading and judging; this does the
// parts that must be exact: which pages may be read, whether a fact is really on its page, pictures, and the file to load.
// It never writes to the database. Everything for a brand is in catalogue/<brand>/, which git ignores.
//   bun scripts/catalogue/brand.mjs check    <brand> [https://site] [terms url...]   may we read it? robots.txt and what its terms say
//   bun scripts/catalogue/brand.mjs on-site  <brand>                   perfumes of this house the site already has
//   bun scripts/catalogue/brand.mjs find     <brand> [collection url...]   every perfume in its sitemaps, and what was skipped and why
//   bun scripts/catalogue/brand.mjs links    <brand> <url> [pattern]   the links on a page or in a sitemap
//   bun scripts/catalogue/brand.mjs read     <brand> <url...> [--browser]   facts, words and pictures of pages
//   bun scripts/catalogue/brand.mjs pictures <brand>                   downloads and sizes the pictures in profiles.json
//   bun scripts/catalogue/brand.mjs review   <brand>                   checks profiles.json and writes review.html
//   bun scripts/catalogue/brand.mjs finish   <brand> <slug,slug|all|none> [--ours]   writes catalogue.json with the approved ones, and the brand's memory
//   bun scripts/catalogue/brand.mjs update   <brand> [--browser]       what's new, changed and gone since the last run
//   bun scripts/catalogue/brand.mjs gone     <brand> <slug,slug>       marks perfumes the person wants hidden, for the next finish
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { createBrowser } from "./browser.mjs";
import { estimate, houseLevel } from "./estimate.mjs";
import { addTo, COLUMNS, fromSite, onSiteAs } from "./existing.mjs";
import { createReader, Refused, sourceOf, USER_AGENT } from "./fetch.mjs";
import { pickSitemaps, productOf, sortProducts, unexplained } from "./find.mjs";
import { decode, first, locs, text } from "./html.mjs";
import { marketStatus } from "./market.mjs";
import { checkProfile, pageSays, slugOf, toRecord } from "./profile.mjs";
import { reviewPage } from "./review-page.mjs";
import { slug } from "./slugs.mjs";
import { mayRead, SOURCES } from "./sources.mjs";
import { plain } from "./standardize.mjs";
import { markOf, toReview, whatChanged } from "./update.mjs";

const args = process.argv.slice(2).filter((a) => !["--browser", "--ours"].includes(a)), inBrowser = process.argv.includes("--browser");
const [step, brand, ...rest] = args;
const STEPS = { check, "on-site": onSite, find, links, read, pictures, review, finish, update, gone };
if (!STEPS[step] || !brand) { console.error(`usage: bun scripts/catalogue/brand.mjs <${Object.keys(STEPS).join("|")}> <brand> ...`); process.exit(1); }

const dir = path.join("catalogue", slug(brand)), file = (name) => path.join(dir, name);
fs.mkdirSync(file("pages"), { recursive: true });
const load = (name) => JSON.parse(fs.readFileSync(file(name), "utf8"));
const optional = (name, other) => (fs.existsSync(file(name)) ? load(name) : other);
const pageFile = (url) => file(`pages/${crypto.createHash("md5").update(url).digest("hex")}.html`);
const pageOf = (url) => (url && fs.existsSync(pageFile(url)) ? fs.readFileSync(pageFile(url), "utf8") : null);
// What the last run learned, in git, so any computer can go on from it.
const memoryFile = new URL(`./brands/${slug(brand)}.json`, import.meta.url), memory = () => (fs.existsSync(memoryFile) ? JSON.parse(fs.readFileSync(memoryFile, "utf8")) : null);
const known = Object.entries(SOURCES).find(([name]) => plain(name) === plain(brand));

try { await STEPS[step](); } catch (e) {
  if (!(e instanceof Refused)) throw e;
  console.error(`STOP: ${e.message}. Don't try another way in.`);
  process.exit(2);
}

async function check() {
  if (known) {
    const [name, s] = known;
    console.log(mayRead(s) ? `${name}: ${s.host} may be read (${s.access})` : `STOP: ${name} can't be covered from its own site. ${s.host} is closed: ${s.why}`);
    if (!mayRead(s)) process.exit(2);
    return;
  }
  if (!rest[0]) return console.log(`${brand} isn't in sources.mjs. Find its own site, then run: check "${brand}" https://site`);
  const { origin, host } = new URL(rest[0]);
  const get = createReader(file("cache"), { also: { [host]: { access: "checking" } } });
  const robots = await fetch(`${origin}/robots.txt`, { headers: { "User-Agent": USER_AGENT } }).then((r) => (r.ok ? r.text() : "")).catch(() => "");
  // A site that turns AI assistants away means us, whatever name our reader uses.
  const ai = robots.split(/\n(?=\s*user-agent)/i).filter((g) => /user-agent:\s*(claude|anthropic)/i.test(g) && /^\s*disallow:\s*\/\s*$/im.test(g));
  if (ai.length) throw new Refused(`${host} turns AI assistants away in robots.txt`);
  const home = await get(`${origin}/`);
  const legal = [...new Set([...rest.slice(1),
    // Shopify shops keep their terms here, even when the page they link to draws its own with scripts.
    ...(/cdn\.shopify\.com|\/cdn\/shop\//.test(home) ? [`${origin}/policies/terms-of-service`] : []),
    ...[...home.matchAll(/href=["']([^"'#]+)["']/g)].map((m) => decode(m[1])).filter((u) => /terms|legal|condition(?!er)|mention|cgu|cgv|notice/i.test(u)).map((u) => new URL(u, origin).href)])].filter((u) => new URL(u).host === host).slice(0, 6);
  console.log(`robots.txt: the home page may be read\nTerms pages found: ${legal.length || "none, so search for them and give their address after the site"}`);
  for (const url of legal) {
    const html = (await get(url).catch((e) => { console.log(`${url}: ${e.message}`); return ""; })) ?? "";
    // Some sites keep their terms in the page's scripts, so those are searched too.
    const words = text(html.replace(/\\+u003c/gi, "<").replace(/\\+u003e/gi, ">").replace(/\\+[nr]/g, " ").replace(/<style[\s\S]*?<\/style>/g, " "));
    const about = [...new Set(words.split(/(?<=[.;])\s+/))].filter((s) => s.length < 700 && !/[{}]|\\"/.test(s) && /robot|scrap|crawl|spider|automat|data.?min|extract|harvest|artificial|machine learning|non.?commercial|personal use|intellectual property|forbidden|reproduc|usage privé|copie/i.test(s));
    console.log(`\n${url} (${words.length} characters)\n${about.map((s) => `  - ${s.slice(0, 500)}`).join("\n") || "  nothing about automated reading or copying"}`);
  }
  console.log(`\nDecide with guidelines.md, then add ${brand} to scripts/catalogue/sources.mjs as open, personal or closed.`);
}

async function onSite() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) { console.error("No NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local, so the site's perfumes can't be compared."); process.exit(1); }
  const get = async (q) => { const r = await fetch(`${url}/rest/v1/${q}`, { headers: { apikey: key } }); if (!r.ok) throw new Error(`${q}: HTTP ${r.status}`); return r.json(); };
  const houses = (await get("houses?select=id,slug,name&limit=1000")).filter((h) => h.slug === slug(brand) || plain(h.name).includes(plain(brand)));
  const list = houses.length ? await get(`perfumes?select=${COLUMNS}&house_id=in.(${houses.map((h) => h.id)})&order=name&limit=1000`) : [];
  fs.writeFileSync(file("on-site.json"), JSON.stringify(list, null, 1));
  console.log(houses.length ? `The site spells it: ${houses.map((h) => h.name).join(", ")}` : `The site has no house like ${brand}`);
  for (const p of list) console.log(`  ${p.slug}  ${p.name}, ${p.concentration ?? "strength unknown"}`);
}

function reader() { return createReader(file("cache")); }

async function find(get = reader(), pages = rest) {
  const rest = pages, origin = `https://${known?.[1].host ?? new URL(rest[0]).host}`;
  const robots = await get(`${origin}/robots.txt`).catch(() => null);
  let maps = [...(robots ?? "").matchAll(/^\s*sitemap:\s*(\S+)/gim)].map((m) => m[1]), urls = [];
  if (!maps.length) maps = [`${origin}/sitemap.xml`];
  const read = [];
  for (let depth = 0; maps.length && depth < 3; depth++) {
    const inside = [];
    for (const map of pickSitemaps(maps)) {
      const xml = await get(map).catch((e) => { if (e instanceof Refused) throw e; return null; });
      if (!xml) { console.log(`couldn't read ${map}`); continue; }
      read.push(map);
      if (/<sitemapindex/.test(xml)) inside.push(...locs(xml)); else urls.push(...locs(xml));
    }
    maps = inside;
  }
  const listed = [];
  for (const url of rest) listed.push(...[...((await get(url)) ?? "").replace(/\\+\//g, "/").matchAll(/(?:href=["']|["'\\])((?:https?:\/\/[^"'#\\\s]+)?\/[^"'#\\\s?]+)/g)].map((m) => { try { return new URL(decode(m[1]), url).href; } catch { return null; } }).filter((u) => u && new URL(u).host === new URL(url).host));
  const products = new Set(urls.map(productOf)), shown = listed.filter((u) => products.has(productOf(u)));
  const found = { ...sortProducts(urls, shown), collections: rest, sitemaps: read.length };
  fs.writeFileSync(file("found.json"), JSON.stringify(found, null, 1));
  console.log(`Read ${read.length} sitemaps with ${new Set(urls).size} addresses:\n${read.map((u) => `  ${u}`).join("\n")}`);
  console.log(`\nPERFUMES, ${found.perfumes.length}. Each needs a profile, or its reason in left-out.json:`);
  for (const s of found.perfumes) console.log(`  ${s.scent}${rest.length && !s.listed ? "   (not on the collection pages, so check for sold out)" : ""}   ${s.urls[0]}`);
  console.log(`\nUNSURE, ${found.unsure.length}. Their names don't settle it. Each needs a profile or a reason too:\n  ${found.unsure.map((s) => s.scent).join(", ") || "none"}`);
  console.log(`\nSKIPPED, ${found.skipped.length}. All are in ${file("found.json")}:`);
  for (const [why, list] of Map.groupBy(found.skipped, (k) => k.why)) console.log(`  ${why}: ${list.length}, such as ${list.slice(0, 4).map((k) => `${k.name} ("${k.word}")`).join(", ")}`);
}

async function links() {
  const [url, pattern] = rest, body = await reader()(url), rx = pattern ? new RegExp(pattern, "i") : /./;
  const found = /<(urlset|sitemapindex)/.test(body ?? "") ? locs(body) : [...(body ?? "").matchAll(/href=["']([^"'#]+)["']/g)].map((m) => { try { return new URL(decode(m[1]), url).href; } catch { return ""; } });
  console.log([...new Set(found)].filter((u) => u && rx.test(u)).join("\n") || "no links match");
}

/** The products a page describes for search engines, without the reviews: a buyer's guess at a note isn't a fact. */
function products(json) {
  let data; try { data = JSON.parse(json); } catch { return []; }
  return [data].flat().flatMap((d) => d?.["@graph"] ?? d).filter((d) => /Product/.test(d?.["@type"])).map((d) => {
    const facts = Object.entries(d).filter(([k]) => k !== "review" && k !== "aggregateRating");
    return JSON.stringify(Object.fromEntries(facts)).replace(/\s+/g, " ").slice(0, 2500);
  });
}

async function read() {
  const get = reader(), browse = inBrowser ? createBrowser(file("cache"), get) : null;
  try {
    for (const url of rest) {
      const html = await (browse ? browse(url) : get(url));
      console.log(`\n===== ${url}`);
      if (!html) { console.log("this page doesn't exist"); continue; }
      fs.writeFileSync(pageFile(url), html);
      const data = [...html.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/g)].flatMap((m) => products(m[1]));
      const start = html.search(/<h1[\s>]/), body = (start < 0 ? html : html.slice(start)).replace(/<(script|style|svg|noscript|header|footer|nav)\b[\s\S]*?<\/\1>/g, " ");
      const shown = [...decode(html.replace(/\\\//g, "/")).matchAll(/(?:https?:)?\/\/[^\s"'<>\\),]+?\.(?:png|jpe?g|webp)(?:\?[^\s"'<>\\),]*)?/gi)].map((m) => m[0].replace(/^\/\//, "https://"));
      for (const d of data) shown.unshift(...[JSON.parse(d.length < 2500 ? d : "{}").image].flat().map((i) => i?.url ?? i).filter((u) => typeof u === "string" && u.startsWith("http")));
      const byFile = new Map(shown.map((u) => [new URL(u).pathname.replace(/[_-]\d+x\d*(_crop_\w+)?(?=\.\w+$)/, ""), u]));
      console.log(`title: ${first(/<title[^>]*>([\s\S]*?)<\/title>/, html)}\ndescription: ${decode(html.match(/<meta[^>]*name="description"[^>]*content="([^"]*)"/)?.[1] ?? "")}`);
      for (const d of data) console.log(`data: ${d}`);
      console.log(`words: ${text(body).slice(0, 4000)}\npictures:\n${[...byFile.values()].slice(0, 25).map((u) => `  ${u}`).join("\n")}`);
    }
  } finally { await browse?.close(); }
}

async function pictures() {
  const { default: sharp } = await import("sharp");
  const list = load("profiles.json"), get = reader();
  const fresh = fs.mkdtempSync(path.join(os.tmpdir(), "bottles-"));
  for (const sub of ["images/original", "images/webp"]) fs.mkdirSync(file(sub), { recursive: true });
  for (const p of list) {
    if (!p.picture?.url) continue;
    const id = slugOf(p), original = file(`images/original/${id}.png`), from = `${original}.url`;
    try {
      if (!fs.existsSync(original) || !fs.existsSync(from) || fs.readFileSync(from, "utf8") !== p.picture.url) {
        fs.writeFileSync(original, await sharp(await get.picture(p.picture.url)).png().toBuffer());
        fs.writeFileSync(from, p.picture.url);
        fs.rmSync(file(`images/webp/${id}.webp`), { force: true });
        delete p.picture.ok; delete p.picture.issues;   // a new picture needs a new look
      }
      ({ width: p.picture.width, height: p.picture.height } = await sharp(original).metadata());
      if (!fs.existsSync(file(`images/webp/${id}.webp`))) fs.copyFileSync(original, path.join(fresh, `${id}.png`));
    } catch (e) { console.error(`${p.name}: ${e.message}`); }
  }
  if (fs.readdirSync(fresh).length) execFileSync("python3", [new URL("../normalize-bottles.py", import.meta.url).pathname, fresh, file("images/webp")], { stdio: ["ignore", "ignore", "inherit"] });
  fs.rmSync(fresh, { recursive: true });
  fs.writeFileSync(file("profiles.json"), JSON.stringify(list, null, 1));
  console.log(`${list.filter((p) => fs.existsSync(file(`images/webp/${slugOf(p)}.webp`))).length} of ${list.length} bottles ready in ${file("images/webp")}`);
}

/** The house's size, with only the facts its pages really state. */
function houseFacts() {
  const facts = optional("house.json", {});
  for (const [k, f] of Object.entries(facts)) {
    const page = pageOf(f.url), says = (words) => !!page && pageSays(page, words);
    // Either the page states the number, or it lists them and we count: `list` holds the names.
    if (f.list) f.value = new Set(f.list.filter(says)).size;
    if (f.list ? f.value : says(f.said) && String(f.said).replace(/\D/g, "").includes(String(f.value))) continue;
     console.log(`house.json: ${k} isn't on the page it names, so it's not used`); delete facts[k];
  }
  return facts;
}
function checked() {
  const list = load("profiles.json"), rows = optional("on-site.json", null), found = optional("found.json", null), house = houseFacts();
  const mine = list.map((p) => onSiteAs(rows ?? [], slugOf(p), p)), ids = list.map((p, i) => mine[i]?.slug ?? slugOf(p));
  return list.map((p, i) => {
    const result = checkProfile(p, pageOf);
    if (ids.indexOf(ids[i]) !== i) result.blocks.push("another profile has the same address");
    for (const f of [p.sold, p.concentration, p.year, p.gender, ...(p.perfumers ?? []), ...(p.notes ?? [])]) if (f?.url && !mayRead(sourceOf(new URL(f.url).host) ?? { access: "closed" })) result.blocks.push(`${f.url}: not a source we may use`);
    if (p.picture?.url && !fs.existsSync(file(`images/webp/${ids[i]}.webp`))) result.blocks.push("picture: no cut-out");
    const context = { house, found: [...(found?.perfumes ?? []), ...(found?.unsure ?? [])].find((s) => s.urls.some((u) => p.sold?.url && productOf(u) === productOf(p.sold.url))) };
    const record = () => ({ ...toRecord(p, context), slug: ids[i], image: { ...toRecord(p, context).image, webp_720x900: `images/webp/${slugOf(p)}.webp` } });
    // A gap that only keeps a new perfume off the site, such as a picture, doesn't matter for one that's there already.
    const news = mine[i] && !result.blocks.length ? addTo(mine[i], record(), { ours: process.argv.includes("--ours") }) : null;
    return { p, slug: ids[i], ...result, onSite: rows ? !!mine[i] : null, est: estimate(p, context), record, news };
  });
}

function review() {
  const changes = optional("update.json", null), last = memory(), list = load("profiles.json"), only = changes && last ? new Set(toReview(list, last, changes)) : null;
  // After an update, only what's new or changed needs a look. `checked` keeps the order of profiles.json.
  const every = checked(), all = only ? every.filter((_, i) => only.has(list[i])) : every, leftOut = optional("left-out.json", {}), missing = unexplained(optional("found.json", null), every.map((r) => r.p), leftOut).map((s) => s.scent);
  fs.writeFileSync(file("review.html"), reviewPage(brand, all, { missing, leftOut, changes }));
  for (const r of all) console.log(`${r.blocks.length ? "HELD " : "READY"} ${r.slug}${r.onSite ? " (already on the site)" : ""}${[...r.blocks.map((b) => `\n      needs: ${b}`), ...r.look.map((l) => `\n      look:  ${l}`), ...(r.news?.added ?? []).map((l) => `\n      new:   ${l}`), ...(r.news?.differs ?? []).map((l) => `\n      differs: ${l}`)].join("")}`);
  if (missing.length) console.log(`\nFOUND BUT NOT EXPLAINED, ${missing.length}: ${missing.join(", ")}. Write a profile for each, or its reason in left-out.json.`);
  if (!fs.existsSync(file("found.json"))) console.log("Run find first, so nothing the brand sells is missed.");
  console.log(`\nHouse size: ${houseLevel(houseFacts())} of 5${fs.existsSync(file("house.json")) ? "" : ". There's no house.json, so popularity is not known unless a best-seller list names the perfume"}`);
  console.log(`\n${all.filter((r) => !r.blocks.length).length} ready, ${all.filter((r) => r.blocks.length).length} held back. Open ${path.resolve(file("review.html"))}`);
  if (all.some((r) => r.onSite === null)) console.log("Not compared with the site yet: run on-site first.");
}

function finish() {
  const all = checked(), wanted = rest[0] === "all" ? null : rest[0] === "none" ? [] : rest[0]?.split(",").map((s) => s.trim());
  if (!rest[0]) throw new Error("say which perfumes were approved: their slugs, all, or none");
  if (all.some((r) => r.onSite === null)) throw new Error("run on-site first, so nothing already on the site is replaced by accident");
  for (const s of wanted ?? []) if (!all.some((r) => r.slug === s)) throw new Error(`no profile ${s}`);
  // One already on the site only gets what it lacks. --ours, with its name, also takes our facts where the two differ.
  if (process.argv.includes("--ours") && !wanted) throw new Error("--ours needs the perfumes named, not all");
  const hide = load("on-site.json").filter((r) => marketStatus(r) === "gone");
  const chosen = all.filter((r) => marketStatus(r) !== "gone" && (wanted ? wanted.includes(r.slug) : !r.blocks.length && (!r.onSite || r.news.added.length)));
  const held = chosen.filter((r) => r.blocks.length);
  if (held.length) throw new Error(`not ready: ${held.map((r) => `${r.slug} (${r.blocks.join("; ")})`).join(", ")}`);
  remember();
  if (!chosen.length && !hide.length) return console.log("Nothing to put on the site.");
  fs.writeFileSync(file("catalogue.json"), JSON.stringify([...chosen.map((r) => r.news?.record ?? r.record()), ...hide.map(fromSite)], null, 1));
  if (hide.length) console.log(`${hide.length} to take off the site, unless someone has them on a shelf, liked or reviewed them: ${hide.map((r) => r.name).join(", ")}`);
  console.log(`${chosen.length} perfumes in ${file("catalogue.json")}${chosen.some((r) => r.onSite) ? `, ${chosen.filter((r) => r.onSite).length} of them updates of perfumes on the site` : ""}. To put them on the site, run in your own terminal:\n`);
  console.log(`SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... bun scripts/load-catalogue.mjs ${file("catalogue.json")} ${dir}`);
}

/** Saves what this run learned. Only the facts, the words that prove them, and why something was left out. */
function remember() {
  const profiles = load("profiles.json"), found = optional("found.json", {}), marks = {};
  for (const { sold: { url } } of profiles) { const mark = pageOf(url) && markOf(pageOf(url)); if (mark) marks[url] = mark; }
  fs.mkdirSync(new URL("./brands/", import.meta.url), { recursive: true });
  const { brand: name, collections } = memory() ?? {};
  fs.writeFileSync(memoryFile, `${JSON.stringify({ brand: name ?? brand, last_run: new Date().toISOString().slice(0, 10), collections: found.collections ?? collections ?? [], left_out: optional("left-out.json", {}), house: optional("house.json", {}), marks, profiles }, null, 1)}\n`);
  fs.rmSync(file("update.json"), { force: true });
  console.log(`Remembered ${profiles.length} perfumes in ${path.relative(process.cwd(), memoryFile.pathname)}. Commit that file, so the next update can start from it.`);
}

async function update() {
  const last = memory();
  if (!last) { console.error(`${brand} has no earlier run to compare with. Add it in full first.`); process.exit(1); }
  // Start from the last run, whatever this computer has.
  for (const [name, value] of [["profiles.json", last.profiles], ["left-out.json", last.left_out], ["house.json", last.house]]) fs.writeFileSync(file(name), JSON.stringify(value, null, 1));
  fs.rmSync(file("update.json"), { force: true });
  await onSite();
  const get = createReader(file("cache"), { maxAgeDays: 0.5 }), browse = inBrowser ? createBrowser(file("cache"), get) : null, pages = new Map();
  await find(get, last.collections);
  const cited = new Set();
  JSON.stringify([last.profiles, last.house], (k, v) => { if ((k === "url" || k === "page") && typeof v === "string" && !/\.(png|jpe?g|webp)(\?|$)|\/assets\//i.test(v)) cited.add(v); return v; });
  try {
    for (const url of cited) {
      if (!mayRead(sourceOf(new URL(url).host) ?? { access: "closed" })) continue;
      try {
        const html = (await (browse ? browse(url) : get(url))) ?? null;
        pages.set(url, html);
        if (html) fs.writeFileSync(pageFile(url), html);
      } catch (e) { if (e instanceof Refused) throw e; console.log(`couldn't read ${url}: ${e.message}`); }
    }
  } finally { await browse?.close(); }
  if (!load("found.json").sitemaps) console.log("No sitemap could be read, so new perfumes may be missing.");
  const changes = whatChanged(last, load("found.json"), pages);
  fs.writeFileSync(file("update.json"), JSON.stringify(changes, null, 1));
  const lines = (list, f) => list.map((x) => `  ${f(x)}`).join("\n") || "  none";
  console.log(`\n===== ${brand} since ${last.last_run}`);
  console.log(`NEW, ${changes.new.length}. Each needs a profile, or its reason in left-out.json:\n${lines(changes.new, (n) => `${n.scent}${n.sure ? "" : " (unsure)"}   ${n.url}`)}`);
  console.log(`CHANGED, ${changes.changed.length}. Read the page again and correct the profile:\n${lines(changes.changed, (c) => `${c.name}: ${c.why}   ${c.url}`)}`);
  console.log(`GONE, ${changes.gone.length}. Ask the person about each, and hide nothing yourself:\n${lines(changes.gone, (g) => `${g.name}: ${g.why}   ${g.url}`)}`);
  if (changes.suspicious) console.log("So many at once usually means the site changed its addresses. Find the new ones before calling any of them gone.");
  if (changes.unread.length) console.log(`NOT READ, ${changes.unread.length}, so nothing is known about them:\n${lines(changes.unread, (u) => u.name)}`);
  console.log(`The same as last time: ${changes.same}`);
}

/** Only for perfumes the person said to hide. finish then writes them out, and the loader takes them off. */
function gone() {
  const slugs = rest[0]?.split(",").map((s) => s.trim()) ?? [], rows = load("on-site.json"), at = new URL("./market.json", import.meta.url), market = JSON.parse(fs.readFileSync(at, "utf8"));
  if (!slugs.length) throw new Error("say which perfumes to hide: their slugs");
  for (const s of slugs) if (!rows.some((r) => r.slug === s)) throw new Error(`${s} isn't on the site`);
  const source = `${slug(brand)}-site`;
  for (const list of Object.values(market.sold)) for (const s of slugs) if (list.includes(s)) list.splice(list.indexOf(s), 1);
  market.gone[source] = [...new Set([...(market.gone[source] ?? []), ...slugs])];
  market.sources[source] = { name: `${brand}'s own site, which no longer has them (${new Date().toISOString().slice(0, 10)})`, url: `https://${known?.[1].host}` };
  fs.writeFileSync(at, `${JSON.stringify(market, null, 1)}\n`);
  console.log(`${slugs.length} marked as gone in market.json. Run finish to write the file that takes them off the site.`);
}

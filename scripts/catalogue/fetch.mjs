// A polite, cached reader: names itself, obeys robots.txt, spaces out requests per site, and stops
// at a refusal or a bot check instead of trying another way in.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { SOURCES, mayRead } from "./sources.mjs";

export const USER_AGENT = "AromaCatalogueBot/1.0";
const BOT_NAME = USER_AGENT.split("/")[0].toLowerCase();

// The rules of the group that names us, or else of "*". Longest matching rule wins; Allow wins a tie.
export function parseRobots(text) {
  const groups = [];
  let group = null, inAgents = false;
  for (const raw of text.split(/\r?\n/)) {
    const m = raw.replace(/#.*/, "").match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/);
    if (!m) continue;
    const key = m[1].toLowerCase(), value = m[2];
    if (key === "user-agent") {
      if (!inAgents) groups.push(group = { agents: [], rules: [], delay: 0 });
      group.agents.push(value.toLowerCase());
      inAgents = true;
      continue;
    }
    inAgents = false;
    if (!group) continue;
    if ((key === "allow" || key === "disallow") && value) group.rules.push({ allow: key === "allow", path: value });
    if (key === "crawl-delay") group.delay = Number(value) || 0;
  }
  const named = groups.filter((g) => g.agents.some((a) => a !== "*" && a && BOT_NAME.includes(a)));
  const mine = named.length ? named : groups.filter((g) => g.agents.includes("*"));
  return { rules: mine.flatMap((g) => g.rules), delay: Math.max(0, ...mine.map((g) => g.delay)) };
}

export function allowed(robots, target) {
  let best = { length: -1, allow: true };
  for (const { allow, path: p } of robots.rules) {
    const rx = new RegExp("^" + p.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\$(?!$)/g, "\\$"));
    if (rx.test(target) && (p.length > best.length || (p.length === best.length && allow))) best = { length: p.length, allow };
  }
  return best.allow;
}

/** The source a host belongs to. */
export const sourceOf = (host) => Object.values(SOURCES).find((s) => s.host === host || s.hosts?.includes(host));

export class Refused extends Error {}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** `also`: hosts to read that aren't in sources.mjs, as { host: source }. brand.mjs uses it to look at a new brand's rules. */
export function createReader(cacheDir, { delay = 3000, maxAgeDays = 30, also = {} } = {}) {
  fs.mkdirSync(cacheDir, { recursive: true });
  const robots = new Map(), nextAt = new Map(), stopped = new Map();

  async function request(url, wait, raw = false) {
    const { host } = new URL(url);
    for (let attempt = 0; ; attempt++) {
      const at = Math.max(Date.now(), nextAt.get(host) ?? 0);
      nextAt.set(host, at + wait);
      await sleep(at - Date.now());
      let res;
      try {
        res = await fetch(url, { headers: { "User-Agent": USER_AGENT, "Accept-Language": "en" }, signal: AbortSignal.timeout(40000) });
      } catch (e) {
        if (attempt >= 2) throw e;
        await sleep(5000 * (attempt + 1));
        continue;
      }
      if (res.status >= 500 && attempt < 2) { await sleep(5000 * (attempt + 1)); continue; }
      return { status: res.status, url: res.url, type: res.headers.get("content-type") ?? "", body: raw ? Buffer.from(await res.arrayBuffer()) : await res.text() };
    }
  }

  async function rulesFor(origin) {
    if (!robots.has(origin)) robots.set(origin, request(`${origin}/robots.txt`, delay).then((r) => {
      if (r.status === 404 || r.status === 410) return { rules: [], delay: 0 };   // no robots.txt: no rules
      if (r.status !== 200) throw new Refused(`${origin} refused robots.txt (${r.status})`);
      return parseRobots(r.body);
    }));
    return robots.get(origin);
  }

  function check(host) {
    const source = sourceOf(host) ?? also[host];
    if (!source) throw new Refused(`${host} is not in sources.mjs`);
    if (!mayRead(source)) throw new Refused(`${host} is closed: ${source.why}`);
    if (stopped.has(host)) throw new Refused(stopped.get(host));
  }
  async function rulesAllow(url) {
    const { origin, pathname, search } = new URL(url);
    const rules = await rulesFor(origin);
    if (!allowed(rules, pathname + search)) throw new Refused(`robots.txt disallows ${url}`);
    return rules;
  }

  // The page's text, or null when it doesn't exist. Throws Refused when the site says no.
  async function read(url) {
    const { host } = new URL(url);
    check(host);
    const file = path.join(cacheDir, crypto.createHash("md5").update(url).digest("hex") + ".txt");
    if (fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < maxAgeDays * 864e5) return fs.readFileSync(file, "utf8");

    const rules = await rulesAllow(url);
    const res = await request(url, Math.max(delay, rules.delay * 1000));
    if (res.status === 404 || res.status === 410) return null;
    if (res.status === 401 || res.status === 403 || res.status === 429 || /<title>Just a moment/i.test(res.body.slice(0, 3000))) {
      stopped.set(host, `${host} refused automated reading (${res.status})`);
      throw new Refused(stopped.get(host));
    }
    if (res.status !== 200) throw new Error(`${url}: HTTP ${res.status}`);
    fs.writeFileSync(file, res.body);
    return res.body;
  }
  /** Throws Refused unless this page may be read. For browser.mjs, which opens the page itself. */
  read.check = async (url) => { check(new URL(url).host); await rulesAllow(url); };
  /** A picture shown on a page we may read. Its host is often a shared image service, so only that host's robots.txt is asked. */
  read.picture = async (url) => {
    const { host } = new URL(url);
    if (stopped.has(host)) throw new Refused(stopped.get(host));
    if (sourceOf(host)) check(host);
    const rules = await rulesAllow(url);
    const res = await request(url, Math.max(delay, rules.delay * 1000), true);
    if ([401, 403, 429].includes(res.status)) { stopped.set(host, `${host} refused automated reading (${res.status})`); throw new Refused(stopped.get(host)); }
    if (res.status !== 200 || !res.type.startsWith("image/")) throw new Error(`${url}: no picture (HTTP ${res.status}, ${res.type})`);
    return res.body;
  };
  return read;
}

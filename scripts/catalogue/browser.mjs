// Reads pages that are empty until their scripts run, by opening them in a browser as a visitor would.
// It gives itself the same name, waits, cache and robots.txt rules as fetch.mjs, and stops at a refusal.
// Needs Playwright (`bunx playwright install chromium`), which only these sites use, so it isn't a dependency of the app.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createRequire } from "node:module";
import { Refused, sourceOf, USER_AGENT } from "./fetch.mjs";

const SKIP = /\/reviews|\/metrics|\/cart|\.(png|jpe?g|webp|svg|woff2?)$/;

async function launch() {
  let playwright;
  try { playwright = createRequire(import.meta.url)("playwright"); }
  catch { throw new Refused("this site needs a browser: install Playwright to read it"); }
  const browser = await playwright.chromium.launch();
  const context = await browser.newContext({ userAgent: USER_AGENT });
  return { browser, context };
}

/** browse(url, answer): opens the page and gives the text of the site's own response whose address matches `answer`, or without one the drawn page. */
export function createBrowser(cacheDir, read, { delay = 3000, maxAgeDays = 30 } = {}) {
  let started = null, refused = null, last = 0;

  async function browse(url, answer) {
    if (refused) throw new Refused(refused);
    const file = path.join(cacheDir, crypto.createHash("md5").update(`browser ${answer ? "" : "page "}${url}`).digest("hex") + ".txt");
    if (fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < maxAgeDays * 864e5) return fs.readFileSync(file, "utf8");
    await read.check(url);
    const { host } = new URL(url), source = sourceOf(host);
    const { context } = await (started ??= launch());
    await new Promise((r) => setTimeout(r, Math.max(0, last + delay - Date.now())));
    const page = await context.newPage();
    try {
      // Only the site's own addresses, without pictures and reviews: less work for it and for us.
      await page.route("**", (route) => {
        const u = new URL(route.request().url());
        return sourceOf(u.host) === source && !SKIP.test(u.pathname) ? route.continue() : route.abort();
      });
      page.on("response", (r) => {
        if ([401, 403, 429].includes(r.status()) && sourceOf(new URL(r.url()).host) === source) refused = `${host} refused automated reading (${r.status()})`;
      });
      if (!answer) {
        const opened = await page.goto(url, { waitUntil: "load", timeout: 40000 });
        await page.waitForTimeout(3000);
        if (refused) throw new Refused(refused);
        if (opened.status() !== 200) throw new Error(`${url}: HTTP ${opened.status()}`);
        const drawn = await page.content();
        if (/<title>Just a moment/i.test(drawn.slice(0, 3000))) throw new Refused(refused = `${host} shows a bot check`);
        fs.writeFileSync(file, drawn);
        return drawn;
      }
      const waiting = page.waitForResponse((r) => answer.test(r.url()) && r.request().method() === "GET", { timeout: 40000 });
      waiting.catch(() => {});
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 40000 });
      const response = await waiting.catch((e) => { throw refused ? new Refused(refused) : e; });
      if (refused) throw new Refused(refused);
      if (response.status() !== 200) throw new Error(`${url}: HTTP ${response.status()}`);
      const body = await response.text();
      fs.writeFileSync(file, body);
      return body;
    } finally {
      last = Date.now();
      await page.close();
    }
  }
  browse.close = async () => { if (started) await (await started.catch(() => null))?.browser.close(); };
  return browse;
}

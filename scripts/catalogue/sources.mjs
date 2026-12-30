// Every source the catalogue pipeline knows, and whether it may be read automatically.
// Checked on 2026-12-27 against each site's robots.txt and terms.
//   open      nothing found against automated reading
//   personal  copies are limited to personal, non-commercial use
//   closed    the site bans automated collection, or refuses automated visitors
// `hosts` are the other addresses a site serves its own pages from. fetch.mjs refuses "closed" sources. If a site gives written permission, record it as
// `permission: "who, when, for what"` and it opens. Never get around a block instead.
export const SOURCES = {
  "Diptyque": { host: "diptyqueparis.com", access: "open", reader: "diptyque" },
  "Maison Crivelli": { host: "maisoncrivelli.com", access: "open", reader: "crivelli" },
  "L'Artisan Parfumeur": { host: "api.artisanparfumeur.com", access: "personal", reader: "artisan" },
  "Creed": { host: "www.creedfragrance.com", access: "personal", reader: "creed" },
  // Its terms allow personal use through the site's own pages, so browser.mjs opens those instead of calling its API.
  "Penhaligon's": { host: "www.penhaligons.com", hosts: ["api.penhaligons.com", "dynamic-assets.penhaligons.com"], access: "personal", reader: "penhaligons" },
  "Le Labo": { host: "www.lelabofragrances.com", access: "closed", why: "terms ban robots and scraping" },
  "Tom Ford": { host: "www.tomfordbeauty.com", access: "closed", why: "terms ban robots and scraping" },
  "Byredo": { host: "www.byredo.com", access: "closed", why: "robots.txt asks every automated tool to stay out" },
  "Yves Saint Laurent": { host: "www.yslbeautyus.com", access: "closed", why: "bot check" },
  "Giorgio Armani": { host: "www.armanibeauty.com", access: "closed", why: "bot check" },
  "Chanel": { host: "www.chanel.com", access: "closed", why: "refuses automated visitors" },
  "Dior": { host: "www.dior.com", access: "closed", why: "refuses automated visitors" },
  "Guerlain": { host: "www.guerlain.com", access: "closed", why: "refuses automated visitors" },
  "Jo Malone": { host: "www.jomalone.com", access: "closed", why: "refuses automated visitors" },
  "Maison Francis Kurkdjian": { host: "www.franciskurkdjian.com", access: "closed", why: "refuses automated visitors" },
  "Hermès": { host: "www.hermes.com", access: "closed", why: "refused automated visitors when last tried (2026-12-19)" },
  "Jean Paul Gaultier": { host: "www.jeanpaulgaultier.com", hosts: ["api.jeanpaulgaultier.com"], access: "open", reader: "gaultier" },
  "Hiram Green": { host: "hiramgreen.com", access: "personal" },
  "Rituals": { host: "www.rituals.com", access: "personal" },
  // Shops (shops.mjs).
  "Les Senteurs": { host: "www.lessenteurs.com", access: "open" },
  "Libertine": { host: "www.libertineparfumerie.com.au", access: "personal" },
  "The Perfume Shop": { host: "www.theperfumeshop.com", access: "closed", why: "refuses automated visitors" },
  "Aedes": { host: "aedes.com", access: "closed", why: "terms ban scraping" },
  "Escentual": { host: "escentual.com", access: "closed", why: "terms ban robots" },
  "Nose": { host: "noseparis.com", access: "closed", why: "terms ask for written permission to extract content" },
  // A perfume reference site (reference.mjs). It allows reuse with a visible credit and a link to the page, and no commercial use without consent.
  "Osmetheca": { host: "osmetheca.be", access: "personal", credit: true },
  // A decant shop. Its site is closed to us, but it publishes its perfume facts as a file under CC BY 4.0, which scento.mjs reads.
  "Scento": { host: "www.scento.com", access: "closed", why: "terms ban crawling and rebuilding its catalogue; use its open dataset (scento.mjs)", credit: true },
  // Community sites. Fragrantica only ever comes in as a file (--import), never by reading its pages.
  "parfumo": { host: "www.parfumo.com", access: "personal" },
  "fragrantica": { host: "www.fragrantica.com", access: "closed", why: "terms ban scraping, datasets and competing products without a licence" },
};

export const mayRead = (source) => source.access !== "closed" || !!source.permission;

#!/usr/bin/env node
/**
 * Tele2 store fetcher.
 *
 * Strategy:
 *   1. Try https://www.tele2.se/butiker, parse __NEXT_DATA__ JSON, walk to find
 *      a list of stores. Log the discovered shape.
 *   2. Fallback: parse the public sitemap.xml to enumerate /butiker/<slug>
 *      pages, fetch each (rate-limited), pull the JSON-LD Store/LocalBusiness
 *      entries, and normalize.
 *   3. On any network failure: keep the existing data/stores.json untouched
 *      and exit cleanly.
 */

import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");
const OUT_PATH = path.join(ROOT, "data", "stores.json");

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
  "Accept-Language": "sv-SE,sv;q=0.9,en;q=0.8",
  Accept: "text/html,application/xhtml+xml",
};

const BASE = "https://www.tele2.se";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchText(url) {
  const res = await fetch(url, { headers: HEADERS, redirect: "follow" });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText} for ${url}`);
  }
  return await res.text();
}

function extractNextData(html) {
  const m = html.match(
    /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/,
  );
  if (!m) return null;
  try {
    return JSON.parse(m[1]);
  } catch (e) {
    console.warn("Failed to parse __NEXT_DATA__ JSON:", e.message);
    return null;
  }
}

function describeShape(value, depth = 0, maxDepth = 4) {
  if (depth > maxDepth) return "...";
  if (value === null) return "null";
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]";
    return `[${describeShape(value[0], depth + 1, maxDepth)} x${value.length}]`;
  }
  if (typeof value === "object") {
    const keys = Object.keys(value).slice(0, 8);
    return `{${keys.join(", ")}${Object.keys(value).length > keys.length ? ", ..." : ""}}`;
  }
  return typeof value;
}

/**
 * Walk an arbitrary object graph looking for arrays whose elements look like
 * a "store" (have name + lat/lng or address + city, etc.).
 */
function findStoreArrays(node, pathArr = [], hits = []) {
  if (!node || typeof node !== "object") return hits;
  if (Array.isArray(node)) {
    if (
      node.length > 2 &&
      node.every(
        (item) =>
          item &&
          typeof item === "object" &&
          (item.name || item.title || item.storeName) &&
          (item.lat ||
            item.latitude ||
            item.geo ||
            item.location ||
            item.address ||
            item.city),
      )
    ) {
      hits.push({ path: pathArr.join("."), sample: node[0], count: node.length });
    }
    node.forEach((v, i) => findStoreArrays(v, [...pathArr, `[${i}]`], hits));
    return hits;
  }
  for (const [k, v] of Object.entries(node)) {
    findStoreArrays(v, [...pathArr, k], hits);
  }
  return hits;
}

function slugify(s) {
  return String(s)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizeStore(raw, fallbackSlug) {
  const lat =
    Number(raw.lat) ||
    Number(raw.latitude) ||
    Number(raw?.geo?.latitude) ||
    Number(raw?.location?.lat);
  const lng =
    Number(raw.lng) ||
    Number(raw.lon) ||
    Number(raw.longitude) ||
    Number(raw?.geo?.longitude) ||
    Number(raw?.location?.lng);

  const street =
    raw?.address?.streetAddress ||
    raw?.address?.street ||
    raw?.streetAddress ||
    raw?.street ||
    "";
  const postalCode =
    raw?.address?.postalCode ||
    raw?.postalCode ||
    raw?.zip ||
    "";
  const city =
    raw?.address?.addressLocality ||
    raw?.address?.city ||
    raw?.city ||
    raw?.addressLocality ||
    "";

  const name = raw.name || raw.title || raw.storeName || "";
  const slug = raw.slug || fallbackSlug || slugify(name);

  let hours;
  if (Array.isArray(raw.openingHoursSpecification)) {
    hours = raw.openingHoursSpecification.map((h) => ({
      day: Array.isArray(h.dayOfWeek) ? h.dayOfWeek.join(", ") : String(h.dayOfWeek || ""),
      opens: h.opens || "",
      closes: h.closes || "",
    }));
  } else if (Array.isArray(raw.hours)) {
    hours = raw.hours;
  }

  return {
    id: slug,
    name,
    slug,
    address: { street, postalCode, city },
    lat,
    lng,
    phone: raw.telephone || raw.phone || undefined,
    hours,
    url: raw.url || `${BASE}/butiker/${slug}`,
  };
}

async function tryNextData() {
  console.log("[1/2] Fetching", `${BASE}/butiker`);
  const html = await fetchText(`${BASE}/butiker`);
  const data = extractNextData(html);
  if (!data) {
    console.warn("No __NEXT_DATA__ found in /butiker — moving on.");
    return null;
  }
  console.log("Found __NEXT_DATA__. pageProps shape:");
  console.log(describeShape(data?.props?.pageProps));
  const hits = findStoreArrays(data.props?.pageProps ?? data);
  if (!hits.length) {
    console.warn("No store-shaped arrays detected in __NEXT_DATA__.");
    return null;
  }
  console.log(`Detected ${hits.length} candidate store array(s):`);
  for (const h of hits) {
    console.log(` - at ${h.path} (${h.count} items) sample keys:`, describeShape(h.sample));
  }
  hits.sort((a, b) => b.count - a.count);
  const best = hits[0];
  const stores = best.sample && Array.isArray(best.sample) ? best.sample : null;
  // Re-walk to grab the actual array via the path we recorded — easier: re-detect.
  const arr = (function pluck(o, p) {
    if (!p) return o;
    const parts = p
      .split(".")
      .filter(Boolean)
      .map((s) => (s.startsWith("[") ? Number(s.slice(1, -1)) : s));
    let cur = o;
    for (const part of parts) {
      if (cur == null) return null;
      cur = cur[part];
    }
    return cur;
  })(data.props?.pageProps, best.path);
  if (!Array.isArray(arr)) return stores;
  return arr.map((s) => normalizeStore(s));
}

function extractJsonLd(html) {
  const blocks = [];
  const re = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) {
    try {
      const parsed = JSON.parse(m[1].trim());
      blocks.push(parsed);
    } catch {
      /* ignore malformed */
    }
  }
  return blocks;
}

function findStoreLd(blocks) {
  const flatten = (b) => (Array.isArray(b) ? b : b?.["@graph"] ? b["@graph"] : [b]);
  const items = blocks.flatMap(flatten);
  return items.find((it) => {
    const t = it?.["@type"];
    if (!t) return false;
    const types = Array.isArray(t) ? t : [t];
    return types.some((x) => /Store|LocalBusiness/i.test(String(x)));
  });
}

async function trySitemap() {
  console.log("[2/2] Falling back to sitemap.xml");
  const xml = await fetchText(`${BASE}/sitemap.xml`);
  const urls = Array.from(
    xml.matchAll(/<loc>\s*(https?:\/\/www\.tele2\.se\/butiker\/[^<\s]+)\s*<\/loc>/g),
  ).map((m) => m[1].trim());
  console.log(`Found ${urls.length} /butiker/<slug> URLs in sitemap.`);
  if (!urls.length) return null;

  const out = [];
  let i = 0;
  for (const url of urls) {
    i++;
    try {
      const html = await fetchText(url);
      const blocks = extractJsonLd(html);
      const ld = findStoreLd(blocks);
      if (ld) {
        const slug = url.split("/").filter(Boolean).pop();
        const store = normalizeStore({ ...ld, url }, slug);
        if (Number.isFinite(store.lat) && Number.isFinite(store.lng)) {
          out.push(store);
        }
      }
    } catch (e) {
      console.warn(`  skip ${url}: ${e.message}`);
    }
    // ~3 req/sec
    await sleep(330);
    if (i % 25 === 0) console.log(`  …${i}/${urls.length}`);
  }
  return out;
}

async function main() {
  let stores = null;
  try {
    stores = await tryNextData();
  } catch (e) {
    console.warn("Primary fetch failed:", e.message);
  }
  if (!stores || !stores.length) {
    try {
      stores = await trySitemap();
    } catch (e) {
      console.warn("Sitemap fallback failed:", e.message);
    }
  }
  if (!stores || !stores.length) {
    const seedExists = existsSync(OUT_PATH);
    console.error(
      "tele2.se unreachable from this network — keeping existing data/stores.json" +
        (seedExists ? "" : " (warning: no seed file present!)"),
    );
    process.exit(0);
  }
  // Filter out junk and keep tidy.
  stores = stores.filter(
    (s) => s.name && Number.isFinite(s.lat) && Number.isFinite(s.lng),
  );
  console.log(`Writing ${stores.length} stores to data/stores.json`);
  await writeFile(OUT_PATH, JSON.stringify(stores, null, 2) + "\n");
}

main().catch((e) => {
  console.error("Fatal:", e);
  process.exit(1);
});

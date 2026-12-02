// Estimation du prix de revente sur Vinted à partir des annonces comparables
// visibles sur la page catalogue publique. File d'attente + cache pour rester
// très modéré dans le nombre de requêtes.
import { config } from './config.js';
import { fetchText, sleep } from './http.js';

const cache = new Map(); // query -> { at, stats, error }
const pending = new Map(); // query -> Promise
const queue = [];
let running = false;
const cookieJar = new Map();
let cookieAt = 0;

const percentile = (sorted, p) => {
  if (!sorted.length) return null;
  const i = (sorted.length - 1) * p;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
};

export function parseVintedCatalog(html) {
  const re = /data-testid="product-item-id-(\d+)--price-text"[^>]*>([^<]+)</g;
  const titleRe = /data-testid="product-item-id-(\d+)--description-title"[^>]*>([^<]*)</g;
  const titles = new Map();
  for (const m of html.matchAll(titleRe)) titles.set(m[1], m[2]);
  const items = [];
  const seen = new Set();
  for (const m of html.matchAll(re)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    // "1 234,50 €" → 1234.5
    const price = Number(m[2].replace(/[^\d,.]/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'));
    if (price > 0) items.push({ id: m[1], price, title: titles.get(m[1]) || '' });
  }
  return items;
}

export function computeStats(items) {
  // On écarte les prix aberrants (accessoires, dustbags, faux à 20 €…) via l'écart interquartile.
  const prices = items.map((i) => i.price).sort((a, b) => a - b);
  if (!prices.length) return { count: 0 };
  const q1 = percentile(prices, 0.25);
  const q3 = percentile(prices, 0.75);
  const iqr = q3 - q1;
  const kept = prices.filter((p) => p >= q1 - 1.5 * iqr && p <= q3 + 1.5 * iqr);
  const r = (x) => Math.round(x * 100) / 100;
  return {
    count: kept.length,
    rawCount: prices.length,
    min: r(kept[0]),
    p25: r(percentile(kept, 0.25)),
    median: r(percentile(kept, 0.5)),
    p75: r(percentile(kept, 0.75)),
    max: r(kept[kept.length - 1]),
  };
}

async function ensureCookies() {
  if (Date.now() - cookieAt < 30 * 60 * 1000 && cookieJar.size) return;
  cookieJar.clear();
  await fetchText(`https://${config.vinted.domain}/`, { cookieJar, headers: { 'Accept-Language': 'fr-FR,fr;q=0.9' } });
  cookieAt = Date.now();
}

async function fetchStats(query) {
  await ensureCookies();
  const url = `https://${config.vinted.domain}/catalog?search_text=${encodeURIComponent(query)}&order=relevance`;
  const html = await fetchText(url, { cookieJar, headers: { 'Accept-Language': 'fr-FR,fr;q=0.9' } });
  const items = parseVintedCatalog(html);
  return { ...computeStats(items), searchUrl: url, sample: items.slice(0, 6) };
}

async function worker() {
  if (running) return;
  running = true;
  while (queue.length) {
    const { query, resolve } = queue.shift();
    try {
      const stats = await fetchStats(query);
      cache.set(query, { at: Date.now(), stats });
      resolve(stats);
    } catch (e) {
      console.warn(`[vinted] "${query}" : ${e.message}`);
      if (e.status === 403 || e.status === 429) cookieAt = 0; // on renouvelle la session
      cache.set(query, { at: Date.now(), stats: null, error: e.message });
      resolve(null);
    }
    pending.delete(query);
    await sleep(config.vinted.minDelayMs);
  }
  running = false;
}

export function getCachedStats(query) {
  const c = cache.get(query);
  if (!c) return undefined;
  const ttl = c.stats ? config.vinted.cacheHours * 3600e3 : 10 * 60e3; // on réessaie les échecs après 10 min
  if (Date.now() - c.at > ttl) return undefined;
  return c.stats;
}

// Renvoie les statistiques (depuis le cache ou après passage dans la file).
export function getVintedStats(query, { priority = false } = {}) {
  const cached = getCachedStats(query);
  if (cached !== undefined) return Promise.resolve(cached);
  if (pending.has(query)) return pending.get(query);
  const p = new Promise((resolve) => {
    const job = { query, resolve };
    priority ? queue.unshift(job) : queue.push(job);
  });
  pending.set(query, p);
  worker();
  return p;
}

export const vintedQueueLength = () => queue.length;

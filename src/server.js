import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config, BRANDS, enabledBrandIds } from './config.js';
import { startFxLoop, getRate, jpyToEur } from './fx.js';
import { analyzeTitle } from './extract.js';
import { SIZE_OPTIONS } from './size.js';
import { landedCost, resalePotential } from './pricing.js';
import { getVintedStats, getCachedStats, vintedQueueLength } from './vinted.js';
import { searchYahoo } from './sources/yahoo.js';
import { searchRakuma } from './sources/rakuma.js';
import { sleep } from './http.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const SOURCES = [
  { id: 'yahoo', label: 'Yahoo Auctions', search: searchYahoo },
  { id: 'rakuma', label: 'Rakuma', search: searchRakuma },
];

// ---------- Stockage en mémoire ----------
const items = new Map(); // id -> item enrichi
const clients = new Set(); // flux SSE ouverts
const status = { startedAt: new Date().toISOString(), lastCycleAt: null, cycles: 0, errors: {} };

function broadcast(event, payload) {
  const msg = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of clients) res.write(msg);
}

function enrich(raw, brandId) {
  const a = analyzeTitle(raw.title, brandId);
  const cost = landedCost({ priceJpy: raw.priceJpy, shippingIncluded: raw.shippingIncluded, dutyType: a.dutyType });
  const item = {
    ...raw,
    ...a,
    priceEur: jpyToEur(raw.priceJpy),
    cost,
    firstSeenAt: new Date().toISOString(),
    vinted: null,
    resale: null,
  };
  attachVinted(item, getCachedStats(item.vintedQuery));
  return item;
}

function attachVinted(item, stats) {
  if (stats === undefined) return;
  item.vinted = stats;
  item.resale = resalePotential(item.cost.totalEur, stats);
  // Enchère sans « achat immédiat » : le prix actuel n'est pas le prix final.
  if (item.resale && item.saleType === 'Enchère' && !item.buyNowJpy) item.resale.provisional = true;
}

function trim() {
  if (items.size <= config.maxItems) return;
  const sorted = [...items.values()].sort((a, b) => a.firstSeenAt.localeCompare(b.firstSeenAt));
  for (const it of sorted.slice(0, items.size - config.maxItems)) items.delete(it.id);
}

async function analyzeVinted(item, priority = false) {
  if (!item.vintedQuery) return item;
  const stats = await getVintedStats(item.vintedQuery, { priority });
  // Toutes les annonces partageant la même requête profitent du résultat.
  for (const it of items.values()) {
    if (it.vintedQuery === item.vintedQuery && it.vinted == null) {
      attachVinted(it, stats);
      broadcast('update', it);
    }
  }
  attachVinted(item, stats);
  return item;
}

// ---------- Boucle de veille ----------
let firstCycle = true;

async function pollOnce() {
  const brandIds = enabledBrandIds();
  for (const brandId of brandIds) {
    const brand = BRANDS.find((b) => b.id === brandId);
    for (const src of SOURCES) {
      for (const q of brand.queries) {
        const key = `${src.id}:${brandId}`;
        try {
          const results = await src.search(q);
          let fresh = 0;
          for (const raw of results) {
            if (items.has(raw.id)) {
              // Mise à jour du prix (enchères qui montent).
              const existing = items.get(raw.id);
              if (existing.priceJpy !== raw.priceJpy) {
                Object.assign(existing, enrich({ ...raw }, brandId), { firstSeenAt: existing.firstSeenAt });
                broadcast('update', existing);
              }
              continue;
            }
            const item = enrich(raw, brandId);
            item.isNew = !firstCycle;
            items.set(item.id, item);
            fresh++;
            broadcast('item', item);
            if (config.vinted.autoAnalyze && item.vinted == null) analyzeVinted(item);
          }
          delete status.errors[key];
          if (fresh) console.log(`[${src.id}] ${brand.name} : ${fresh} nouvelle(s) annonce(s)`);
        } catch (e) {
          status.errors[key] = `${new Date().toISOString()} ${e.message}`;
          console.warn(`[${src.id}] ${brand.name} : ${e.message}`);
        }
        await sleep(config.requestDelayMs);
      }
    }
  }
  firstCycle = false;
  trim();
  status.cycles++;
  status.lastCycleAt = new Date().toISOString();
  broadcast('status', publicStatus());
}

async function loop() {
  for (;;) {
    const t0 = Date.now();
    try {
      await pollOnce();
    } catch (e) {
      console.error('[veille]', e);
    }
    const wait = Math.max(5000, config.pollIntervalSec * 1000 - (Date.now() - t0));
    await sleep(wait);
  }
}

function publicStatus() {
  return {
    ...status,
    items: items.size,
    clients: clients.size,
    fx: getRate(),
    vintedQueue: vintedQueueLength(),
    sources: SOURCES.map((s) => ({ id: s.id, label: s.label })),
    brands: BRANDS.filter((b) => enabledBrandIds().includes(b.id)).map((b) => ({ id: b.id, name: b.name })),
    costs: config.costs,
    sizeOptions: SIZE_OPTIONS,
  };
}

// ---------- API HTTP ----------
const app = express();
app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('/api/status', (_req, res) => res.json(publicStatus()));

app.get('/api/items', (req, res) => {
  let list = [...items.values()];
  const { brand, source, maxEur, minMargin, q } = req.query;
  if (brand) list = list.filter((i) => i.brandId === brand);
  if (source) list = list.filter((i) => i.source === source);
  if (maxEur) list = list.filter((i) => i.cost.totalEur <= Number(maxEur));
  if (minMargin) list = list.filter((i) => i.resale && i.resale.marginPct >= Number(minMargin));
  if (q) {
    const s = String(q).toLowerCase();
    list = list.filter((i) => `${i.title} ${i.model ?? ''} ${i.category ?? ''}`.toLowerCase().includes(s));
  }
  list.sort((a, b) => b.firstSeenAt.localeCompare(a.firstSeenAt));
  res.json(list.slice(0, Number(req.query.limit) || 500));
});

// Analyse Vinted à la demande (prioritaire dans la file).
app.post('/api/items/:id/vinted', async (req, res) => {
  const item = items.get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Annonce inconnue' });
  await analyzeVinted(item, true);
  broadcast('update', item);
  res.json(item);
});

// Estimation Vinted libre (ex : "Louis Vuitton Speedy 30").
app.get('/api/vinted', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.status(400).json({ error: 'Paramètre q manquant' });
  res.json({ query: q, stats: await getVintedStats(q, { priority: true }) });
});

// Flux temps réel (Server-Sent Events).
app.get('/api/stream', (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
  res.flushHeaders();
  res.write(`event: status\ndata: ${JSON.stringify(publicStatus())}\n\n`);
  clients.add(res);
  const ping = setInterval(() => res.write(': ping\n\n'), 25000);
  req.on('close', () => {
    clearInterval(ping);
    clients.delete(res);
  });
});

app.listen(config.port, () => {
  console.log(`Scrapper luxe Japon → http://localhost:${config.port}`);
  startFxLoop();
  if (process.env.NO_POLL !== '1') loop();
});

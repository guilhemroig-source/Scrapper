// Configuration centrale. Tout est surchargeable par variables d'environnement.

const num = (name, def) => {
  const v = process.env[name];
  return v === undefined || v === '' ? def : Number(v);
};

export const config = {
  port: num('PORT', 3000),

  // Intervalle entre deux tours de veille (secondes). Chaque tour interroge
  // toutes les marques sur toutes les sources, avec une pause entre requêtes.
  pollIntervalSec: num('POLL_INTERVAL_SEC', 90),
  requestDelayMs: num('REQUEST_DELAY_MS', 1500),

  // Nombre max d'annonces gardées en mémoire.
  maxItems: num('MAX_ITEMS', 3000),

  // Taux de repli si l'API de change ne répond pas (1 JPY = x EUR).
  fallbackJpyEur: num('FALLBACK_JPY_EUR', 0.0058),

  // Estimation du coût réel livré en France.
  costs: {
    proxyFeeEur: num('PROXY_FEE_EUR', 5),            // frais d'intermédiaire (Buyee, Zenmarket…)
    domesticShippingJpy: num('DOMESTIC_SHIPPING_JPY', 800), // livraison vendeur → entrepôt si non incluse
    intlShippingEur: num('INTL_SHIPPING_EUR', 30),   // Japon → France (EMS / DHL)
    vatRate: num('VAT_RATE', 0.20),                  // TVA import France
    customsThresholdEur: num('CUSTOMS_THRESHOLD_EUR', 150),
    dutyRateBags: num('DUTY_RATE_BAGS', 0.03),       // maroquinerie (approx.)
    dutyRateClothing: num('DUTY_RATE_CLOTHING', 0.12),
    dutyRateOther: num('DUTY_RATE_OTHER', 0.04),
  },

  // Vinted
  vinted: {
    domain: process.env.VINTED_DOMAIN || 'www.vinted.fr',
    cacheHours: num('VINTED_CACHE_HOURS', 6),
    minDelayMs: num('VINTED_MIN_DELAY_MS', 4000),
    autoAnalyze: (process.env.VINTED_AUTO ?? 'true') !== 'false',
  },
};

// Marques surveillées : nom affiché + requêtes utilisées sur les sites japonais.
// Les vendeurs japonais écrivent surtout en katakana, d'où les deux formes.
export const BRANDS = [
  { id: 'louis-vuitton', name: 'Louis Vuitton', queries: ['ルイヴィトン'], aliases: ['louis vuitton', 'vuitton', 'ルイヴィトン', 'ヴィトン', 'lv'] },
  { id: 'hermes', name: 'Hermès', queries: ['エルメス'], aliases: ['hermes', 'hermès', 'エルメス'] },
  { id: 'chanel', name: 'Chanel', queries: ['シャネル'], aliases: ['chanel', 'シャネル'] },
  { id: 'gucci', name: 'Gucci', queries: ['グッチ'], aliases: ['gucci', 'グッチ'] },
  { id: 'prada', name: 'Prada', queries: ['プラダ'], aliases: ['prada', 'プラダ'] },
  { id: 'dior', name: 'Dior', queries: ['ディオール'], aliases: ['dior', 'ディオール', 'クリスチャンディオール'] },
  { id: 'celine', name: 'Celine', queries: ['セリーヌ'], aliases: ['celine', 'céline', 'セリーヌ'] },
  { id: 'fendi', name: 'Fendi', queries: ['フェンディ'], aliases: ['fendi', 'フェンディ'] },
  { id: 'bottega-veneta', name: 'Bottega Veneta', queries: ['ボッテガヴェネタ'], aliases: ['bottega veneta', 'bottega', 'ボッテガ'] },
  { id: 'saint-laurent', name: 'Saint Laurent', queries: ['サンローラン'], aliases: ['saint laurent', 'ysl', 'yves saint laurent', 'サンローラン'] },
  { id: 'loewe', name: 'Loewe', queries: ['ロエベ'], aliases: ['loewe', 'ロエベ'] },
  { id: 'miu-miu', name: 'Miu Miu', queries: ['ミュウミュウ'], aliases: ['miu miu', 'miumiu', 'ミュウミュウ'] },
  { id: 'balenciaga', name: 'Balenciaga', queries: ['バレンシアガ'], aliases: ['balenciaga', 'バレンシアガ'] },
  { id: 'goyard', name: 'Goyard', queries: ['ゴヤール'], aliases: ['goyard', 'ゴヤール'] },
  // Pas d'alias « polo » / « ポロ » seul : il correspondrait à n'importe quelle ポロシャツ (polo).
  { id: 'carhartt', name: 'Carhartt', queries: ['カーハート'], aliases: ['carhartt', 'カーハート', 'カーハード'] },
  { id: 'ralph-lauren', name: 'Ralph Lauren', queries: ['ラルフローレン'], aliases: ['ralph lauren', 'ralphlauren', 'ラルフローレン', 'ラルフ・ローレン', 'rrl'] },
];

export const enabledBrandIds = () => {
  const raw = process.env.BRANDS;
  if (!raw) return BRANDS.map((b) => b.id);
  const wanted = raw.split(',').map((s) => s.trim().toLowerCase());
  return BRANDS.filter((b) => wanted.includes(b.id)).map((b) => b.id);
};

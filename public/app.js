const state = { items: new Map(), status: null };
const $ = (id) => document.getElementById(id);
const fmtEur = (n) => (n == null ? '—' : n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }));
const fmtJpy = (n) => '¥' + Number(n).toLocaleString('fr-FR');

function timeAgo(iso) {
  if (!iso) return '';
  const s = (Date.now() - new Date(iso)) / 1000;
  if (s < 60) return "à l'instant";
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  return `il y a ${Math.floor(s / 86400)} j`;
}

function verdictClass(r) {
  if (!r) return '';
  if (r.marginPct >= 50) return 'v-great';
  if (r.marginPct >= 25) return 'v-good';
  if (r.marginPct >= 0) return 'v-warn';
  return 'v-bad';
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function renderVinted(box, it) {
  box.replaceChildren();
  if (!it.vintedQuery) {
    box.append(el('span', '', it.noEstimateReason || 'Pas d’estimation Vinted.'));
    return;
  }
  if (it.vinted === null || it.vinted === undefined) {
    if (it._loading) {
      box.append(el('span', '', `Analyse Vinted « ${it.vintedQuery} »…`));
      return;
    }
    const b = el('button', '', 'Estimer la revente sur Vinted');
    b.onclick = () => analyze(it.id);
    box.append(b);
    return;
  }
  if (!it.vinted.count) {
    box.append(el('span', '', `Aucune annonce comparable sur Vinted pour « ${it.vintedQuery} ».`));
    return;
  }
  const r = it.resale;
  const row1 = el('div', 'vrow');
  row1.append(el('span', `verdict ${r.provisional ? '' : verdictClass(r)}`, r.provisional ? 'Enchère en cours' : r.verdict));
  row1.append(el('span', `margin ${verdictClass(r)}`, `${r.marginEur >= 0 ? '+' : ''}${fmtEur(r.marginEur)} (${r.marginPct} %)`));
  const row2 = el('div', 'vrow');
  row2.append(el('span', '', `Revente médiane ${fmtEur(r.targetPriceEur)}`));
  row2.append(el('span', '', `rapide ${fmtEur(r.quickSalePriceEur)}`));
  const row3 = el('div', 'vrow');
  const a = el('a', '', `${it.vinted.count} annonces « ${it.vintedQuery} »`);
  a.href = it.vinted.searchUrl;
  a.target = '_blank';
  a.rel = 'noopener';
  row3.append(a, el('span', '', `liquidité ${r.liquidity} · fiabilité ${it.confidence}`));
  box.append(row1, row2, row3);
  if (r.provisional)
    box.append(el('div', 'note', `Marge calculée sur l’enchère actuelle. Prix max conseillé ≈ ${fmtJpy(maxBidJpy(it))}.`));
}

// Enchère max pour garder ~25 % de marge : on inverse la formule du coût réel
// (TVA 20 % + droits ~3 % appliqués à l'article et à la livraison).
function maxBidJpy(it) {
  const tax = 1.2 * 1.03;
  const budget = it.resale.targetPriceEur / 1.25 - it.cost.proxyFeeEur - it.cost.shippingEur * tax;
  const rate = state.status?.fx.jpyEur || 0.0058;
  return Math.max(0, Math.round(budget / tax / rate / 100) * 100);
}

function card(it) {
  const node = $('cardTpl').content.firstElementChild.cloneNode(true);
  node.dataset.id = it.id;
  node.classList.add('appear');
  node.addEventListener('animationend', () => node.classList.remove('appear'), { once: true });
  fillCard(node, it);
  return node;
}

function fillCard(node, it) {
  node.classList.toggle('is-new', !!it.isNew && Date.now() - new Date(it.firstSeenAt) < 15 * 60e3);
  const a = node.querySelector('.img');
  a.href = it.url;
  node.querySelector('img').src = it.image || '';
  node.querySelector('.src').textContent = `${it.sourceLabel} · ${it.saleType}${it.bids ? ` (${it.bids} enchères)` : ''}`;
  node.querySelector('.brandName').textContent = it.brand || '—';
  node.querySelector('.time').textContent = timeAgo(it.listedAt || it.firstSeenAt);
  const t = node.querySelector('.title');
  t.textContent = it.title;
  t.title = it.title;
  const tags = node.querySelector('.tags');
  tags.replaceChildren();
  for (const w of it.warnings || []) tags.append(el('span', 'tag warn', `⚠ ${w}`));
  if (it.model) tags.append(el('span', 'tag model', it.model));
  if (it.material) tags.append(el('span', 'tag', it.material));
  if (it.category) tags.append(el('span', 'tag', it.category));
  if (it.size?.label) tags.append(el('span', 'tag size', `Taille ${it.size.label}`));
  if (it.condition) tags.append(el('span', 'tag', it.condition));
  if (it.endTime) tags.append(el('span', 'tag', `fin ${new Date(it.endTime).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}`));
  node.querySelector('.eur').textContent = fmtEur(it.priceEur);
  node.querySelector('.jpy').textContent = fmtJpy(it.priceJpy);
  const c = it.cost;
  const cost = node.querySelector('.cost');
  cost.innerHTML = '';
  cost.append('Coût réel ', el('b', '', fmtEur(c.totalEur)));
  cost.title =
    `Article ${fmtEur(c.itemEur)}\nIntermédiaire ${fmtEur(c.proxyFeeEur)}\nLivraison ${fmtEur(c.shippingEur)}\n` +
    `Douane ${fmtEur(c.dutyEur)}\nTVA ${fmtEur(c.vatEur)}`;
  renderVinted(node.querySelector('.vinted'), it);
}

function filtered() {
  const q = $('q').value.trim().toLowerCase();
  const brand = $('brand').value;
  const source = $('source').value;
  const maxEur = Number($('maxEur').value) || Infinity;
  const minMargin = $('verdict').value === '' ? null : Number($('verdict').value);
  const sizeType = $('sizeType').value;
  const size = $('size').value;
  // Tolérance : ±1 pouce pour les pantalons, ±0,5 pointure pour les chaussures.
  const sizeOk = (i) => {
    if (!sizeType) return true;
    if (i.size?.group !== sizeType) return false;
    if (!size) return true;
    if (i.size.norm == null) return false;
    if (sizeType === 'hauts') return i.size.norm === size;
    return Math.abs(i.size.norm - Number(size)) <= (sizeType === 'pantalons' ? 1 : 0.5);
  };
  let list = [...state.items.values()].filter(
    (i) =>
      (!brand || i.brandId === brand) &&
      sizeOk(i) &&
      (!source || i.source === source) &&
      i.cost.totalEur <= maxEur &&
      (minMargin == null || (i.resale && !i.resale.provisional && i.resale.marginPct >= minMargin)) &&
      (!q || `${i.title} ${i.model ?? ''} ${i.category ?? ''} ${i.brand ?? ''}`.toLowerCase().includes(q)),
  );
  const sort = $('sort').value;
  // Les enchères en cours (prix provisoire) passent après les prix fermes.
  const m = (i) => (i.resale && !i.resale.provisional ? i.resale.marginEur : -Infinity);
  const mp = (i) => (i.resale && !i.resale.provisional ? i.resale.marginPct : -Infinity);
  if (sort === 'margin') list.sort((a, b) => m(b) - m(a));
  else if (sort === 'marginPct') list.sort((a, b) => mp(b) - mp(a));
  else if (sort === 'priceAsc') list.sort((a, b) => a.cost.totalEur - b.cost.totalEur);
  else list.sort((a, b) => b.firstSeenAt.localeCompare(a.firstSeenAt) || (b.listedAt || '').localeCompare(a.listedAt || ''));
  return list.slice(0, 300);
}

let renderTimer = null;
function scheduleRender() {
  clearTimeout(renderTimer);
  renderTimer = setTimeout(render, 150);
}

// Met à jour une carte déjà affichée, sans toucher à l'ordre de la grille.
function updateCard(id) {
  const node = $('grid').querySelector(`[data-id="${CSS.escape(id)}"]`);
  const it = state.items.get(id);
  if (node && it) fillCard(node, it);
}

// Les nouvelles annonces ne sont pas insérées d'office (la page sauterait) :
// elles attendent derrière le bouton « N nouvelles annonces ».
let pendingNew = 0;
function showPending() {
  const b = $('newBanner');
  b.textContent = `↑ ${pendingNew} nouvelle${pendingNew > 1 ? 's' : ''} annonce${pendingNew > 1 ? 's' : ''} · afficher`;
  b.hidden = pendingNew === 0;
}

let statsTimer = null;
function scheduleStats() {
  if (!statsTimer) statsTimer = setTimeout(() => ((statsTimer = null), renderStats()), 1000);
}

function render() {
  pendingNew = 0;
  showPending();
  const list = filtered();
  const grid = $('grid');
  const existing = new Map([...grid.children].map((n) => [n.dataset.id, n]));
  const frag = document.createDocumentFragment();
  for (const it of list) {
    const n = existing.get(it.id);
    if (n) {
      fillCard(n, it);
      frag.append(n);
    } else frag.append(card(it));
  }
  grid.replaceChildren(frag);
  $('empty').style.display = list.length ? 'none' : 'block';
  if (state.items.size && !list.length) $('empty').textContent = 'Aucune annonce ne correspond aux filtres.';
  renderStats();
}

function renderStats() {
  const s = state.status;
  const all = [...state.items.values()];
  const analysed = all.filter((i) => i.resale);
  const good = analysed.filter((i) => !i.resale.provisional && i.resale.marginPct >= 25).length;
  const parts = [
    ['Annonces', all.length],
    ['Analysées Vinted', analysed.length],
    ['Bonnes affaires (≥ 25 %)', good],
  ];
  if (s) {
    parts.push(['1 € =', `¥${(1 / s.fx.jpyEur).toFixed(1)} (${s.fx.source})`]);
    parts.push(['Dernier tour', s.lastCycleAt ? timeAgo(s.lastCycleAt) : 'en cours…']);
    if (s.vintedQueue) parts.push(['File Vinted', s.vintedQueue]);
  }
  $('stats').replaceChildren(
    ...parts.map(([k, v]) => {
      const span = el('span', '', `${k} `);
      span.append(el('b', '', String(v)));
      return span;
    }),
  );
}

async function analyze(id) {
  const it = state.items.get(id);
  if (!it) return;
  it._loading = true;
  updateCard(id);
  try {
    const res = await fetch(`/api/items/${encodeURIComponent(id)}/vinted`, { method: 'POST' });
    if (res.ok) upsert(await res.json());
  } finally {
    state.items.get(id)._loading = false;
    updateCard(id);
  }
}

function upsert(it) {
  const prev = state.items.get(it.id);
  state.items.set(it.id, prev ? { ...prev, ...it } : it);
}

function notify(it) {
  if (!$('notif').checked || Notification.permission !== 'granted') return;
  if (!it.resale || it.resale.provisional || it.resale.marginPct < 25) return;
  const n = new Notification(`${it.brand} · ${fmtEur(it.cost.totalEur)} → ${fmtEur(it.resale.targetPriceEur)}`, {
    body: `${it.resale.verdict} (+${it.resale.marginPct} %) — ${it.title}`,
    icon: it.image,
  });
  n.onclick = () => window.open(it.url, '_blank');
}

$('notif').addEventListener('change', (e) => {
  if (e.target.checked && Notification.permission !== 'granted') Notification.requestPermission();
});

function fillSelects(status) {
  const b = $('brand');
  const s = $('source');
  if (b.options.length === 1) for (const x of status.brands) b.add(new Option(x.name, x.id));
  if (s.options.length === 1) for (const x of status.sources) s.add(new Option(x.label, x.id));
}

function connect() {
  const es = new EventSource('/api/stream');
  es.onopen = () => {
    $('dot').classList.add('on');
    $('liveText').textContent = 'En direct';
  };
  es.onerror = () => {
    $('dot').classList.remove('on');
    $('liveText').textContent = 'Reconnexion…';
  };
  es.addEventListener('status', (e) => {
    state.status = JSON.parse(e.data);
    fillSelects(state.status);
    renderStats();
  });
  es.addEventListener('item', (e) => {
    const it = JSON.parse(e.data);
    const known = state.items.has(it.id);
    upsert(it);
    if (known) updateCard(it.id);
    else if (!$('grid').children.length) scheduleRender(); // page encore vide : on affiche directement
    else {
      pendingNew++;
      showPending();
    }
    scheduleStats();
  });
  es.addEventListener('update', (e) => {
    const it = JSON.parse(e.data);
    const before = state.items.get(it.id);
    upsert(it);
    if (it.isNew && !before?.resale && it.resale) notify(it);
    updateCard(it.id);
    scheduleStats();
  });
}

function fillSizeOptions() {
  const type = $('sizeType').value;
  const sel = $('size');
  sel.replaceChildren(new Option('Toutes tailles', ''));
  sel.disabled = !type;
  const opts = state.status?.sizeOptions?.[type] || [];
  const fmt = { hauts: (v) => v, pantalons: (v) => `W${v}`, chaussures: (v) => `EU ${String(v).replace('.', ',')}` }[type];
  for (const v of opts) sel.add(new Option(fmt(v), v));
}
$('sizeType').addEventListener('input', fillSizeOptions);

for (const id of ['q', 'brand', 'source', 'sizeType', 'size', 'maxEur', 'verdict', 'sort']) $(id).addEventListener('input', scheduleRender);
setInterval(renderStats, 30000);
$('newBanner').addEventListener('click', () => {
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

(async () => {
  const res = await fetch('/api/items?limit=1000');
  for (const it of await res.json()) upsert(it);
  render();
  connect();
})();

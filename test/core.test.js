import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeTitle } from '../src/extract.js';
import { parseVintedCatalog, computeStats } from '../src/vinted.js';
import { landedCost, resalePotential } from '../src/pricing.js';

test('détecte marque, modèle et toile depuis un titre japonais', () => {
  const a = analyzeTitle('ルイヴィトン モノグラム スピーディ30 ハンドバッグ M41526', null);
  assert.equal(a.brand, 'Louis Vuitton');
  assert.equal(a.model, 'Speedy');
  assert.equal(a.vintedQuery, 'Louis Vuitton Speedy monogram');
  assert.equal(a.confidence, 'élevée');
});

test('une sangle seule n’est pas classée comme sac', () => {
  const a = analyzeTitle('ルイヴィトン ショルダー ストラップ ヌメ革', null);
  assert.equal(a.category, 'Bandoulière seule');
  assert.equal(a.vintedQuery, null);
});

test('signale les articles junk', () => {
  assert.deepEqual(analyzeTitle('ジャンク品 グッチ 財布', null).warnings, ['Pour pièces (junk)']);
});

test('lit les prix du catalogue Vinted', () => {
  const html =
    '<p data-testid="product-item-id-1--description-title">LV Speedy</p>' +
    '<span data-testid="product-item-id-1--price-text">1 234,50 €</span>' +
    '<span data-testid="product-item-id-2--price-text">400,00 €</span>';
  assert.deepEqual(parseVintedCatalog(html).map((i) => i.price), [1234.5, 400]);
});

test('statistiques robustes aux valeurs aberrantes', () => {
  const s = computeStats([400, 420, 450, 460, 480, 500, 5].map((price) => ({ price })));
  assert.equal(s.count, 6);
  assert.equal(s.median, 455);
});

test('coût réel : TVA seule sous 150 €, droits au-dessus', () => {
  const small = landedCost({ priceJpy: 10000, shippingIncluded: true, dutyType: 'bag' });
  assert.equal(small.dutyEur, 0);
  assert.ok(small.vatEur > 0);
  const big = landedCost({ priceJpy: 100000, shippingIncluded: true, dutyType: 'bag' });
  assert.ok(big.dutyEur > 0);
  const r = resalePotential(big.totalEur, { count: 30, median: big.totalEur * 1.6, p25: big.totalEur * 1.3 });
  assert.equal(r.verdict, 'Excellente affaire');
});

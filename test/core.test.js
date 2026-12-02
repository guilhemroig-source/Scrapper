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

test('Ralph Lauren : détection sans confondre avec un simple polo', () => {
  const a = analyzeTitle('ポロ ラルフローレン ポロベア ケーブルニット セーター', null);
  assert.equal(a.brand, 'Ralph Lauren');
  assert.equal(a.model, 'Polo Bear');
  assert.equal(analyzeTitle('グッチ ポロシャツ', null).brand, 'Gucci');
});

test('taille enfant détectée et requête Vinted adaptée', () => {
  const a = analyzeTitle('ラルフローレン ビッグポニー 長袖ポロシャツ 110 白', null);
  assert.ok(a.warnings.includes('Taille enfant'));
  assert.equal(a.vintedQuery, 'Ralph Lauren Big Pony enfant');
  const b = analyzeTitle('Poloラルフローレン リネンパンツ W36', null);
  assert.equal(b.vintedQuery, 'Ralph Lauren pantalon');
  assert.ok(!b.warnings.includes('Taille enfant'));
});

test('Carhartt : modèles workwear', () => {
  const a = analyzeTitle('90s カーハート デトロイトジャケット ブランケットライナー USA製', null);
  assert.equal(a.brand, 'Carhartt');
  assert.equal(a.vintedQuery, 'Carhartt Detroit jacket');
  assert.equal(analyzeTitle('Carhartt WIP ダブルニー パンツ W32', null).model, 'Double Knee');
});

test('taille : hauts, pantalons, chaussures', () => {
  assert.equal(analyzeTitle('Polo by Ralph Lauren ポロシャツ (メンズ M) 中古', null).size.norm, 'M');
  assert.equal(analyzeTitle('ルイヴィトン ジャケット 48 ウール M78526', null).size.norm, 'M');
  assert.equal(analyzeTitle('Carhartt WIP ダブルニー パンツ W32', null).size.norm, 32);
  assert.equal(analyzeTitle('グッチ スニーカー 26.5cm', null).size.norm, 41.5);
  assert.equal(analyzeTitle('LOUIS VUITTON◆ハイカットスニーカー/38/BLK/スウェード', null).size.norm, 38);
  assert.equal(analyzeTitle('ルイヴィトン 長財布 M61698', null).size, null);
});

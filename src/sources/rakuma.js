// Rakuten Rakuma (fril.jp), marketplace de vente directe.
import * as cheerio from 'cheerio';
import { fetchText } from '../http.js';

export async function searchRakuma(query) {
  const url = `https://fril.jp/s?query=${encodeURIComponent(query)}&sort=created_at&order=desc&transaction=selling`;
  const html = await fetchText(url);
  const $ = cheerio.load(html);
  const out = [];

  $('.item').each((_, el) => {
    const box = $(el);
    const link = box.find('a.link_search_image').first();
    const href = link.attr('href');
    if (!href) return;
    const idMatch = href.match(/item\.fril\.jp\/([0-9a-f]+)/);
    if (!idMatch) return;
    if (box.find('.item-box__soldout_ribbon').length) return; // déjà vendu

    const title = box.find('.item-box__item-name').text().trim() || link.attr('data-rat-item_name') || '';
    let price = Number(link.attr('data-rat-price'));
    if (!price) price = Number(box.find('.item-box__item-price').text().replace(/[^\d]/g, ''));
    if (!price) return;

    out.push({
      id: `rakuma:${idMatch[1]}`,
      source: 'rakuma',
      sourceLabel: 'Rakuma',
      title,
      url: href,
      image: box.find('img').first().attr('data-original') || box.find('img').first().attr('src'),
      priceJpy: price,
      buyNowJpy: price,
      saleType: 'Vente directe',
      bids: 0,
      endTime: null,
      // Sur Rakuma, la grande majorité des annonces incluent la livraison (送料込).
      shippingIncluded: true,
      condition: null,
      seller: link.attr('data-rat-sgenre') === '一般' ? 'Particulier' : 'Boutique',
      listedAt: null,
    });
  });
  return out;
}

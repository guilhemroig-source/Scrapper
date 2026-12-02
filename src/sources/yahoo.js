// Yahoo! Auctions Japon (enchères + prix fixes). Les résultats sont lus dans
// le JSON __NEXT_DATA__ embarqué dans la page de recherche publique.
import { fetchText } from '../http.js';
import { CONDITION_FR } from '../extract.js';

const FASHION_CATEGORY = 23000; // ファッション

export async function searchYahoo(query) {
  const url =
    `https://auctions.yahoo.co.jp/search/search?p=${encodeURIComponent(query)}` +
    `&auccat=${FASHION_CATEGORY}&s1=new&o1=d&n=50&exflg=1`;
  const html = await fetchText(url);
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) throw new Error('Yahoo : structure de page inattendue (__NEXT_DATA__ absent)');
  const data = JSON.parse(m[1]);
  const items = data?.props?.pageProps?.initialState?.search?.items?.listing?.items ?? [];

  return items.map((it) => {
    const isAuction = !it.isFixedPrice;
    const price = it.isFixedPrice ? it.buyNowPrice || it.price : it.price;
    return {
      id: `yahoo:${it.auctionId}`,
      source: 'yahoo',
      sourceLabel: 'Yahoo Auctions',
      title: it.title,
      url: `https://auctions.yahoo.co.jp/jp/auction/${it.auctionId}`,
      image: it.imageUrl,
      priceJpy: price,
      buyNowJpy: it.buyNowPrice || null,
      saleType: isAuction ? 'Enchère' : 'Prix fixe',
      bids: it.bidCount ?? 0,
      endTime: isAuction ? it.endTime : null,
      shippingIncluded: !!it.isFreeShipping,
      condition: CONDITION_FR[it.itemCondition] || null,
      seller: it.seller?.isStore ? 'Boutique' : 'Particulier',
      listedAt: it.startTime || null,
    };
  });
}

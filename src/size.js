// Extraction de la taille depuis un titre japonais, ramenée à une échelle
// commune par type de vêtement :
//   hauts      → XS, S, M, L, XL, XXL
//   pantalons  → tour de taille W (pouces)
//   chaussures → pointure européenne
// Les conversions (italien → lettre, cm japonais → EU…) sont des approximations.

export const SIZE_GROUP = {
  'T-shirt': 'hauts',
  Chemise: 'hauts',
  Sweat: 'hauts',
  Maille: 'hauts',
  'Veste / manteau': 'hauts',
  Robe: 'hauts',
  Pantalon: 'pantalons',
  Jupe: 'pantalons',
  Baskets: 'chaussures',
  Chaussures: 'chaussures',
};

const LETTERS = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const LETTER_TO_W = { XS: 28, S: 30, M: 32, L: 34, XL: 36, XXL: 38 };
// Tailles italiennes homme (vestes, chemises) → lettres.
const IT_TO_LETTER = { 42: 'XS', 44: 'XS', 46: 'S', 48: 'M', 50: 'L', 52: 'XL', 54: 'XXL', 56: 'XXL' };

const roundHalf = (x) => Math.round(x * 2) / 2;

function letterSize(t) {
  // "XXL", "2XL", "XL", "サイズM", "(メンズ L)", "/M/" … isolé d'autres lettres
  const m = t.match(/(?:^|[^A-Za-z0-9])(XXXL|XXL|2XL|3XL|XL|XS|S|M|L)(?:サイズ)?(?=$|[^A-Za-z0-9])/);
  if (!m) return null;
  let s = m[1].toUpperCase();
  if (s === '2XL' || s === '3XL' || s === 'XXXL') s = 'XXL';
  return s;
}

function topsSize(t) {
  const l = letterSize(t);
  if (l) return { norm: l, label: l };
  const it = t.match(/(?:サイズ\s*|size\s*|IT\s*|^|[\s/(])(4[2-9]|5[0-6])(?=$|[\s/)]|サイズ)/i);
  if (it && IT_TO_LETTER[it[1]]) return { norm: IT_TO_LETTER[it[1]], label: `IT ${it[1]} (≈${IT_TO_LETTER[it[1]]})` };
  return null;
}

function pantsSize(t) {
  const w = t.match(/W\s*(2[4-9]|3\d|4[0-4])(?=$|[^\d])/i);
  if (w) return { norm: Number(w[1]), label: `W${w[1]}` };
  // Tour de taille en cm : ウエスト 82cm → W32
  const cm = t.match(/ウエスト\s*(\d{2,3})\s*(?:cm|㎝)/);
  if (cm) {
    const inch = Math.round(Number(cm[1]) / 2.54);
    if (inch >= 24 && inch <= 44) return { norm: inch, label: `W${inch} (${cm[1]} cm)` };
  }
  const l = letterSize(t);
  if (l) return { norm: LETTER_TO_W[l], label: `${l} (≈W${LETTER_TO_W[l]})` };
  return null;
}

function shoesSize(t) {
  // Pointure japonaise en cm : 26.5cm, 26.5㎝, 26cm
  const cm = t.match(/(2[1-9](?:\.5|\.0)?|30(?:\.0)?)\s*(?:cm|㎝|センチ)/i);
  if (cm) {
    const eu = roundHalf(Number(cm[1]) + 15);
    return { norm: eu, label: `${cm[1]} cm (≈EU ${eu})` };
  }
  const us = t.match(/US\s*(\d{1,2}(?:\.5)?)/i);
  if (us) {
    const eu = roundHalf(Number(us[1]) + 33);
    return { norm: eu, label: `US ${us[1]} (≈EU ${eu})` };
  }
  const uk = t.match(/UK\s*(\d{1,2}(?:\.5)?)/i);
  if (uk) {
    const eu = roundHalf(Number(uk[1]) + 33.5);
    return { norm: eu, label: `UK ${uk[1]} (≈EU ${eu})` };
  }
  // Pointure EU/IT directe : "サイズ38", "/38/", "38.5", "size 42"
  const eu = t.match(/(?:^|[^\d.])(3[4-9](?:\.5)?|4[0-8](?:\.5)?)(?=$|[^\d.])/);
  if (eu) return { norm: Number(eu[1]), label: `EU ${eu[1]}` };
  return null;
}

export function extractSize(title, category) {
  const group = SIZE_GROUP[category];
  if (!group) return null;
  // On retire les références produit et années qui ressemblent à des tailles.
  const t = title.normalize('NFKC').replace(/\b(19|20)\d{2}\b|\b\d{2}s\b|\d{2}年代/g, ' ');
  const s = group === 'hauts' ? topsSize(t) : group === 'pantalons' ? pantsSize(t) : shoesSize(t);
  return s ? { group, ...s } : { group, norm: null, label: null };
}

export const SIZE_OPTIONS = {
  hauts: LETTERS,
  pantalons: [26, 27, 28, 29, 30, 31, 32, 33, 34, 36, 38, 40],
  chaussures: [35, 35.5, 36, 36.5, 37, 37.5, 38, 38.5, 39, 39.5, 40, 40.5, 41, 41.5, 42, 42.5, 43, 43.5, 44, 44.5, 45, 46, 47],
};

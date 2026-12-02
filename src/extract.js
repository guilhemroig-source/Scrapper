// Analyse d'un titre d'annonce japonais : marque, modèle, catégorie,
// puis construction d'une requête Vinted pertinente.
import { BRANDS } from './config.js';
import { extractSize } from './size.js';

// Modèles connus : motif (romaji ou katakana) → nom utilisé pour chercher sur Vinted.
const MODELS = [
  // Louis Vuitton
  ['louis-vuitton', /speedy|スピーディ/i, 'Speedy'],
  ['louis-vuitton', /neverfull|ネヴァーフル|ネバーフル/i, 'Neverfull'],
  ['louis-vuitton', /alma|アルマ/i, 'Alma'],
  ['louis-vuitton', /keepall|キーポル/i, 'Keepall'],
  ['louis-vuitton', /saumur|ソミュール/i, 'Saumur'],
  ['louis-vuitton', /pochette\s*metis|ポシェット\s*メティス/i, 'Pochette Métis'],
  ['louis-vuitton', /pochette\s*accessoires|ポシェット\s*アクセソワール/i, 'Pochette Accessoires'],
  ['louis-vuitton', /multi\s*pochette|ミュルティ\s*ポシェット/i, 'Multi Pochette'],
  ['louis-vuitton', /favorite|フェイボリット/i, 'Favorite'],
  ['louis-vuitton', /boulogne|ブローニュ/i, 'Boulogne'],
  ['louis-vuitton', /trocadero|トロカデロ/i, 'Trocadéro'],
  ['louis-vuitton', /bucket|バケット|プチ\s*バケット/i, 'Bucket'],
  ['louis-vuitton', /noe|ノエ/i, 'Noé'],
  ['louis-vuitton', /onthego|オンザゴー/i, 'OnTheGo'],
  ['louis-vuitton', /papillon|パピヨン/i, 'Papillon'],
  ['louis-vuitton', /musette|ミュゼット/i, 'Musette'],
  ['louis-vuitton', /cannes|カンヌ/i, 'Cannes'],
  ['louis-vuitton', /zippy|ジッピー/i, 'Zippy'],
  ['louis-vuitton', /sarah|ポルトフォイユ\s*サラ/i, 'Sarah'],
  ['louis-vuitton', /reporter|リポーター/i, 'Reporter'],
  ['louis-vuitton', /pochette\s*voyage|ポシェット\s*ヴォワヤージュ/i, 'Pochette Voyage'],
  ['louis-vuitton', /petite\s*malle|プティット\s*マル/i, 'Petite Malle'],
  ['louis-vuitton', /capucines|カプシーヌ/i, 'Capucines'],
  ['louis-vuitton', /dauphine|ドーフィーヌ/i, 'Dauphine'],
  ['louis-vuitton', /coussin|クッサン/i, 'Coussin'],
  ['louis-vuitton', /montsouris|モンスリ/i, 'Montsouris'],
  ['louis-vuitton', /palm\s*springs|パームスプリングス/i, 'Palm Springs'],
  ['louis-vuitton', /ellipse|エリプス/i, 'Ellipse'],
  ['louis-vuitton', /looping|ルーピング/i, 'Looping'],
  ['louis-vuitton', /pallas|パラス/i, 'Pallas'],
  ['louis-vuitton', /victorine|ヴィクトリーヌ/i, 'Victorine'],
  ['louis-vuitton', /emilie|エミリー/i, 'Emilie'],
  ['louis-vuitton', /felicie|フェリシー/i, 'Pochette Félicie'],
  ['louis-vuitton', /christopher|クリストファー/i, 'Christopher'],
  ['louis-vuitton', /discovery|ディスカバリー/i, 'Discovery'],
  ['louis-vuitton', /geronimos|ジェロニモス/i, 'Geronimos'],
  ['louis-vuitton', /portefeuille\s*brazza|ブラザ/i, 'Brazza'],
  ['louis-vuitton', /avenue\s*sling|アヴェニュー/i, 'Avenue'],
  // Hermès
  ['hermes', /birkin|バーキン/i, 'Birkin'],
  ['hermes', /kelly|ケリー/i, 'Kelly'],
  ['hermes', /evelyne|エブリン|エヴリン/i, 'Evelyne'],
  ['hermes', /picotin|ピコタン/i, 'Picotin'],
  ['hermes', /garden\s*party|ガーデンパーティ/i, 'Garden Party'],
  ['hermes', /herbag|エールバッグ/i, 'Herbag'],
  ['hermes', /lindy|リンディ/i, 'Lindy'],
  ['hermes', /bearn|ベアン/i, 'Béarn'],
  ['hermes', /carre|カレ/i, 'Carré'],
  ['hermes', /twilly|ツイリー/i, 'Twilly'],
  ['hermes', /constance|コンスタンス/i, 'Constance'],
  ['hermes', /dogon|ドゴン/i, 'Dogon'],
  ['hermes', /jige|ジジェ/i, 'Jige'],
  ['hermes', /oran|オラン/i, 'Oran'],
  // Chanel
  ['chanel', /timeless|classic\s*flap|マトラッセ|matelasse/i, 'Timeless'],
  ['chanel', /boy\s*chanel|ボーイシャネル/i, 'Boy'],
  ['chanel', /2\.55/i, '2.55'],
  ['chanel', /wallet\s*on\s*chain|チェーンウォレット/i, 'Wallet on Chain'],
  ['chanel', /deauville|ドーヴィル/i, 'Deauville'],
  ['chanel', /gabrielle|ガブリエル/i, 'Gabrielle'],
  ['chanel', /cambon|カンボン/i, 'Cambon'],
  // Gucci
  ['gucci', /jackie|ジャッキー/i, 'Jackie'],
  ['gucci', /marmont|マーモント/i, 'Marmont'],
  ['gucci', /dionysus|ディオニュソス/i, 'Dionysus'],
  ['gucci', /horsebit|ホースビット/i, 'Horsebit'],
  ['gucci', /ophidia|オフィディア/i, 'Ophidia'],
  ['gucci', /bamboo|バンブー/i, 'Bamboo'],
  ['gucci', /sherry|シェリー/i, 'Sherry'],
  // Prada
  ['prada', /re-?edition|リエディション|リ\s*エディション/i, 'Re-Edition'],
  ['prada', /galleria|ガレリア/i, 'Galleria'],
  ['prada', /cleo|クレオ/i, 'Cleo'],
  ['prada', /saffiano|サフィアーノ/i, 'Saffiano'],
  ['prada', /tessuto|テスート|ナイロン/i, 'nylon'],
  // Dior
  ['dior', /lady\s*dior|レディディオール|レディ\s*ディオール/i, 'Lady Dior'],
  ['dior', /saddle|サドル/i, 'Saddle'],
  ['dior', /book\s*tote|ブックトート/i, 'Book Tote'],
  ['dior', /trotter|トロッター/i, 'Trotter'],
  ['dior', /oblique|オブリーク/i, 'Oblique'],
  ['dior', /bobby|ボビー/i, 'Bobby'],
  // Celine
  ['celine', /luggage|ラゲージ/i, 'Luggage'],
  ['celine', /triomphe|トリオンフ/i, 'Triomphe'],
  ['celine', /belt\s*bag|ベルトバッグ/i, 'Belt Bag'],
  ['celine', /macadam|マカダム/i, 'Macadam'],
  ['celine', /trapeze|トラペーズ/i, 'Trapèze'],
  // Fendi
  ['fendi', /baguette|バゲット/i, 'Baguette'],
  ['fendi', /peekaboo|ピーカブー/i, 'Peekaboo'],
  ['fendi', /zucca|ズッカ/i, 'Zucca'],
  ['fendi', /by\s*the\s*way|バイザウェイ/i, 'By The Way'],
  // Bottega Veneta
  ['bottega-veneta', /jodie|ジョディ/i, 'Jodie'],
  ['bottega-veneta', /cassette|カセット/i, 'Cassette'],
  ['bottega-veneta', /pouch|ザ・?ポーチ/i, 'Pouch'],
  ['bottega-veneta', /intrecciato|イントレチャート/i, 'Intrecciato'],
  // Saint Laurent
  ['saint-laurent', /loulou|ルル/i, 'Loulou'],
  ['saint-laurent', /kate|ケイト/i, 'Kate'],
  ['saint-laurent', /niki|ニキ/i, 'Niki'],
  ['saint-laurent', /sac\s*de\s*jour|サックドジュール/i, 'Sac de Jour'],
  // Loewe
  ['loewe', /puzzle|パズル/i, 'Puzzle'],
  ['loewe', /hammock|ハンモック/i, 'Hammock'],
  ['loewe', /gate|ゲート/i, 'Gate'],
  ['loewe', /amazona|アマソナ/i, 'Amazona'],
  ['loewe', /flamenco|フラメンコ/i, 'Flamenco'],
  // Miu Miu
  ['miu-miu', /matelass|マテラッセ/i, 'Matelassé'],
  ['miu-miu', /wander|ワンダー/i, 'Wander'],
  // Balenciaga
  ['balenciaga', /city|シティ/i, 'City'],
  ['balenciaga', /triple\s*s|トリプルs/i, 'Triple S'],
  ['balenciaga', /hourglass|アワーグラス/i, 'Hourglass'],
  ['balenciaga', /le\s*cagole|カゴール/i, 'Le Cagole'],
  // Goyard
  ['goyard', /saint\s*louis|サンルイ/i, 'Saint Louis'],
  ['goyard', /artois|アルトワ/i, 'Artois'],
  ['goyard', /belvedere|ベルヴェデール/i, 'Belvedere'],
  // Carhartt : pièces workwear vintage (les plus recherchées sur Vinted) puis WIP.
  ['carhartt', /detroit|デトロイト/i, 'Detroit jacket'],
  ['carhartt', /active\s*(?:jacket|parka)|アクティブ\s*(?:ジャケット|パーカー)/i, 'Active jacket'],
  ['carhartt', /chore|michigan|ミシガン|チョア|カバーオール/i, 'Chore coat'],
  ['carhartt', /santa\s*fe|サンタフェ/i, 'Santa Fe jacket'],
  ['carhartt', /double\s*knee|ダブルニー/i, 'Double Knee'],
  ['carhartt', /carpenter|カーペンター|ペインター|painter/i, 'carpenter'],
  ['carhartt', /overall|オーバーオール|bib|ビブ/i, 'salopette'],
  ['carhartt', /og\s*detroit|ogデトロイト/i, 'OG Detroit'],
  ['carhartt', /beanie|ビーニー|ニット帽|ニットキャップ|watch\s*hat|ワッチ/i, 'bonnet'],
  // Ralph Lauren : lignes premium d'abord (les plus rentables), puis pièces iconiques.
  ['ralph-lauren', /purple\s*label|パープル\s*レーベル/i, 'Purple Label'],
  ['ralph-lauren', /\brrl\b|ダブル\s*アールエル/i, 'RRL'],
  ['ralph-lauren', /polo\s*bear|ポロ\s*ベア/i, 'Polo Bear'],
  ['ralph-lauren', /rugby|ラグビー/i, 'Rugby'],
  ['ralph-lauren', /harrington|ハリントン|スイングトップ/i, 'Harrington'],
  ['ralph-lauren', /cable|ケーブル\s*ニット|ケーブル編み/i, 'pull torsadé'],
  ['ralph-lauren', /oxford|オックスフォード|ボタンダウン/i, 'chemise oxford'],
  ['ralph-lauren', /big\s*pony|ビッグ\s*ポニー/i, 'Big Pony'],
  ['ralph-lauren', /ポロシャツ|polo\s*shirt/i, 'polo'],
];

// Toiles / matières utiles pour affiner la recherche.
const MATERIALS = [
  [/monogram|モノグラム/i, 'monogram'],
  [/damier\s*azur|ダミエ\s*アズール/i, 'damier azur'],
  [/damier|ダミエ/i, 'damier'],
  [/epi|エピ/i, 'epi'],
  [/vernis|ヴェルニ/i, 'vernis'],
  [/empreinte|アンプラント/i, 'empreinte'],
  [/gg\s*supreme|ggスプリーム/i, 'GG Supreme'],
  [/caviar|キャビア/i, 'caviar'],
];

// Catégories : motif japonais → [libellé français, type pour les droits de douane].
const CATEGORIES = [
  [/ショルダーストラップ|ストラップ|strap/i, 'Bandoulière seule', 'bag'],
  [/チャーム|キーホルダー|キーリング|バッグチャーム/i, 'Bijou de sac', 'other'],
  [/ショルダーバッグ|ショルダー|shoulder/i, 'Sac bandoulière', 'bag'],
  [/ハンドバッグ|handbag/i, 'Sac à main', 'bag'],
  [/トートバッグ|トート|tote/i, 'Cabas', 'bag'],
  [/ボストンバッグ|ボストン|boston/i, 'Sac de voyage', 'bag'],
  [/リュック|バックパック|backpack/i, 'Sac à dos', 'bag'],
  [/クラッチ|clutch/i, 'Pochette', 'bag'],
  [/ポーチ|pouch/i, 'Pochette', 'bag'],
  [/ボディバッグ|ウエストバッグ|ベルトバッグ/i, 'Sac banane', 'bag'],
  [/長財布|二つ折り財布|三つ折り財布|財布|ウォレット|wallet/i, 'Portefeuille', 'bag'],
  [/カードケース|名刺入れ|コインケース|キーケース/i, 'Petite maroquinerie', 'bag'],
  [/バッグ|bag/i, 'Sac', 'bag'],
  [/スニーカー|sneaker/i, 'Baskets', 'other'],
  [/パンプス|ブーツ|サンダル|ローファー|靴|シューズ/i, 'Chaussures', 'other'],
  [/ネックレス|ブレスレット|リング|指輪|ピアス|イヤリング|バングル/i, 'Bijou', 'other'],
  [/ベルト|belt/i, 'Ceinture', 'bag'],
  [/スカーフ|ストール|マフラー|scarf/i, 'Foulard', 'clothing'],
  [/サングラス|メガネ/i, 'Lunettes', 'other'],
  [/腕時計|時計|watch/i, 'Montre', 'other'],
  [/ジャケット|コート|ブルゾン|ダウン/i, 'Veste / manteau', 'clothing'],
  [/ニット|セーター|カーディガン/i, 'Maille', 'clothing'],
  [/tシャツ|ティーシャツ|カットソー|t-shirt/i, 'T-shirt', 'clothing'],
  [/シャツ|ブラウス/i, 'Chemise', 'clothing'],
  [/パーカー|スウェット|トレーナー|hoodie/i, 'Sweat', 'clothing'],
  [/ワンピース|ドレス/i, 'Robe', 'clothing'],
  [/スカート/i, 'Jupe', 'clothing'],
  [/パンツ|スラックス|チノ|デニム|ジーンズ/i, 'Pantalon', 'clothing'],
];

const CATEGORY_TO_VINTED = {
  'Bandoulière seule': 'bandoulière',
  'Bijou de sac': 'porte clés',
  'Sac bandoulière': 'sac',
  'Sac à main': 'sac',
  Cabas: 'cabas',
  'Sac de voyage': 'sac voyage',
  'Sac à dos': 'sac à dos',
  Pochette: 'pochette',
  'Sac banane': 'sac banane',
  Portefeuille: 'portefeuille',
  'Petite maroquinerie': 'porte cartes',
  Sac: 'sac',
  Baskets: 'baskets',
  Chaussures: 'chaussures',
  Bijou: 'bijou',
  Ceinture: 'ceinture',
  Foulard: 'foulard',
  Lunettes: 'lunettes',
  Montre: 'montre',
  'Veste / manteau': 'veste',
  Maille: 'pull',
  'T-shirt': 't-shirt',
  Chemise: 'chemise',
  Sweat: 'sweat',
  Robe: 'robe',
  Jupe: 'jupe',
  Pantalon: 'pantalon',
};

export function detectBrand(title, fallbackBrandId) {
  const t = title.toLowerCase();
  for (const b of BRANDS) {
    if (b.aliases.some((a) => (a.length <= 2 ? new RegExp(`\\b${a}\\b`, 'i').test(t) : t.includes(a)))) return b;
  }
  return BRANDS.find((b) => b.id === fallbackBrandId) || null;
}

export function analyzeTitle(title, fallbackBrandId) {
  const brand = detectBrand(title, fallbackBrandId);
  const modelHit = brand ? MODELS.find(([bid, re]) => bid === brand.id && re.test(title)) : null;
  const material = MATERIALS.find(([re]) => re.test(title))?.[1] || null;
  const cat = CATEGORIES.find(([re]) => re.test(title));
  const category = cat?.[1] || null;
  const dutyType = cat?.[2] || 'other';
  const model = modelHit?.[2] || null;
  // Tailles enfant (ex. « 110 », « 140cm », キッズ) : on compare à des annonces enfant.
  const kids = /キッズ|ボーイズ|ガールズ|ベビー|子供|こども|\bkids?\b|\bboys\b|\bgirls\b/i.test(title) ||
    // Nombre seul (pas « 90s » ni « 90年代 ») suivi éventuellement de cm.
    /(?:^|[\s/(（])(8\d|9\d|1[0-6]\d)\s*(?:cm|㎝)?(?=$|[\s/)）])/.test(title) && dutyType === 'clothing';
  const kidsSuffix = kids ? ' enfant' : '';

  // Requête Vinted : marque + modèle (+ toile), sinon marque + catégorie.
  let vintedQuery = null;
  let confidence = 'faible';
  let noEstimateReason = null;
  const accessoryOnly = ['Bandoulière seule', 'Bijou de sac'].includes(category);
  const packagingOnly = /箱のみ|保存袋のみ|空箱|ショッパー袋|ショップ袋|紙袋/i.test(title);
  if (!brand) noEstimateReason = 'Marque non reconnue';
  else if (accessoryOnly || packagingOnly)
    noEstimateReason = 'Accessoire seul : les annonces Vinted comparables sont surtout des sacs complets, estimation non fiable';
  else if (brand && model) {
    vintedQuery = `${brand.name} ${model}${material && !model.toLowerCase().includes(material) ? ' ' + material : ''}${kidsSuffix}`;
    confidence = 'élevée';
  } else if (brand && category && CATEGORY_TO_VINTED[category]) {
    vintedQuery = `${brand.name} ${material ? material + ' ' : ''}${CATEGORY_TO_VINTED[category]}${kidsSuffix}`;
    confidence = 'moyenne';
  } else {
    noEstimateReason = 'Modèle et catégorie non identifiés : comparaison Vinted trop imprécise';
  }

  // Signaux d'alerte : article pour pièces, contrefaçon possible, accessoire seul.
  const warnings = [];
  if (/ジャンク|junk/i.test(title)) warnings.push('Pour pièces (junk)');
  if (/ノベルティ|ノーブランド|コピー品|レプリカ/i.test(title)) warnings.push('Authenticité douteuse');
  if (/箱のみ|保存袋のみ|空箱|ショッパー袋|ショップ袋|紙袋/i.test(title)) warnings.push('Emballage seul');

  if (kids) warnings.push('Taille enfant');

  const size = extractSize(title, category);

  return { size, warnings, noEstimateReason, brandId: brand?.id || null, brand: brand?.name || null, model, material, category, dutyType, vintedQuery, confidence };
}

// Conditions Yahoo → libellé français
export const CONDITION_FR = {
  NEW: 'Neuf',
  USED10: 'Comme neuf',
  USED20: 'Très bon état',
  USED40: 'Bon état',
  USED60: 'État correct',
  USED80: 'Usé',
  POOR: 'Mauvais état',
};

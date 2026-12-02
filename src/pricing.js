// Coût réel estimé livré en France : article + frais intermédiaire + livraison + douane + TVA.
import { config } from './config.js';
import { getRate } from './fx.js';

const round = (x) => Math.round(x * 100) / 100;

export function landedCost({ priceJpy, shippingIncluded, dutyType }) {
  const c = config.costs;
  const rate = getRate().jpyEur;
  const itemEur = priceJpy * rate;
  const domesticEur = shippingIncluded ? 0 : c.domesticShippingJpy * rate;
  const shipping = c.intlShippingEur + domesticEur;
  const customsValue = itemEur + shipping; // valeur en douane (CIF approx.)

  const dutyRate =
    dutyType === 'clothing' ? c.dutyRateClothing : dutyType === 'bag' ? c.dutyRateBags : c.dutyRateOther;
  const duty = itemEur > c.customsThresholdEur ? customsValue * dutyRate : 0;
  const vat = (customsValue + duty) * c.vatRate;
  const total = itemEur + c.proxyFeeEur + shipping + duty + vat;

  return {
    itemEur: round(itemEur),
    proxyFeeEur: round(c.proxyFeeEur),
    shippingEur: round(shipping),
    dutyEur: round(duty),
    vatEur: round(vat),
    totalEur: round(total),
  };
}

// Potentiel de revente : on vise le prix médian Vinted (vendeur particulier en
// France : pas de commission vendeur, l'acheteur paie la protection).
export function resalePotential(totalCostEur, stats) {
  if (!stats || !stats.count) return null;
  const target = stats.median;
  const margin = target - totalCostEur;
  const marginPct = totalCostEur > 0 ? margin / totalCostEur : 0;
  let verdict = 'À éviter';
  if (marginPct >= 0.5) verdict = 'Excellente affaire';
  else if (marginPct >= 0.25) verdict = 'Bonne affaire';
  else if (marginPct >= 0.1) verdict = 'Marge faible';
  else if (marginPct >= 0) verdict = 'Pas rentable';

  // Liquidité : plus il y a d'annonces comparables, plus le marché est actif
  // mais aussi concurrentiel.
  const liquidity = stats.count >= 40 ? 'forte' : stats.count >= 12 ? 'moyenne' : 'faible';

  return {
    targetPriceEur: round(target),
    quickSalePriceEur: round(stats.p25),
    marginEur: round(margin),
    marginPct: Math.round(marginPct * 1000) / 10,
    verdict,
    liquidity,
  };
}

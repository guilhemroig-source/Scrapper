// Taux de change JPY → EUR (BCE via Frankfurter), rafraîchi toutes les heures.
import { config } from './config.js';
import { fetchText } from './http.js';

let rate = config.fallbackJpyEur;
let source = 'repli';
let updatedAt = null;

export async function refreshRate() {
  try {
    const txt = await fetchText('https://api.frankfurter.dev/v1/latest?from=JPY&to=EUR', { timeoutMs: 10000 });
    const r = JSON.parse(txt)?.rates?.EUR;
    if (r > 0) {
      rate = r;
      source = 'BCE (frankfurter)';
      updatedAt = new Date().toISOString();
    }
  } catch (e) {
    console.warn(`[fx] taux indisponible, repli sur ${rate} : ${e.message}`);
  }
  return rate;
}

export const getRate = () => ({ jpyEur: rate, source, updatedAt });
export const jpyToEur = (jpy) => (jpy == null ? null : Math.round(jpy * rate * 100) / 100);

export function startFxLoop() {
  refreshRate();
  setInterval(refreshRate, 60 * 60 * 1000).unref();
}

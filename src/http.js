// Petit client HTTP : user-agent navigateur, timeout, gestion simple des cookies.

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

export async function fetchText(url, { headers = {}, timeoutMs = 20000, cookieJar } = {}) {
  const h = {
    'User-Agent': UA,
    Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
    'Accept-Language': 'ja,fr;q=0.8,en;q=0.6',
    ...headers,
  };
  if (cookieJar && cookieJar.size) {
    h.Cookie = [...cookieJar].map(([k, v]) => `${k}=${v}`).join('; ');
  }
  const res = await fetch(url, { headers: h, redirect: 'follow', signal: AbortSignal.timeout(timeoutMs) });
  if (cookieJar) {
    for (const c of res.headers.getSetCookie?.() ?? []) {
      const [pair] = c.split(';');
      const i = pair.indexOf('=');
      if (i > 0) cookieJar.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
    }
  }
  const text = await res.text();
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status} sur ${url}`);
    err.status = res.status;
    throw err;
  }
  return text;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

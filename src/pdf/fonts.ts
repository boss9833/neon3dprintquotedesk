/**
 * Fonts and images embedded in PDFs. They are fetched from the site (and
 * precached by the service worker) only when a PDF is made, so they never
 * weigh on the first load.
 */
export interface PdfAssets {
  /** Inter Regular, SemiBold, Bold TTF subsets as base64 */
  R: string;
  S: string;
  B: string;
  /** PNG bytes */
  logo: Uint8Array;
  sign: Uint8Array;
}

export const ASSET_URLS = {
  R: '/pdf-fonts/Inter-400Regular.ttf',
  S: '/pdf-fonts/Inter-600SemiBold.ttf',
  B: '/pdf-fonts/Inter-700Bold.ttf',
  logo: '/brand/logo_round.png',
  sign: '/brand/sign.png',
} as const;

export function toBase64(bytes: Uint8Array): string {
  let s = '';
  const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode(...bytes.subarray(i, i + CH));
  return btoa(s);
}

let cache: Promise<PdfAssets> | null = null;

async function bytes(url: string): Promise<Uint8Array> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Could not load ${url} (${r.status})`);
  return new Uint8Array(await r.arrayBuffer());
}

export function loadAssets(): Promise<PdfAssets> {
  if (!cache) {
    cache = Promise.all([
      bytes(ASSET_URLS.R),
      bytes(ASSET_URLS.S),
      bytes(ASSET_URLS.B),
      bytes(ASSET_URLS.logo),
      bytes(ASSET_URLS.sign),
    ])
      .then(([r, s, b, logo, sign]) => ({ R: toBase64(r), S: toBase64(s), B: toBase64(b), logo, sign }))
      .catch((e) => {
        cache = null;
        throw e;
      });
  }
  return cache;
}

import * as cheerio from 'cheerio';
import type { ProductInfo } from '../../shared/presets.ts';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

function abs(u: string, base: string) {
  try {
    return new URL(u, base).toString();
  } catch {
    return '';
  }
}

function asArray<T>(v: T | T[] | undefined): T[] {
  return v == null ? [] : Array.isArray(v) ? v : [v];
}

/** Finds a schema.org Product object anywhere in the page's JSON-LD. */
function findProductLd(node: unknown): Record<string, unknown> | null {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const n of node) {
      const f = findProductLd(n);
      if (f) return f;
    }
    return null;
  }
  const o = node as Record<string, unknown>;
  const t = asArray(o['@type'] as string | string[]);
  if (t.some(x => String(x).toLowerCase() === 'product')) return o;
  for (const k of ['@graph', 'mainEntity', 'itemListElement']) {
    const f = findProductLd(o[k]);
    if (f) return f;
  }
  return null;
}

/**
 * Pulls product info from a product page: JSON-LD, Open Graph and page images.
 * Marketplaces that render with JavaScript or block bots (Shopee, some Lazada pages)
 * may return little; the UI lets the user fill in or fix the fields by hand.
 */
export async function scrapeProduct(url: string): Promise<ProductInfo> {
  const res = await fetch(url, {
    headers: { 'user-agent': UA, 'accept-language': 'th-TH,th;q=0.9,en;q=0.8', accept: 'text/html,*/*' },
    redirect: 'follow',
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`เว็บตอบกลับ ${res.status} — ลองกรอกข้อมูลสินค้าเองได้`);
  const html = await res.text();
  const base = res.url || url;
  const $ = cheerio.load(html);

  const meta = (k: string) =>
    $(`meta[property="${k}"]`).attr('content') ?? $(`meta[name="${k}"]`).attr('content') ?? '';

  let ld: Record<string, unknown> | null = null;
  $('script[type="application/ld+json"]').each((_, el) => {
    if (ld) return;
    try {
      ld = findProductLd(JSON.parse($(el).contents().text()));
    } catch {
      /* ignore broken JSON-LD */
    }
  });
  const p = (ld ?? {}) as Record<string, unknown>;

  const offers = asArray(p.offers as Record<string, unknown> | Record<string, unknown>[])[0] ?? {};
  const price =
    (offers.price ?? offers.lowPrice) != null
      ? `${offers.price ?? offers.lowPrice} ${offers.priceCurrency ?? ''}`.trim()
      : meta('product:price:amount')
        ? `${meta('product:price:amount')} ${meta('product:price:currency')}`.trim()
        : undefined;

  const images = new Set<string>();
  for (const im of asArray(p.image as unknown)) {
    const s = typeof im === 'string' ? im : (im as Record<string, string>)?.url;
    if (s) images.add(abs(s, base));
  }
  for (const k of ['og:image', 'og:image:secure_url', 'twitter:image']) {
    $(`meta[property="${k}"], meta[name="${k}"]`).each((_, el) => {
      const c = $(el).attr('content');
      if (c) images.add(abs(c, base));
    });
  }
  $('img').each((_, el) => {
    if (images.size >= 16) return;
    const s = $(el).attr('data-src') || $(el).attr('src') || '';
    const w = Number($(el).attr('width') ?? 0);
    if (!s || s.startsWith('data:') || /sprite|icon|logo|avatar|pixel|\.svg/i.test(s)) return;
    if (w && w < 200) return;
    images.add(abs(s, base));
  });

  const description = String(p.description || meta('og:description') || meta('description') || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 2000);

  const features: string[] = [];
  $('ul li').each((_, el) => {
    if (features.length >= 8) return;
    const t = $(el).text().replace(/\s+/g, ' ').trim();
    if (t.length > 12 && t.length < 160) features.push(t);
  });

  const brandRaw = p.brand as unknown;
  const brand = typeof brandRaw === 'string' ? brandRaw : (brandRaw as Record<string, string> | undefined)?.name;

  return {
    url,
    // meta() gives '' when a tag is missing, so fall through with ||, not ??.
    title: String(p.name || meta('og:title') || $('title').text() || '').trim(),
    price,
    description,
    brand,
    features,
    images: [...images].filter(Boolean).slice(0, 16),
    source: new URL(base).hostname,
  };
}

/** Downloads a remote image to disk (used to animate product photos). */
export async function downloadTo(url: string, file: string) {
  const res = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`โหลดไฟล์ไม่ได้ (${res.status}): ${url}`);
  const { writeFile } = await import('node:fs/promises');
  await writeFile(file, Buffer.from(await res.arrayBuffer()));
  return file;
}

/**
 * The product name written in a shop link, for shops that block the page itself:
 * Shopee  https://shopee.co.th/Klinx-สเปรย์กำจัดไรฝุ่น-...-i.1718626748.53768253552
 * Lazada  https://www.lazada.co.th/products/ชื่อสินค้า-i123456-s789.html
 * Returns '' when the link has no name in it.
 */
export function titleFromUrl(url: string) {
  let path: string;
  try {
    path = new URL(url).pathname;
  } catch {
    return '';
  }
  const seg = path.split('/').filter(Boolean).at(-1) ?? '';
  let decoded: string;
  try {
    decoded = decodeURIComponent(seg);
  } catch {
    decoded = seg;
  }
  const name = decoded
    .replace(/\.html?$/i, '')
    .replace(/-i\.\d+\.\d+$/, '') // Shopee item id
    .replace(/-i\d+(-s\d+)?$/, '') // Lazada item id
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  // A bare id or a word like "product" is not a name.
  return /\p{L}{2,}/u.test(name) && !/^(product|item|p|dp)$/i.test(name) ? name : '';
}

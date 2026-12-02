import fs from 'node:fs/promises';
import path from 'node:path';

export const DEFAULT_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1YdIEZTTSlj6pnxOXGDqWnHgMIxefh6sGufqwCAm8t0E/edit?gid=0#gid=0';

export const SITE_NAME = 'Hào Ba Bánh Shop';
export const DEFAULT_ORIGIN = 'https://haobabanh.vercel.app';

const KNOWN_BRANDS = [
  'OSAKA',
  'G-Force',
  'ADO',
  'Thống Nhất',
  'Xaming',
  'MILESCO',
  'CALIFORNIA',
  'POSEIDON',
  'Việt Nhật',
  'Mingu',
  'Big Leizhou',
  'GICYLEX',
  'QUANTUM',
  'Asama',
  'DK Bike',
  'NewBer',
  'MoKa',
  'Xiaomi',
  'Baseus',
  'Anker',
  'Ugreen',
  'Philips',
  'Lock&Lock',
  'Sunhouse',
  'Elmich',
  'HJC',
  'Royal',
  'Andes',
  'Nón Sơn',
  'KYT',
  'Yohe',
  'LS2',
  'AGU',
];

export function getOriginFromReq(req) {
  const hostHeader = req?.headers?.['x-forwarded-host'] || req?.headers?.host || '';
  const host = String(hostHeader).split(',')[0].trim();
  if (!host) return DEFAULT_ORIGIN;

  const protoHeader = req?.headers?.['x-forwarded-proto'];
  const isLocal = host.startsWith('localhost') || host.startsWith('127.0.0.1');
  const proto = protoHeader
    ? String(protoHeader).split(',')[0].trim()
    : isLocal
      ? 'http'
      : 'https';

  return `${proto}://${host}`;
}

export function slugifyCategory(name) {
  return String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function getCandidateCsvUrls(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return [];

  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol !== 'https:' ||
      parsed.hostname !== 'docs.google.com' ||
      !parsed.pathname.startsWith('/spreadsheets/')
    ) {
      return [];
    }

    const gidMatch = (parsed.hash + parsed.search).match(/gid=(\d+)/);
    const gid = gidMatch ? gidMatch[1] : null;

    if (parsed.pathname.includes('/d/e/')) {
      const basePath = parsed.pathname
        .replace(/\/pubhtml$/, '/pub')
        .replace(/\/$/, '');
      const pubPath = basePath.endsWith('/pub') ? basePath : `${basePath}/pub`;

      const primary = new URL(parsed.origin + pubPath);
      primary.search = parsed.search;
      primary.searchParams.set('output', 'csv');

      const clean = new URL(parsed.origin + pubPath);
      clean.searchParams.set('output', 'csv');
      if (gid) clean.searchParams.set('gid', gid);

      return Array.from(new Set([primary.toString(), clean.toString()]));
    }

    const match = parsed.pathname.match(/\/spreadsheets\/d\/([^/]+)/);
    if (match && match[1]) {
      const sheetId = match[1];
      const gvizUrl = new URL(
        `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq`,
      );
      gvizUrl.searchParams.set('tqx', 'out:csv');
      if (gid) gvizUrl.searchParams.set('gid', gid);

      const exportUrl = new URL(
        `https://docs.google.com/spreadsheets/d/${sheetId}/export`,
      );
      exportUrl.searchParams.set('format', 'csv');
      if (gid) exportUrl.searchParams.set('gid', gid);

      return [gvizUrl.toString(), exportUrl.toString()];
    }
  } catch {
    return [];
  }

  return [];
}

function parseCsvMatrix(csvText) {
  const cleanText = String(csvText || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const char = cleanText[i];

    if (inQuotes) {
      if (char === '"' && cleanText[i + 1] === '"') {
        current += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        current += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      row.push(current);
      current = '';
    } else if (char === '\n') {
      row.push(current);
      rows.push(row);
      row = [];
      current = '';
    } else if (char !== '\r') {
      current += char;
    }
  }

  if (current.length > 0 || row.length > 0) {
    row.push(current);
    rows.push(row);
  }

  return rows;
}

function parseVndNumber(raw) {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  if (!digits) return 0;
  return Number.parseInt(digits, 10) || 0;
}

function parseSoldCount(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return { count: 0, label: 'Mới lên kệ' };

  const digits = trimmed.replace(/[^\d]/g, '');
  const count = digits ? Number.parseInt(digits, 10) || 0 : 0;

  if (count <= 0) {
    return { count: 0, label: 'Mới cập nhật' };
  }
  if (count >= 1000) {
    const kValue = count / 1000;
    const formattedK = Number.isInteger(kValue)
      ? `${kValue}k`
      : `${kValue.toFixed(1).replace('.', ',')}k`;
    return { count, label: `Đã bán ${formattedK}` };
  }
  return { count, label: `Đã bán ${count}` };
}

export function formatVnd(amount) {
  if (!amount || amount <= 0) return 'Xem giá Shopee';
  return `${new Intl.NumberFormat('vi-VN').format(amount)}₫`;
}

function normalizeHeaderKey(header) {
  return String(header || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .trim()
    .toLowerCase();
}

function inferBadge(explicitBadge, soldCount, salePrice, originalPrice, rowIndex) {
  const normalized = explicitBadge?.trim().toLowerCase();
  if (normalized === 'deal hot') return 'Deal hot';
  if (normalized === 'bán chạy' || normalized === 'ban chay') return 'Bán chạy';
  if (normalized === 'giảm sâu' || normalized === 'giam sau') return 'Giảm sâu';

  if (originalPrice && salePrice > 0 && originalPrice > salePrice * 1.25) {
    return 'Giảm sâu';
  }
  if (soldCount >= 1000) {
    return 'Bán chạy';
  }
  if (soldCount >= 200 || rowIndex % 3 === 0) {
    return 'Deal hot';
  }
  return rowIndex % 2 === 0 ? 'Bán chạy' : 'Giảm sâu';
}

export function inferBrand(name) {
  const text = String(name || '');
  const lower = text.toLowerCase();
  for (const brand of KNOWN_BRANDS) {
    if (lower.includes(brand.toLowerCase())) {
      return brand;
    }
  }
  return SITE_NAME;
}

export function buildProductDescription(product) {
  if (product.description && product.description.trim()) {
    return product.description.trim();
  }
  const pricePhrase =
    product.salePrice > 0 ? `Giá ưu đãi ${product.priceText}` : 'Giá ưu đãi mới nhất trên Shopee';
  return `${product.name} thuộc danh mục ${product.categoryName} được tuyển chọn tại ${SITE_NAME}. ${pricePhrase} (${product.soldCountLabel}). Cam kết sản phẩm chính hãng, chuyển thẳng tới gian hàng Shopee uy tín để đặt mua nhanh chóng.`;
}

export function parseSheetCsv(csvText) {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length < 2) return [];

  const headers = matrix[0].map(normalizeHeaderKey);

  const findCol = (...candidates) => {
    for (const candidate of candidates) {
      const exactIdx = headers.findIndex((h) => h === candidate);
      if (exactIdx >= 0) return exactIdx;
    }
    for (const candidate of candidates) {
      const escaped = candidate.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const wordRegex = new RegExp(`(^|\\s)${escaped}(\\s|$)`);
      const wordIdx = headers.findIndex((h) => wordRegex.test(h));
      if (wordIdx >= 0) return wordIdx;
    }
    return headers.findIndex((h) =>
      candidates.some((c) => c.length >= 4 && h.includes(c)),
    );
  };

  const colCategory = findCol('danh muc');
  const colName = findCol('ten san pham', 'ten');
  const colPrice = findCol('gia ban', 'gia');
  const colOriginalPrice = findCol('gia goc');
  const colSold = findCol('luot ban', 'da ban');
  const colLink = findCol('link affiliate', 'link', 'url');
  const colImage = findCol('anh san pham', 'hinh anh', 'anh', 'image', 'hinh');
  const colBadge = findCol('nhan', 'tag', 'badge');
  const colDescription = findCol('mo ta san pham', 'mo ta', 'chi tiet', 'ghi chu', 'description');
  const colDup = findCol('loc trung');

  const seenUrlsByCategory = new Set();
  const products = [];

  for (let i = 1; i < matrix.length; i++) {
    const row = matrix[i];
    if (!row || row.length < 4) continue;

    const categoryName =
      (colCategory >= 0 ? row[colCategory] : row[0] || '').trim() || 'Sản phẩm khác';
    const name = (colName >= 0 ? row[colName] : row[1] || '').trim();
    const rawPrice = (colPrice >= 0 ? row[colPrice] : row[2] || '').trim();
    const rawOriginalPrice = colOriginalPrice >= 0 ? (row[colOriginalPrice] || '').trim() : '';
    const rawSold = (colSold >= 0 ? row[colSold] : row[3] || '').trim();
    const rawLink = (colLink >= 0 ? row[colLink] : row[4] || '').trim();
    const affiliateUrl = rawLink.startsWith('http')
      ? rawLink
      : rawLink.includes('.') && !rawLink.includes(' ')
        ? `https://${rawLink}`
        : '';
    const rawImage = (colImage >= 0 ? row[colImage] : row[5] || '').trim();
    const image = rawImage.startsWith('http') || rawImage.startsWith('/') ? rawImage : '';
    const explicitBadge = colBadge >= 0 ? row[colBadge] : undefined;
    const description = colDescription >= 0 ? (row[colDescription] || '').trim() : '';
    const dupMarker = colDup >= 0 ? (row[colDup] || '').trim() : '';

    if (!name || !affiliateUrl || !affiliateUrl.startsWith('http')) continue;

    const categorySlug = slugifyCategory(categoryName);
    const dedupeKey = `${categorySlug}::${affiliateUrl}`;
    if (seenUrlsByCategory.has(dedupeKey)) continue;
    if (dupMarker === '2' && products.some((p) => p.affiliateUrl === affiliateUrl)) continue;
    seenUrlsByCategory.add(dedupeKey);

    const salePrice = parseVndNumber(rawPrice);
    const originalPrice = rawOriginalPrice ? parseVndNumber(rawOriginalPrice) : undefined;
    const { count: soldCountNumber, label: soldCountLabel } = parseSoldCount(rawSold);

    const sku = `HBB-${String(i).padStart(4, '0')}`;
    const baseSlug = slugifyCategory(name).slice(0, 72) || 'san-pham';
    const slug = `${baseSlug}-${sku.toLowerCase()}`;

    products.push({
      id: `sheet-row-${i}`,
      sku,
      slug,
      name,
      categoryName,
      categorySlug,
      salePrice,
      priceText: formatVnd(salePrice),
      originalPrice: originalPrice && originalPrice > salePrice ? originalPrice : undefined,
      soldCountNumber,
      soldCountLabel,
      badge: inferBadge(explicitBadge, soldCountNumber, salePrice, originalPrice, i),
      shopLabel:
        name.toLowerCase().includes('chính hãng') || name.toLowerCase().includes('mall')
          ? 'Chính hãng'
          : 'Shopee Uy Tín',
      affiliateUrl,
      image,
      description: description || undefined,
    });
  }

  return products;
}

export async function loadFallbackCsvText() {
  const candidates = [
    path.join(process.cwd(), 'public', 'assets', 'aistudio', 'Haobabanh_73dcad61'),
    path.resolve(
      import.meta.dirname,
      '..',
      '..',
      'public',
      'assets',
      'aistudio',
      'Haobabanh_73dcad61',
    ),
  ];

  for (const filePath of candidates) {
    try {
      const content = await fs.readFile(filePath, 'utf8');
      if (content && content.trim()) return content;
    } catch {
      // Try next path
    }
  }
  return '';
}

export async function loadCatalogProducts({ timeoutMs = 8000 } = {}) {
  const sheetUrl =
    (process.env.SHEET_URL || process.env.VITE_SHEET_URL || '').trim() || DEFAULT_SHEET_URL;
  const candidates = getCandidateCsvUrls(sheetUrl);

  for (const candidate of candidates) {
    try {
      const target = new URL(candidate);
      target.searchParams.set('_ts', String(Date.now()));
      const upstream = await fetch(target.toString(), {
        headers: {
          Accept: 'text/csv,text/plain;q=0.9,*/*;q=0.8',
          'Cache-Control': 'no-cache',
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!upstream.ok) continue;
      const text = await upstream.text();
      const head = text.trimStart().slice(0, 120).toLowerCase();
      if (head.startsWith('<!doctype') || head.startsWith('<html')) continue;

      const parsed = parseSheetCsv(text);
      if (parsed.length > 0) {
        return { products: parsed, source: 'sheet' };
      }
    } catch {
      // Try next candidate
    }
  }

  const fallbackCsv = await loadFallbackCsvText();
  const fallbackProducts = fallbackCsv ? parseSheetCsv(fallbackCsv) : [];
  return { products: fallbackProducts, source: 'fallback' };
}

export function buildProductJsonLd(product, origin) {
  const cleanOrigin = String(origin || DEFAULT_ORIGIN).replace(/\/$/, '');
  const productUrl = `${cleanOrigin}/san-pham/${product.slug}`;
  const absoluteImage = product.image
    ? product.image.startsWith('http')
      ? product.image
      : `${cleanOrigin}${product.image}`
    : undefined;
  const priceValidUntil = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    sku: product.sku,
    mpn: product.sku,
    url: productUrl,
    category: product.categoryName,
    description: buildProductDescription(product),
    brand: {
      '@type': 'Brand',
      name: inferBrand(product.name),
    },
  };

  if (absoluteImage) {
    schema.image = [absoluteImage];
  }

  if (product.salePrice > 0) {
    schema.offers = {
      '@type': 'Offer',
      url: productUrl,
      priceCurrency: 'VND',
      price: String(product.salePrice),
      priceValidUntil,
      itemCondition: 'https://schema.org/NewCondition',
      availability: 'https://schema.org/InStock',
      seller: {
        '@type': 'Organization',
        name: SITE_NAME,
      },
    };
  }

  return schema;
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

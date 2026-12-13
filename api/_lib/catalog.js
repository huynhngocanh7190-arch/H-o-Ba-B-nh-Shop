import fs from 'node:fs/promises';
import path from 'node:path';

export const DEFAULT_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1YdIEZTTSlj6pnxOXGDqWnHgMIxefh6sGufqwCAm8t0E/edit?gid=0#gid=0';

export const SITE_NAME = 'Hào Ba Bánh Shop';
export const DEFAULT_ORIGIN = 'https://www.haobabanh.com';
export const DEFAULT_OG_IMAGE_PATH = '/src/assets/images/og_haobabanh_shop_1796956395217.jpg';

export const CONTACT_DETAILS = {
  phoneDisplay: '0932 574 379',
  phoneE164: '+84932574379',
  zaloDisplay: '0932 574 379',
  zaloUrl: 'https://zalo.me/0932574379',
  email: 'doxuanhao@gmail.com',
  streetAddress: '101/29/10/10 Phạm Thị Tôm, Đông Thạnh, Hóc Môn',
  locality: 'Hồ Chí Minh',
  country: 'VN',
  fullAddress: '101/29/10/10 Phạm Thị Tôm, Đông Thạnh, Hóc Môn, Hồ Chí Minh',
  workingHours: '08:00 – 21:00 (Thứ 2 – Chủ Nhật)',
  socialUrls: [
    'https://www.facebook.com/haobabanhshop',
    'https://www.tiktok.com/@haobabanh',
  ],
};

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

const SLUG_JUNK_TAG_PATTERN =
  /(?:h[oỏ]a\s*t[oố]c|freeship|free\s*ship|mi[eễ]n\s*ph[ií](?:\s*ship|\s*v[aậ]n\s*chuy[eể]n)?|t[aặ]ng(?:\s*k[eè]m|\s*pk)?|qu[aà]\s*t[aặ]ng|gi[aả]m\s*gi[aá]|sale|khuy[eế]n\s*m[aã]i|ch[ií]nh\s*h[aã]ng|lo[aạ]i\s*t[oố]t|new\s*\d*|hot(?:\s*trend)?|s[aẵ]n\s*h[aà]ng|full\s*box|gi[aá]\s*t[oố]t|gi[aá]\s*r[eẻ]|si[eê]u\s*r[eẻ]|x[aả]\s*kho|giao\s*nhanh|hcm|tp\.?\s*hcm|hn|h[aà]\s*n[oộ]i|to[aà]n\s*qu[oố]c|voucher|deal\s*hot|mall|auth|bh\s*\d+|b[aả]o\s*h[aà]nh)/i;

function toBasicVietnameseSlug(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '');
}

function truncateSlugAtWordBoundary(slug, maxLength) {
  if (!slug || maxLength <= 0 || slug.length <= maxLength) return slug;
  const sliced = slug.slice(0, maxLength);
  const lastDash = sliced.lastIndexOf('-');
  const trimmed = lastDash >= Math.floor(maxLength * 0.5) ? sliced.slice(0, lastDash) : sliced;
  return trimmed.replace(/-+$/g, '');
}

export function createSlug(input, maxLength = 65) {
  const original = String(input || '').trim();
  if (!original) return '';

  let cleaned = original
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{200D}]/gu, ' ')
    .replace(/[•●▪▫★☆✦✧❖►▶✔✓✕✖]/g, ' ');

  cleaned = cleaned
    .replace(/\[([^\]]{1,60})\]/g, (match, inner) =>
      SLUG_JUNK_TAG_PATTERN.test(inner) ? ' ' : match,
    )
    .replace(/[(（]([^)）]{1,60})[)）]/g, (match, inner) =>
      SLUG_JUNK_TAG_PATTERN.test(inner) ? ' ' : match,
    )
    .replace(/【([^】]{1,60})】/g, (match, inner) =>
      SLUG_JUNK_TAG_PATTERN.test(inner) ? ' ' : match,
    );

  let prev = '';
  while (cleaned !== prev) {
    prev = cleaned;
    cleaned = cleaned
      .replace(/^\s*(?:\[[^\]]{1,40}\]|[(（][^)）]{1,40}[)）]|【[^】]{1,40}】)\s*[-:|/–—]?\s*/u, '')
      .replace(
        /^\s*(?:h[oỏ]a\s*t[oố]c(?:\s*(?:hcm|tp\.?\s*hcm|hn|h[aà]\s*n[oộ]i|2h|to[aà]n\s*qu[oố]c))?|freeship|free\s*ship|giao\s*nhanh|s[aẵ]n\s*h[aà]ng|x[aả]\s*kho|sale)\s*[-:|/–—]+\s*/iu,
        '',
      );
  }

  cleaned = cleaned
    .replace(/\|[^|]*(?:gi[aá]\s*t[oố]t|giao\s*nhanh|freeship|gi[aá]\s*r[eẻ]|t[aặ]ng\s*pk|qu[aà]\s*t[aặ]ng|h[oỏ]a\s*t[oố]c)[^|]*/gi, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  let slug = toBasicVietnameseSlug(cleaned);
  if (!slug) {
    slug = toBasicVietnameseSlug(original);
  }

  return truncateSlugAtWordBoundary(slug, maxLength);
}

export function slugifyCategory(name) {
  return createSlug(name, 60) || 'san-pham-khac';
}

export function extractCategories(products) {
  const map = new Map();
  for (const item of products) {
    const existing = map.get(item.categorySlug);
    if (existing) {
      existing.count += 1;
    } else {
      map.set(item.categorySlug, {
        slug: item.categorySlug,
        name: item.categoryName,
        count: 1,
      });
    }
  }
  return Array.from(map.values());
}

export function findProductBySlug(products, rawSlug) {
  if (!rawSlug) return null;
  let decoded = String(rawSlug);
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    decoded = String(rawSlug);
  }
  const normalized = decoded.trim().toLowerCase();
  if (!normalized) return null;

  const exactMatch = products.find((p) => p.slug.toLowerCase() === normalized);
  if (exactMatch) return exactMatch;

  const aliasMatch = products.find((p) =>
    Array.isArray(p.aliasSlugs) &&
    p.aliasSlugs.some((alias) => String(alias).toLowerCase() === normalized),
  );
  if (aliasMatch) return aliasMatch;

  return (
    products.find(
      (p) =>
        p.sku.toLowerCase() === normalized ||
        normalized.endsWith(`-${p.sku.toLowerCase()}`) ||
        (Array.isArray(p.mergedSkus) &&
          p.mergedSkus.some(
            (sku) =>
              String(sku).toLowerCase() === normalized ||
              normalized.endsWith(`-${String(sku).toLowerCase()}`),
          )),
    ) || null
  );
}

export function findCategoryBySlug(categories, rawSlug) {
  if (!rawSlug) return null;
  let decoded = String(rawSlug);
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    decoded = String(rawSlug);
  }
  const normalized = decoded.trim().toLowerCase();
  if (!normalized) return null;

  return (
    categories.find((c) => c.slug.toLowerCase() === normalized) ||
    categories.find((c) => toBasicVietnameseSlug(c.name) === normalized) ||
    null
  );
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
  if (!amount || amount <= 0) return 'Xem giá ưu đãi';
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

const PRESERVED_ACRONYMS = new Set([
  '4G',
  '5G',
  'HD',
  'FHD',
  '2K',
  '4K',
  'LED',
  'LCD',
  'USB',
  'PRO',
  'MAX',
  'PLUS',
  'VIP',
  'GPS',
  'ABS',
  'PC',
  'PVC',
  'IP68',
  'IP67',
  'IP66',
  'POC',
  'OSAKA',
  'SK8',
  'ADO',
  'X5',
  'C14',
  'A20',
  'PS650',
  'AH18',
  'R900S',
  'CCTV',
  'WIFI',
  'THK',
  'DK',
  'HCM',
  'COD',
  'OEM',
  'LD',
  'MS',
  'TH',
  'UV',
  'MINI',
  'GEN',
  'ULTRA',
  'SMART',
  'RAM',
  'ROM',
  'GB',
  'MAH',
]);

function stripEmojisAndSymbols(text) {
  return String(text || '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{200D}]/gu, ' ')
    .replace(/[•●▪▫★☆✦✧❖►▶✔✓✕✖]/g, ' ')
    .replace(/[【】（）《》「」『』]/g, ' ');
}

function toNaturalVietnameseCase(text) {
  const tokens = text.split(/\s+/).filter(Boolean);
  return tokens
    .map((token, idx) => {
      const bare = token.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
      const upperBare = bare.toUpperCase();
      if (PRESERVED_ACRONYMS.has(upperBare)) {
        return token.replace(bare, upperBare);
      }
      if (/^\d+[A-Za-z]+$/.test(bare) || /^[A-Za-z]+\d+[A-Za-z0-9]*$/.test(bare)) {
        return token.replace(bare, upperBare);
      }
      const lower = token.toLocaleLowerCase('vi-VN');
      if (idx === 0) {
        return lower.replace(/\p{L}/u, (c) => c.toLocaleUpperCase('vi-VN'));
      }
      return lower;
    })
    .join(' ');
}

export function sanitizeMerchantTitle(rawName) {
  let title = String(rawName || '')
    .replace(/[(\（][^)\）]*(?:quà tặng|tặng kèm|tặng pk|freeship|giá tốt|giao nhanh)[^)\）]*[)\）]/gi, ' ')
    .replace(/\[[^\]]*(?:hỏa tốc|freeship|free ship|tặng|quà|giảm|sale|khuyến mãi|chính hãng|loại tốt|new|hot|sẵn hàng|fullbox|giá tốt|giá rẻ)[^\]]*\]/gi, ' ');

  title = stripEmojisAndSymbols(title)
    .replace(/(?:tặng\s*pk|tặng\s*kèm[^,|–-]*|quà\s*tặng[^,|–-]*)/gi, ' ')
    .replace(/\b(?:sẵn hàng|new\s*20\d{2}|new\s*\d{2}\/\d{2}|freeship|miễn phí vận chuyển|giá tốt|giao nhanh|giá rẻ|siêu rẻ|xả kho|hotrend|hot trend|mua ngay)\b/gi, ' ')
    .replace(/\|[^|]*(?:giá tốt|giao nhanh|freeship|giá rẻ|mẫu mới|tặng\s*pk)[^|]*/gi, ' ');

  // Clean stray bracket punctuation and repeated separators
  title = title
    .replace(/\[\s*1\s*cặp\s*\]/gi, '1 cặp')
    .replace(/[“”"]/g, '')
    .replace(/\s*[,;|–-]+\s*$/g, '')
    .replace(/^\s*[-–,;|+]+\s*/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  // Fix excessive ALL-CAPS titles (> 60% uppercase letters)
  const letters = title.match(/\p{L}/gu) || [];
  const upperLetters = title.match(/\p{Lu}/gu) || [];
  if (letters.length >= 8 && upperLetters.length / letters.length > 0.6) {
    title = toNaturalVietnameseCase(title);
  }

  if (!title) {
    title = String(rawName || 'Sản phẩm chính hãng').trim();
  }

  // Trim cleanly at word boundary within Google's 150-char limit
  if (title.length > 150) {
    const sliced = title.slice(0, 149);
    const lastSpace = sliced.lastIndexOf(' ');
    title = (lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).replace(/[,;.\s-]+$/, '');
  }

  return title;
}

export function getGoogleProductCategory(categoryName, productName = '') {
  const combined = normalizeHeaderKey(`${categoryName || ''} ${productName || ''}`);
  if (
    combined.includes('ba banh') ||
    combined.includes('3 banh') ||
    combined.includes('nguoi gia') ||
    combined.includes('khuyet tat')
  ) {
    return '3512';
  }
  if (combined.includes('xe dap') || combined.includes('xe dien')) {
    return '1026';
  }
  if (combined.includes('mu bao hiem') || combined.includes('non bao hiem')) {
    return '2110';
  }
  if (combined.includes('dien thoai') || combined.includes('smartphone')) {
    return '267';
  }
  if (combined.includes('may tinh ban') || combined.includes('may tinh')) {
    return '325';
  }
  if (combined.includes('do an vat') || combined.includes('an vat')) {
    return '423';
  }
  return '';
}

export function buildProductDescription(product) {
  if (product.description && product.description.trim()) {
    const cleaned = stripEmojisAndSymbols(product.description.trim())
      .replace(/^mô\s*tả\s*sản\s*phẩm\s*[:–-]?\s*/i, '')
      .replace(/[-=_*~#]{4,}/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim();
    if (cleaned.length >= 40) {
      return cleaned;
    }
  }
  const cleanTitle = sanitizeMerchantTitle(product.name);
  const pricePhrase =
    product.salePrice > 0 ? `Giá tham khảo ${product.priceText}` : 'Giá ưu đãi mới nhất';
  return `${cleanTitle} thuộc danh mục ${product.categoryName} được tổng hợp tại ${SITE_NAME}. ${pricePhrase} (${product.soldCountLabel}). Miễn phí vận chuyển toàn quốc theo chương trình ưu đãi, hỗ trợ trả hàng và hoàn tiền 15 ngày.`;
}

export function buildConciseProductTitle(rawName, maxChars = 58) {
  const clean = sanitizeMerchantTitle(rawName)
    .replace(/\s*[|–—]+\s*/g, ' - ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!clean) return 'Sản phẩm chính hãng';
  if (clean.length <= maxChars) return clean;

  const sliced = clean.slice(0, maxChars);
  const lastSpace = sliced.lastIndexOf(' ');
  const trimmed = lastSpace >= Math.floor(maxChars * 0.55) ? sliced.slice(0, lastSpace) : sliced;
  return trimmed.replace(/[,;:.|\-–—\s]+$/g, '').trim() || clean.slice(0, maxChars).trim();
}

export function buildProductMetaDescription(product) {
  const shortName = buildConciseProductTitle(product.name, 52);
  const discount =
    product.originalPrice && product.salePrice > 0 && product.originalPrice > product.salePrice
      ? Math.round(((product.originalPrice - product.salePrice) / product.originalPrice) * 100)
      : 0;
  const priceSummary =
    product.salePrice > 0
      ? `giá ${product.priceText}${discount > 0 ? ` (giảm ${discount}%)` : ''}`
      : 'giá ưu đãi mới nhất';

  let highlight = '';
  if (product.description && String(product.description).trim()) {
    const cleanedDesc = stripEmojisAndSymbols(String(product.description).trim())
      .replace(/^mô\s*tả\s*sản\s*phẩm\s*[:–-]?\s*/i, '')
      .replace(/[-=_*~#]{3,}/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim();
    if (cleanedDesc.length >= 20) {
      highlight = cleanedDesc;
    }
  }

  if (!highlight) {
    const titleParts = sanitizeMerchantTitle(product.name)
      .split(/[,|]+/)
      .map((part) => part.trim())
      .filter((part) => part.length > 3);
    if (titleParts.length > 1) {
      highlight = titleParts.slice(1).join(', ');
    }
  }

  const base = `${shortName} ${priceSummary} (${product.soldCountLabel}).`;
  const suffix = highlight
    ? `${highlight}. Miễn phí vận chuyển, đổi trả 15 ngày.`
    : `Danh mục ${product.categoryName}, miễn phí vận chuyển, đổi trả 15 ngày tại ${SITE_NAME}.`;

  const combined = `${base} ${suffix}`.replace(/\.\s*\./g, '.').replace(/\s{2,}/g, ' ').trim();
  if (combined.length <= 158) return combined;

  const sliced = combined.slice(0, 155);
  const lastSpace = sliced.lastIndexOf(' ');
  const trimmed = lastSpace > 100 ? sliced.slice(0, lastSpace) : sliced;
  return `${trimmed.replace(/[,;:.|\-–—\s]+$/g, '').trim()}...`;
}

export const DEFAULT_SHOPEE_AFFILIATE_ID = '17337660318';
export const SHOPEE_AFFILIATE_ID =
  String(
    process.env.SHOPEE_AFFILIATE_ID ||
      process.env.VITE_SHOPEE_AFFILIATE_ID ||
      DEFAULT_SHOPEE_AFFILIATE_ID,
  ).trim() || DEFAULT_SHOPEE_AFFILIATE_ID;

export function buildShopeeAffiliateUrl(rawUrl, affiliateId = SHOPEE_AFFILIATE_ID) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';

  const normalized = trimmed.startsWith('http')
    ? trimmed
    : trimmed.includes('.') && !trimmed.includes(' ')
      ? `https://${trimmed}`
      : '';

  if (!normalized || !normalized.startsWith('http')) return '';

  const cleanAffId =
    String(affiliateId || '').replace(/[^\d]/g, '') || DEFAULT_SHOPEE_AFFILIATE_ID;

  try {
    const parsed = new URL(normalized);
    const host = parsed.hostname.toLowerCase();

    if (host === 's.shopee.vn' || host === 'shope.ee') {
      if (parsed.pathname.startsWith('/an_redir')) {
        if (!parsed.searchParams.get('affiliate_id')) {
          parsed.searchParams.set('affiliate_id', cleanAffId);
        }
        if (!parsed.searchParams.get('sub_id')) {
          parsed.searchParams.set('sub_id', 'haobabanhshop');
        }
        return parsed.toString();
      }
      return parsed.toString();
    }

    if (host === 'shopee.vn' || host.endsWith('.shopee.vn')) {
      const utmSource = parsed.searchParams.get('utm_source') || '';
      const mmpPid = parsed.searchParams.get('mmp_pid') || '';
      const existingAffId = parsed.searchParams.get('affiliate_id') || '';

      if (
        existingAffId ||
        utmSource.startsWith('an_') ||
        mmpPid.startsWith('an_')
      ) {
        return parsed.toString();
      }

      parsed.searchParams.delete('sp_atk');
      parsed.searchParams.delete('xptdk');

      const redir = new URL('https://s.shopee.vn/an_redir');
      redir.searchParams.set('origin_link', parsed.toString());
      redir.searchParams.set('affiliate_id', cleanAffId);
      redir.searchParams.set('sub_id', 'haobabanhshop');
      return redir.toString();
    }

    return parsed.toString();
  } catch {
    return normalized;
  }
}

export function normalizeProductImageUrl(rawImage) {
  const trimmed = String(rawImage || '').trim();
  if (!trimmed || (!trimmed.startsWith('http') && !trimmed.startsWith('/'))) {
    return '';
  }
  if (trimmed.startsWith('/')) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.hostname.endsWith('susercontent.com')) {
      parsed.protocol = 'https:';
      if (
        parsed.pathname.startsWith('/file/') &&
        !/\.(?:jpe?g|png|webp|gif|bmp|tiff)$/i.test(parsed.pathname)
      ) {
        parsed.pathname = `${parsed.pathname}.jpg`;
      }
    }
    return parsed.toString();
  } catch {
    return trimmed;
  }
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

  const findLinkCol = (...candidates) => {
    const isImageHeader = (h) =>
      /\b(hinh anh|anh san pham|anh|image|hinh)\b/.test(h);
    for (const candidate of candidates) {
      const exactIdx = headers.findIndex((h) => !isImageHeader(h) && h === candidate);
      if (exactIdx >= 0) return exactIdx;
    }
    for (const candidate of candidates) {
      const escaped = candidate.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const wordRegex = new RegExp(`(^|\\s)${escaped}(\\s|$)`);
      const wordIdx = headers.findIndex((h) => !isImageHeader(h) && wordRegex.test(h));
      if (wordIdx >= 0) return wordIdx;
    }
    return headers.findIndex(
      (h) => !isImageHeader(h) && candidates.some((c) => c.length >= 4 && h.includes(c)),
    );
  };

  const colCategory = findCol('danh muc');
  const colName = findCol('ten san pham', 'ten');
  const colPrice = findCol('gia ban', 'gia');
  const colOriginalPrice = findCol('gia goc');
  const colSold = findCol('luot ban', 'da ban');
  const colAffiliateLink = findLinkCol('link affiliate', 'link aff', 'affiliate');
  const colProductLink = findLinkCol('link san pham', 'san pham url', 'link goc', 'link', 'url');
  const imageCols = headers
    .map((h, idx) => ({ h, idx }))
    .filter(
      ({ h }) =>
        /\b(hinh anh|anh san pham|anh|image|hinh)\b/.test(h) &&
        !h.includes('danh muc'),
    )
    .map(({ idx }) => idx);
  const colBadge = findCol('nhan', 'tag', 'badge');
  const colGroupId = findCol('groupid', 'group id', 'group_id', 'ma nhom', 'nhom san pham', 'nhom');
  const colDescription = findCol('mo ta san pham', 'mo ta', 'chi tiet', 'ghi chu', 'description');
  const colDup = findCol('loc trung');

  const EXPLICIT_SKU_GROUP_OVERRIDES = {
    'HBB-0005': {
      groupId: 'g-force-c14',
      preferredSlug: 'xe-dap-dien-tro-luc-g-force-c14',
    },
    'HBB-0002': {
      groupId: 'hotgirl-new-sk8',
      preferredSlug: 'xe-dien-hotgirl-new-sk8',
    },
    'HBB-0012': {
      groupId: 'hotgirl-new-sk8',
      preferredSlug: 'xe-dien-hotgirl-new-sk8',
    },
  };

  const AUTO_MODEL_GROUP_RULES = [
    {
      groupId: 'g-force-c14',
      preferredSlug: 'xe-dap-dien-tro-luc-g-force-c14',
      pattern: /\bg[\s-]*force\b.*\bc14\b/i,
    },
    {
      groupId: 'hotgirl-new-sk8',
      preferredSlug: 'xe-dien-hotgirl-new-sk8',
      pattern: /\bhot\s*girll?\b.*\bsk8\b|\bnew\s*sk8\b/i,
    },
    {
      groupId: 'osaka-x5-pro',
      preferredSlug: 'xe-dien-3-banh-osaka-x5-pro',
      pattern: /\bosaka\b.*\bx5\b/i,
    },
    {
      groupId: 'xe-dien-3-banh-f68',
      preferredSlug: 'xe-dien-3-banh-f68',
      pattern: /(?:3\s*banh|ba\s*banh).*\bf68\b/i,
    },
    {
      groupId: 'xe-dien-3-banh-super-r',
      preferredSlug: 'xe-dien-3-banh-super-r',
      pattern: /(?:3\s*banh|ba\s*banh).*\bsuper\s*r\b/i,
    },
    {
      groupId: 'xaming-a8',
      preferredSlug: 'xe-dap-tre-em-xaming-a8',
      pattern: /\bxaming\b.*\ba8\b/i,
    },
    {
      groupId: 'samsung-galaxy-j2-prime',
      preferredSlug: 'dien-thoai-samsung-galaxy-j2-prime',
      pattern: /\bj2\s*prime\b|\bg532\b/i,
    },
    {
      groupId: 'samsung-galaxy-j7-prime',
      preferredSlug: 'dien-thoai-samsung-galaxy-j7-prime',
      pattern: /\bj7\s*prime\b/i,
    },
    {
      groupId: 'samsung-galaxy-j6-plus',
      preferredSlug: 'dien-thoai-samsung-galaxy-j6-plus',
      pattern: /\bj6\s*plus\b/i,
    },
    {
      groupId: 'oppo-a3s',
      preferredSlug: 'dien-thoai-oppo-a3s',
      pattern: /\boppo\s*a3s\b/i,
    },
    {
      groupId: 'iphone-17e-256gb',
      preferredSlug: 'dien-thoai-apple-iphone-17e-256gb',
      pattern: /\biphone\s*17e\b/i,
    },
    {
      groupId: 'samsung-galaxy-a17-5g',
      preferredSlug: 'dien-thoai-samsung-galaxy-a17-5g',
      pattern: /\bgalaxy\s*a17\b/i,
    },
    {
      groupId: 'qkz-ak6',
      preferredSlug: 'tai-nghe-qkz-ak6',
      pattern: /\bqkz\b.*\bak6\b/i,
    },
    {
      groupId: 'remote-magcubic-hy300',
      preferredSlug: 'remote-may-chieu-mini-magcubic-hy300',
      pattern: /\bmagcubic\b.*\bhy300\b/i,
    },
  ];

  const normalizeAsciiLower = (text) =>
    String(text || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .toLowerCase();

  const buildCoreProductKey = (name) =>
    normalizeAsciiLower(name)
      .replace(/\[[^\]]*\]/g, ' ')
      .replace(/[(（][^)）]*[)）]/g, ' ')
      .replace(/【[^】]*】/g, ' ')
      .replace(
        /\b(?:hoa\s*toc(?:\s*(?:hcm|tp\.?\s*hcm|hn|ha\s*noi|2h))?|chinh\s*hang|2024|2025|2026|bo\s*cop|tien\s*loi|moi\s*nhat|mau\s*moi|ban\s*moi\s*nhat|cao\s*cap|gia\s*re|gia\s*tot|sieu\s*re|freeship|free\s*ship|bh\s*\d+\s*(?:thang)?|bao\s*hanh\s*\d+\s*(?:thang)?|hang\s*order|order|oder|hang\s*xin|loai\s*tot|full\s*box|fullbox|san\s*hang|tang\s*pk|tang\s*kem|qua\s*tang|hotrend|hottrend|hot\s*trend|mall|new)\b/g,
        ' ',
      )
      .replace(/[^a-z0-9]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const resolveProductGroup = (sku, name, categorySlug, explicitGroupId) => {
    if (explicitGroupId) {
      const normalizedGroup = createSlug(explicitGroupId, 60);
      if (normalizedGroup) {
        return { groupId: normalizedGroup };
      }
    }

    const skuOverride = EXPLICIT_SKU_GROUP_OVERRIDES[sku.toUpperCase()];
    if (skuOverride) return skuOverride;

    const asciiName = normalizeAsciiLower(name);
    for (const rule of AUTO_MODEL_GROUP_RULES) {
      if (rule.pattern.test(asciiName)) {
        return { groupId: rule.groupId, preferredSlug: rule.preferredSlug };
      }
    }

    const coreKey = buildCoreProductKey(name);
    if (coreKey.length >= 8) {
      return { groupId: `${categorySlug}::${coreKey}` };
    }

    return { groupId: `single-${sku.toLowerCase()}` };
  };

  const buildOfferDifferenceLabel = (item) => {
    const raw = item.name;
    const ascii = normalizeAsciiLower(raw);
    const highlights = [];

    if (/hoa\s*toc.*hcm/.test(ascii)) highlights.push('Hỏa tốc HCM');
    else if (/hoa\s*toc/.test(ascii)) highlights.push('Giao hỏa tốc');

    if (/chinh\s*hang|\bmall\b/.test(ascii)) highlights.push('Bản Chính hãng');
    if (/zp\/a/.test(ascii)) highlights.push('Bản ZP/A');
    if (/visai|vi\s*sai/.test(ascii)) highlights.push('Cầu vi sai chống lật');
    if (/3\s*che\s*do|ba\s*che\s*do/.test(ascii)) highlights.push('3 chế độ lái');

    const wattMatch = raw.match(/\b(\d{3,4})\s*w\b/i);
    if (wattMatch) highlights.push(`Động cơ ${wattMatch[1]}W`);

    if (/4\s*binh.*48v\s*15ah|48v\s*15ah/.test(ascii)) {
      highlights.push('4 bình 48V-15Ah / Pin Lithium');
    } else if (/pin\s*lithium/.test(ascii)) {
      highlights.push('Pin Lithium');
    } else if (/newber/.test(ascii)) {
      highlights.push('Mẫu Newber');
    }

    const yearMatch = raw.match(/\b(2026|2025)\b/);
    if (yearMatch) highlights.push(`Bản ${yearMatch[1]}`);

    const bhMatch = ascii.match(/(?:bh|bao\s*hanh)\s*(\d+)\s*thang/);
    if (bhMatch && highlights.length < 3) highlights.push(`BH ${bhMatch[1]} tháng`);

    if (/order|oder/.test(ascii)) highlights.push('Hàng Order');
    if (/tan\s*trang/.test(ascii)) highlights.push('Máy tân trang đẹp 95–99%');
    else if (/may\s*cu|da\s*qua\s*su\s*dung/.test(ascii)) highlights.push('Máy đã qua sử dụng');

    if (/tang\s*(?:kem\s*)?(?:cap\s*sac|kinh|pk|phu\s*kien)/.test(ascii) && highlights.length < 3) {
      highlights.push('Tặng phụ kiện');
    }

    const uniqueHighlights = Array.from(new Set(highlights)).slice(0, 3);
    return uniqueHighlights.length > 0
      ? uniqueHighlights.join(' · ')
      : item.shopLabel || 'Phiên bản tiêu chuẩn';
  };

  const seenUrlsByCategory = new Set();
  const usedRawSlugs = new Set();
  const rawProducts = [];

  for (let i = 1; i < matrix.length; i++) {
    const row = matrix[i];
    if (!row || row.length < 4) continue;

    const categoryName =
      (colCategory >= 0 ? row[colCategory] : row[0] || '').trim() || 'Sản phẩm khác';
    const name = (colName >= 0 ? row[colName] : row[1] || '').trim();
    const rawPrice = (colPrice >= 0 ? row[colPrice] : row[2] || '').trim();
    const rawOriginalPrice = colOriginalPrice >= 0 ? (row[colOriginalPrice] || '').trim() : '';
    const rawSold = (colSold >= 0 ? row[colSold] : row[3] || '').trim();
    const rawAffiliateCell =
      colAffiliateLink >= 0 ? (row[colAffiliateLink] || '').trim() : '';
    const rawProductCell =
      colProductLink >= 0 ? (row[colProductLink] || '').trim() : (row[4] || '').trim();
    const rawLink = rawAffiliateCell || rawProductCell;
    const affiliateUrl = buildShopeeAffiliateUrl(rawLink);
    const rawImageCells =
      imageCols.length > 0
        ? imageCols.map((idx) => (row[idx] || '').trim())
        : [(row[5] || '').trim()];
    const images = rawImageCells
      .flatMap((cell) => cell.split(/[\n,;]+/))
      .map((item) => normalizeProductImageUrl(item))
      .filter(Boolean);
    const image = images[0] || '';
    const explicitBadge = colBadge >= 0 ? row[colBadge] : undefined;
    const explicitGroupId = colGroupId >= 0 ? (row[colGroupId] || '').trim() : '';
    const description = colDescription >= 0 ? (row[colDescription] || '').trim() : '';
    const dupMarker = colDup >= 0 ? (row[colDup] || '').trim() : '';

    if (!name || !affiliateUrl || !affiliateUrl.startsWith('http')) continue;

    const categorySlug = slugifyCategory(categoryName);
    const dedupeKey = `${categorySlug}::${affiliateUrl}`;
    if (seenUrlsByCategory.has(dedupeKey)) continue;
    if (dupMarker === '2' && rawProducts.some((p) => p.affiliateUrl === affiliateUrl)) continue;
    seenUrlsByCategory.add(dedupeKey);

    const salePrice = parseVndNumber(rawPrice);
    const originalPrice = rawOriginalPrice ? parseVndNumber(rawOriginalPrice) : undefined;
    const { count: soldCountNumber, label: soldCountLabel } = parseSoldCount(rawSold);

    const sku = `HBB-${String(i).padStart(4, '0')}`;
    const baseSlug = createSlug(name, 65) || `san-pham-${sku.toLowerCase()}`;
    let rawSlug = baseSlug;
    if (usedRawSlugs.has(rawSlug)) {
      rawSlug = `${truncateSlugAtWordBoundary(baseSlug, 55)}-${sku.toLowerCase()}`;
    }
    usedRawSlugs.add(rawSlug);

    const isOfficial =
      name.toLowerCase().includes('chính hãng') || name.toLowerCase().includes('mall');
    const groupMeta = resolveProductGroup(sku, name, categorySlug, explicitGroupId);

    rawProducts.push({
      id: `sheet-row-${i}`,
      sku,
      slug: rawSlug,
      groupId: groupMeta.groupId,
      canonicalSlug: rawSlug,
      aliasSlugs: [],
      mergedSkus: [sku],
      groupOffers: [],
      name,
      categoryName,
      categorySlug,
      salePrice,
      priceText: formatVnd(salePrice),
      originalPrice: originalPrice && originalPrice > salePrice ? originalPrice : undefined,
      soldCountNumber,
      soldCountLabel,
      badge: inferBadge(explicitBadge, soldCountNumber, salePrice, originalPrice, i),
      shopLabel: isOfficial ? 'Chính hãng' : 'Gian hàng uy tín',
      affiliateUrl,
      image,
      images,
      description: description || undefined,
      rowIndex: i,
      preferredGroupSlug: groupMeta.preferredSlug,
      isOfficial,
    });
  }

  const groupedMap = new Map();
  for (const item of rawProducts) {
    const existing = groupedMap.get(item.groupId);
    if (existing) existing.push(item);
    else groupedMap.set(item.groupId, [item]);
  }

  const representativeScore = (item) => {
    const base = item.soldCountNumber > 0 ? item.soldCountNumber : 0;
    const officialBoost = item.isOfficial ? base + 100 : 0;
    return base + officialBoost;
  };

  const finalUsedSlugs = new Set();
  const deduplicated = [];

  for (const [groupId, members] of groupedMap.entries()) {
    const firstRowIndex = Math.min(...members.map((m) => m.rowIndex));
    const sortedMembers = [...members].sort((a, b) => {
      const aHasVisualAndPrice = a.image && a.salePrice > 0 ? 1 : 0;
      const bHasVisualAndPrice = b.image && b.salePrice > 0 ? 1 : 0;
      if (bHasVisualAndPrice !== aHasVisualAndPrice) {
        return bHasVisualAndPrice - aHasVisualAndPrice;
      }

      const scoreDiff = representativeScore(b) - representativeScore(a);
      if (scoreDiff !== 0) return scoreDiff;

      if (b.soldCountNumber !== a.soldCountNumber) {
        return b.soldCountNumber - a.soldCountNumber;
      }

      if (a.salePrice > 0 && b.salePrice > 0 && a.salePrice !== b.salePrice) {
        return a.salePrice - b.salePrice;
      }

      return a.rowIndex - b.rowIndex;
    });

    const rep = sortedMembers[0];
    const preferredSlug = members.find((m) => m.preferredGroupSlug)?.preferredGroupSlug;
    let canonicalSlug =
      members.length > 1
        ? preferredSlug ||
          createSlug(rep.name.replace(/[-–]\s*(?:h[aà]ng\s*)?o(?:r)?der\b/gi, ' '), 65) ||
          rep.slug
        : rep.slug;

    if (finalUsedSlugs.has(canonicalSlug)) {
      canonicalSlug = `${truncateSlugAtWordBoundary(canonicalSlug, 55)}-${rep.sku.toLowerCase()}`;
    }
    finalUsedSlugs.add(canonicalSlug);

    const aliasSlugs = Array.from(
      new Set(
        members
          .map((m) => m.slug)
          .filter((s) => s && s.toLowerCase() !== canonicalSlug.toLowerCase()),
      ),
    );
    const mergedSkus = Array.from(new Set(members.map((m) => m.sku)));
    const mergedDescription =
      rep.description || members.find((m) => m.description)?.description;

    const groupOffers = sortedMembers.map((member, idx) => ({
      id: member.id,
      sku: member.sku,
      originalSlug: member.slug,
      name: member.name,
      differenceLabel: buildOfferDifferenceLabel(member),
      salePrice: member.salePrice,
      priceText: member.priceText,
      originalPrice: member.originalPrice,
      soldCountNumber: member.soldCountNumber,
      soldCountLabel: member.soldCountLabel,
      shopLabel: member.shopLabel,
      affiliateUrl: member.affiliateUrl,
      image: member.image || rep.image,
      isRepresentative: idx === 0,
    }));

    const { rowIndex: _r, preferredGroupSlug: _p, isOfficial: _o, ...repClean } = rep;
    deduplicated.push({
      firstRowIndex,
      product: {
        ...repClean,
        slug: canonicalSlug,
        groupId,
        canonicalSlug,
        aliasSlugs,
        mergedSkus,
        groupOffers,
        description: mergedDescription,
      },
    });
  }

  deduplicated.sort((a, b) => a.firstRowIndex - b.firstRowIndex);
  return deduplicated.map((entry) => entry.product);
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

export function buildOrganizationJsonLd(origin) {
  const cleanOrigin = String(origin || DEFAULT_ORIGIN).replace(/\/$/, '');
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    url: `${cleanOrigin}/`,
    logo: `${cleanOrigin}${DEFAULT_OG_IMAGE_PATH}`,
    telephone: CONTACT_DETAILS.phoneE164,
    email: CONTACT_DETAILS.email,
    address: {
      '@type': 'PostalAddress',
      streetAddress: CONTACT_DETAILS.streetAddress,
      addressLocality: CONTACT_DETAILS.locality,
      addressCountry: CONTACT_DETAILS.country,
    },
    contactPoint: {
      '@type': 'ContactPoint',
      telephone: CONTACT_DETAILS.phoneE164,
      contactType: 'customer service',
      areaServed: 'VN',
      availableLanguage: ['Vietnamese'],
    },
    sameAs: CONTACT_DETAILS.socialUrls,
  };
}

export function buildProductJsonLd(product, origin) {
  const cleanOrigin = String(origin || DEFAULT_ORIGIN).replace(/\/$/, '');
  const productUrl = `${cleanOrigin}/san-pham/${product.slug}`;
  const rawImages =
    Array.isArray(product.images) && product.images.length > 0
      ? product.images
      : product.image
        ? [product.image]
        : [];
  const uniqueImages = Array.from(
    new Set(
      rawImages.map((img) =>
        img.startsWith('http') ? img : `${cleanOrigin}${img}`,
      ),
    ),
  );
  const priceValidUntil = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: sanitizeMerchantTitle(product.name),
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

  schema.image =
    uniqueImages.length > 0
      ? uniqueImages
      : [`${cleanOrigin}${DEFAULT_OG_IMAGE_PATH}`];

  schema.offers = {
    '@type': 'Offer',
    url: productUrl,
    priceCurrency: 'VND',
    price: String(product.salePrice > 0 ? product.salePrice : 0),
    priceValidUntil,
    itemCondition: 'https://schema.org/NewCondition',
    availability: 'https://schema.org/InStock',
    shippingDetails: {
      '@type': 'OfferShippingDetails',
      shippingRate: {
        '@type': 'MonetaryAmount',
        value: '0',
        currency: 'VND',
      },
      shippingDestination: {
        '@type': 'DefinedRegion',
        addressCountry: 'VN',
      },
      deliveryTime: {
        '@type': 'ShippingDeliveryTime',
        handlingTime: {
          '@type': 'QuantitativeValue',
          minValue: 0,
          maxValue: 1,
          unitCode: 'DAY',
        },
        transitTime: {
          '@type': 'QuantitativeValue',
          minValue: 1,
          maxValue: 5,
          unitCode: 'DAY',
        },
      },
    },
    hasMerchantReturnPolicy: {
      '@type': 'MerchantReturnPolicy',
      applicableCountry: 'VN',
      returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
      merchantReturnDays: 15,
      returnMethod: 'https://schema.org/ReturnByMail',
      returnFees: 'https://schema.org/FreeReturn',
      merchantReturnLink: `${cleanOrigin}/chinh-sach-tra-hang-hoan-tien`,
    },
    seller: {
      '@type': 'Organization',
      name: SITE_NAME,
    },
  };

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

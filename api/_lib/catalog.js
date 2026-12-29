import fs from 'node:fs/promises';
import path from 'node:path';
import Papa from 'papaparse';
import {
  createSlug,
  findCategoryBySlug,
  findProductBySlug,
  getProductSlug,
  normalizeSlugParam,
  slugifyCategory,
  toBasicVietnameseSlug,
  truncateSlugAtWordBoundary,
} from './slug.js';

import {
  DEFAULT_PRODUCT_DESCRIPTION_FALLBACK,
  sanitizeProductText,
} from './sanitizeProductText.js';

export {
  DEFAULT_PRODUCT_DESCRIPTION_FALLBACK,
  createSlug,
  findCategoryBySlug,
  findProductBySlug,
  getProductSlug,
  normalizeSlugParam,
  sanitizeProductText,
  slugifyCategory,
  toBasicVietnameseSlug,
  truncateSlugAtWordBoundary,
};

export const DEFAULT_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1zSlKAGCCpZhncsx1W5XEmdW1AT_YX7N1QgNt4JgjGDo/gviz/tq?tqx=out:csv&sheet=SanPham';

export const SITE_NAME = 'Hào Ba Bánh Shop';
export const DEFAULT_ORIGIN = 'https://www.haobabanh.com';
export const DEFAULT_OG_IMAGE_PATH = '/src/assets/images/og_haobabanh_shop_1796956395217.jpg';

export const CONTACT_DETAILS = {
  phoneDisplay: '0932 574 379',
  phoneE164: '+84932574379',
  zaloDisplay: '0932 574 379',
  zaloUrl: 'https://zalo.me/0932574379',
  email: 'doxuanhao@gmail.com',
  streetAddress: '101/29/10/10 Đường ĐT 7-3, Ấp 4, xã Đông Thạnh, huyện Hóc Môn',
  locality: 'Thành phố Hồ Chí Minh',
  country: 'VN',
  fullAddress:
    '101/29/10/10 Đường ĐT 7-3, Ấp 4, xã Đông Thạnh, huyện Hóc Môn, Thành phố Hồ Chí Minh, Việt Nam',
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



const INDUSTRY_DISPLAY_ORDER = [
  'xe-dien',
  'cong-nghe',
  'gia-dung-thong-minh',
  'noi-that-goc-lam-viec',
  'qua-tet-doi-song',
];

export function extractCategories(products) {
  const industryMap = new Map();
  for (const item of products) {
    const indSlug = item.industrySlug || item.categorySlug;
    const indName = item.industryName || item.categoryName;
    if (!indSlug) continue;

    let entry = industryMap.get(indSlug);
    if (!entry) {
      entry = { slug: indSlug, name: indName, count: 0, subs: new Map() };
      industryMap.set(indSlug, entry);
    }
    entry.count += 1;

    if (item.categorySlug && item.categorySlug !== indSlug) {
      const existingSub = entry.subs.get(item.categorySlug);
      if (existingSub) {
        existingSub.count += 1;
      } else {
        entry.subs.set(item.categorySlug, {
          slug: item.categorySlug,
          name: item.categoryName,
          count: 1,
          level: 2,
          parentSlug: indSlug,
          parentName: indName,
        });
      }
    }
  }

  const ordered = Array.from(industryMap.values()).sort((a, b) => {
    const ia = INDUSTRY_DISPLAY_ORDER.indexOf(a.slug);
    const ib = INDUSTRY_DISPLAY_ORDER.indexOf(b.slug);
    if (ia >= 0 && ib >= 0) return ia - ib;
    if (ia >= 0) return -1;
    if (ib >= 0) return 1;
    return b.count - a.count;
  });

  const result = [];
  const seen = new Set();
  for (const group of ordered) {
    if (!seen.has(group.slug)) {
      seen.add(group.slug);
      result.push({
        slug: group.slug,
        name: group.name,
        count: group.count,
        level: 1,
      });
    }
    const subs = Array.from(group.subs.values()).sort((a, b) => b.count - a.count);
    for (const sub of subs) {
      if (!seen.has(sub.slug)) {
        seen.add(sub.slug);
        result.push(sub);
      }
    }
  }
  return result;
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
    const sheetName = parsed.searchParams.get('sheet')?.trim() || null;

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
      if (sheetName) {
        gvizUrl.searchParams.set('sheet', sheetName);
      } else if (gid) {
        gvizUrl.searchParams.set('gid', gid);
      }

      if (sheetName) {
        return [gvizUrl.toString()];
      }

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

function extractShopeeIdsFromUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return {};

  let target = trimmed;
  try {
    const parsed = new URL(trimmed);
    const originLink = parsed.searchParams.get('origin_link');
    if (originLink) {
      target = originLink;
    }
  } catch {
    // Keep raw target string
  }

  const dotMatch = target.match(/-i\.(\d+)\.(\d+)/i);
  if (dotMatch) {
    return { shopId: dotMatch[1], itemId: dotMatch[2] };
  }

  const productPathMatch = target.match(/\/product\/(\d+)\/(\d+)/i);
  if (productPathMatch) {
    return { shopId: productPathMatch[1], itemId: productPathMatch[2] };
  }

  return {};
}

function sanitizeIdToken(value) {
  return String(value || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .toLowerCase();
}

function buildUniqueSlug(baseSlug, usedSlugs, itemId, shopId, sku) {
  if (!usedSlugs.has(baseSlug)) {
    usedSlugs.add(baseSlug);
    return { slug: baseSlug, wasDisambiguated: false };
  }

  const cleanItemId = sanitizeIdToken(itemId);
  const cleanShopId = sanitizeIdToken(shopId);
  const cleanSku = sanitizeIdToken(sku);

  const suffixCandidates = [
    cleanItemId,
    cleanShopId && cleanItemId ? `${cleanShopId}-${cleanItemId}` : '',
    cleanSku,
  ].filter(Boolean);

  for (const suffix of suffixCandidates) {
    const maxBase = Math.max(18, 65 - suffix.length - 1);
    const candidate = `${truncateSlugAtWordBoundary(baseSlug, maxBase)}-${suffix}`;
    if (!usedSlugs.has(candidate)) {
      usedSlugs.add(candidate);
      return { slug: candidate, wasDisambiguated: true };
    }
  }

  let counter = 2;
  while (usedSlugs.has(`${truncateSlugAtWordBoundary(baseSlug, 58)}-${counter}`)) {
    counter += 1;
  }
  const fallback = `${truncateSlugAtWordBoundary(baseSlug, 58)}-${counter}`;
  usedSlugs.add(fallback);
  return { slug: fallback, wasDisambiguated: true };
}

function parseVndNumber(raw) {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  if (!digits) return 0;
  return Number.parseInt(digits, 10) || 0;
}

export function parsePriceField(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) {
    return { salePrice: 0, maxPrice: undefined, priceText: 'Xem giá ưu đãi', isPriceRange: false };
  }

  const rangeParts = trimmed
    .split(/\s*(?:[-–—~]|đến)\s*/i)
    .map((part) => part.trim())
    .filter(Boolean);

  if (rangeParts.length === 2) {
    const first = parseVndNumber(rangeParts[0]);
    const second = parseVndNumber(rangeParts[1]);
    if (first > 0 && second > 0) {
      const low = Math.min(first, second);
      const high = Math.max(first, second);
      if (high > low) {
        return {
          salePrice: low,
          maxPrice: high,
          priceText: `${formatVnd(low)} - ${formatVnd(high)}`,
          isPriceRange: true,
        };
      }
      return { salePrice: low, maxPrice: undefined, priceText: formatVnd(low), isPriceRange: false };
    }
  }

  const single = parseVndNumber(trimmed);
  if (single > 0) {
    return { salePrice: single, maxPrice: undefined, priceText: formatVnd(single), isPriceRange: false };
  }
  return { salePrice: 0, maxPrice: undefined, priceText: 'Xem giá ưu đãi', isPriceRange: false };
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

function parseExplicitBadge(explicitBadge) {
  if (!explicitBadge) return undefined;
  const normalized = normalizeHeaderKey(explicitBadge);
  if (normalized === 'deal hot') return 'Deal hot';
  if (normalized === 'ban chay') return 'Bán chạy';
  if (normalized === 'giam sau') return 'Giảm sâu';
  return undefined;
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
  let title = sanitizeProductText(rawName, { field: 'title' })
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
  if (product.description && String(product.description).trim()) {
    const sanitized = sanitizeProductText(product.description, {
      field: 'description',
      useFallbackIfEmpty: false,
    });
    const plainTextOnly = sanitized
      .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
      .replace(/^\s*\[[^\]]+\]:\s*https?:\/\/\S+.*$/gm, ' ');
    const cleaned = stripEmojisAndSymbols(plainTextOnly)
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
    const sanitizedDesc = sanitizeProductText(product.description, {
      field: 'description',
      useFallbackIfEmpty: false,
    });
    const plainTextOnly = sanitizedDesc
      .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
      .replace(/^\s*\[[^\]]+\]:\s*https?:\/\/\S+.*$/gm, ' ');
    const cleanedDesc = stripEmojisAndSymbols(plainTextOnly)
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

export const DEFAULT_SHOPEE_AFFILIATE_ID = '17308230701';
export const SHOPEE_AFFILIATE_ID = DEFAULT_SHOPEE_AFFILIATE_ID;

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

export function parseSheetCsvWithDiagnostics(csvText) {
  const cleanText = String(csvText || '').replace(/^\uFEFF/, '');
  const emptyCounts = {
    thieu_ten: 0,
    thieu_gia: 0,
    thieu_link: 0,
    thieu_anh: 0,
    trung_slug: 0,
    loc_trung_khac_1: 0,
    trung_url: 0,
    gop_nhom_group_id: 0,
    bo_loc_khac: 0,
  };

  if (!cleanText.trim()) {
    return {
      products: [],
      diagnostics: {
        tong_dong_CSV_tai_ve: 0,
        tong_dong_hien_thi_tren_web: 0,
        so_dong_bi_loai: 0,
        so_dong_bi_loai_theo_ly_do: emptyCounts,
        canh_bao_du_lieu_trong: {
          khong_co_gia: 0,
          khong_co_anh: 0,
          trung_slug_da_them_hau_to_item_id: 0,
        },
        toi_da_20_dong_dau_bi_loai: [],
        cot_da_nhan_dien: {},
        csv_parse_errors: 0,
      },
    };
  }

  const parsedCsv = Papa.parse(cleanText, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (header, index) => {
      const trimmed = String(header || '').trim();
      return trimmed || `__empty_col_${index}`;
    },
  });

  const fields = (parsedCsv.meta.fields || []).filter((f) => !f.startsWith('__empty_col_'));
  const headerEntries = fields.map((raw) => ({ raw, norm: normalizeHeaderKey(raw) }));

  const findHeader = (candidates, exclude) => {
    const eligible = exclude
      ? headerEntries.filter(({ norm }) => !exclude(norm))
      : headerEntries;

    for (const candidate of candidates) {
      const exact = eligible.find(({ norm }) => norm === candidate);
      if (exact) return exact.raw;
    }
    for (const candidate of candidates) {
      const escaped = candidate.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const wordRegex = new RegExp(`(^|\\s)${escaped}(\\s|$)`);
      const wordMatch = eligible.find(({ norm }) => wordRegex.test(norm));
      if (wordMatch) return wordMatch.raw;
    }
    const partial = eligible.find(({ norm }) =>
      candidates.some((c) => c.length >= 4 && norm.includes(c)),
    );
    return partial ? partial.raw : null;
  };

  const isImageHeader = (norm) =>
    /\b(hinh anh|anh san pham|anh|image|hinh)\b/.test(norm) && !norm.includes('danh muc');
  const isPriorityHeader = (norm) => /\b(uu tien|priority)\b/.test(norm);

  const headerSku = findHeader(['masp', 'ma sp', 'ma san pham', 'sku']);
  const headerIndustry = findHeader(['nganhhang', 'nganh hang', 'danh muc cap 1', 'industry']);
  const headerCategory = findHeader(['danhmuccon', 'danh muc con', 'danh muc', 'category']);
  const headerName = findHeader(['tensanpham', 'ten san pham', 'ten']);
  const headerPrice = findHeader(['giaban', 'gia ban', 'gia'], (norm) => norm.includes('gia goc') || norm.includes('giagoc'));
  const headerOriginalPrice = findHeader(['giagoc', 'gia goc']);
  const headerSold = findHeader(['luotban', 'luot ban', 'daban', 'da ban']);
  const headerAffiliateLink = findHeader(
    ['link affiliate', 'link aff', 'affiliate'],
    isImageHeader,
  );
  const headerProductLink = findHeader(
    ['linksanpham', 'link san pham', 'san pham url', 'link goc', 'link', 'url'],
    isImageHeader,
  );
  const imageHeaders = headerEntries
    .filter(({ norm }) => isImageHeader(norm) || /^anhsanpham\d+$/.test(norm.replace(/\s+/g, '')))
    .map(({ raw }) => raw)
    .sort((a, b) => {
      const na = Number.parseInt(a.match(/\d+/)?.[0] || '99', 10);
      const nb = Number.parseInt(b.match(/\d+/)?.[0] || '99', 10);
      return na - nb;
    });
  const headerBadge = findHeader(['nhan', 'tag', 'badge']);
  const headerGroupId = findHeader(
    ['groupid', 'group id', 'group_id', 'ma nhom', 'nhom san pham'],
    isPriorityHeader,
  );
  const headerPriorityGroup = findHeader(['nhom uu tien', 'uu tien', 'priority group', 'priority']);
  const headerFeatured = findHeader(['tieu diem hom nay', 'tieu diem', 'tieudiem', 'noi bat', 'featured', 'hero']);
  const headerStatus = findHeader(['trangthai', 'trang thai', 'status']);
  const headerShopId = findHeader(['shop id', 'shop_id', 'shopid']);
  const headerItemId = findHeader(['item id', 'item_id', 'itemid']);
  const headerDescription = findHeader([
    'mota',
    'mo ta san pham',
    'mo ta',
    'chi tiet',
    'ghi chu',
    'description',
  ]);
  const headerPriceUpdatedAt = findHeader([
    'ngay cap nhat',
    'ngay cap nhat gia',
    'cap nhat gia',
    'cap nhat',
    'updated at',
    'updated_at',
  ]);
  const headerDup = findHeader(['loc trung']);

  const getCell = (rowObj, headerNameKey) => {
    if (!headerNameKey) return '';
    return String(rowObj[headerNameKey] ?? '').trim();
  };

  const normalizeAsciiLower = (text) =>
    String(text || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .toLowerCase();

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

  const droppedSamples = [];
  const recordDrop = (sheetRowNumber, productName, code, detail) => {
    emptyCounts[code] += 1;
    if (droppedSamples.length < 20) {
      droppedSamples.push({
        dong_trong_sheet: sheetRowNumber,
        ten_san_pham: productName || '(Trống tên sản phẩm)',
        ly_do: detail,
        ma_ly_do: code,
      });
    }
  };

  let missingPriceWarnings = 0;
  let missingImageWarnings = 0;
  let duplicateSlugDisambiguatedCount = 0;

  const seenUrlsByCategory = new Set();
  const seenUrlsAnyCategory = new Set();
  const usedRawSlugs = new Set();
  const rawProducts = [];

  const totalCsvRows = parsedCsv.data.length;

  for (let idx = 0; idx < totalCsvRows; idx++) {
    const rowObj = parsedCsv.data[idx];
    const rowIndex = idx + 1;
    const sheetRowNumber = idx + 2;

    if (!rowObj || typeof rowObj !== 'object') {
      recordDrop(sheetRowNumber, '', 'bo_loc_khac', 'Dòng CSV không hợp lệ');
      continue;
    }

    const rawIndustryName = getCell(rowObj, headerIndustry);
    const rawCatName = getCell(rowObj, headerCategory);
    const categoryName = rawCatName || rawIndustryName || 'Sản phẩm khác';
    const industryName = rawIndustryName || categoryName;
    const rawName = getCell(rowObj, headerName);
    const name = sanitizeProductText(rawName, { field: 'title' }) || rawName;
    const rawPrice = getCell(rowObj, headerPrice);
    const rawOriginalPrice = getCell(rowObj, headerOriginalPrice);
    const rawSold = getCell(rowObj, headerSold);
    const rawAffiliateCell = getCell(rowObj, headerAffiliateLink);
    const rawProductCell = getCell(rowObj, headerProductLink);
    const rawLink = rawAffiliateCell || rawProductCell;
    const affiliateUrl = buildShopeeAffiliateUrl(rawLink);
    const images = imageHeaders
      .map((imgHeader) => getCell(rowObj, imgHeader))
      .flatMap((cell) => cell.split(/[\n,;]+/))
      .map((item) => normalizeProductImageUrl(item))
      .filter(Boolean);
    const image = images[0] || '';
    const explicitBadge = getCell(rowObj, headerBadge) || undefined;
    const explicitGroupId = getCell(rowObj, headerGroupId);
    const priorityGroup = getCell(rowObj, headerPriorityGroup);
    const rawFeatured = getCell(rowObj, headerFeatured);
    let featuredOrder;
    if (rawFeatured) {
      const normFeat = normalizeHeaderKey(rawFeatured);
      if (/^\d+$/.test(normFeat)) {
        const parsedNum = Number.parseInt(normFeat, 10);
        if (parsedNum > 0) featuredOrder = parsedNum;
      } else if (['x', 'co', 'yes', 'true', 'hot', 'main', 'chinh', 'ok', 'ghim'].includes(normFeat)) {
        featuredOrder = 100;
      }
    }
    const urlIds = extractShopeeIdsFromUrl(rawLink);
    const shopId = getCell(rowObj, headerShopId) || urlIds.shopId || '';
    const itemId = getCell(rowObj, headerItemId) || urlIds.itemId || '';
    const rawDescription = getCell(rowObj, headerDescription);
    const description = rawDescription
      ? sanitizeProductText(rawDescription, { field: 'description' })
      : '';
    const priceUpdatedAt = getCell(rowObj, headerPriceUpdatedAt);
    const dupMarker = getCell(rowObj, headerDup);

    if (!rawName) {
      recordDrop(sheetRowNumber, '', 'thieu_ten', 'Thiếu cột "Tên Sản Phẩm"');
      continue;
    }
    if (headerStatus) {
      const rawStatus = getCell(rowObj, headerStatus);
      const normStatus = normalizeHeaderKey(rawStatus);
      if (normStatus && normStatus !== 'hien') {
        recordDrop(sheetRowNumber, rawName, 'bo_loc_khac', `TrangThai = "${rawStatus}" (đang ẩn)`);
        continue;
      }
    }
    if (!affiliateUrl || !affiliateUrl.startsWith('http')) {
      recordDrop(
        sheetRowNumber,
        rawName,
        'thieu_link',
        rawLink
          ? `Link sản phẩm không hợp lệ: ${rawLink.slice(0, 60)}`
          : 'Thiếu cột "Link sản phẩm"',
      );
      continue;
    }

    const categorySlug = slugifyCategory(categoryName);
    const industrySlug = slugifyCategory(industryName);
    const dedupeKey = `${categorySlug}::${affiliateUrl}`;
    if (seenUrlsByCategory.has(dedupeKey)) {
      recordDrop(
        sheetRowNumber,
        rawName,
        'trung_url',
        'Trùng hoàn toàn Link sản phẩm trong cùng Danh Mục',
      );
      continue;
    }
    if (dupMarker && dupMarker !== '1' && seenUrlsAnyCategory.has(affiliateUrl)) {
      recordDrop(
        sheetRowNumber,
        rawName,
        'loc_trung_khac_1',
        `Cột "Lọc trùng" = "${dupMarker}" (≠ 1) và trùng Link sản phẩm đã tồn tại`,
      );
      continue;
    }
    seenUrlsByCategory.add(dedupeKey);
    seenUrlsAnyCategory.add(affiliateUrl);

    const { salePrice, maxPrice, priceText } = parsePriceField(rawPrice);
    if (salePrice <= 0) missingPriceWarnings += 1;
    if (!image) missingImageWarnings += 1;

    const originalPrice = rawOriginalPrice ? parseVndNumber(rawOriginalPrice) : undefined;
    const { count: soldCountNumber, label: soldCountLabel } = parseSoldCount(rawSold);

    const rawSku = getCell(rowObj, headerSku);
    const sku = rawSku || `HBB-${String(rowIndex).padStart(4, '0')}`;
    const baseSlug = createSlug(rawName, 65) || `san-pham-${sku.toLowerCase()}`;
    const slugResolution = buildUniqueSlug(baseSlug, usedRawSlugs, itemId, shopId, sku);
    const rawSlug = slugResolution.slug;
    if (slugResolution.wasDisambiguated) {
      duplicateSlugDisambiguatedCount += 1;
    }

    const isOfficial =
      rawName.toLowerCase().includes('chính hãng') || rawName.toLowerCase().includes('mall');
    const normalizedExplicitGroup = explicitGroupId ? createSlug(explicitGroupId, 60) : '';
    const groupId = normalizedExplicitGroup || `single-${sku.toLowerCase()}`;

    rawProducts.push({
      id: `sheet-row-${rowIndex}`,
      sku,
      slug: rawSlug,
      groupId,
      canonicalSlug: rawSlug,
      aliasSlugs: [],
      mergedSkus: [sku],
      groupOffers: [],
      name,
      categoryName,
      categorySlug,
      industryName,
      industrySlug,
      salePrice,
      maxPrice,
      priceText,
      originalPrice: originalPrice && originalPrice > salePrice ? originalPrice : undefined,
      priceUpdatedAt: priceUpdatedAt || undefined,
      shopId: shopId || undefined,
      itemId: itemId || undefined,
      priorityGroup: priorityGroup || undefined,
      featuredOrder,
      soldCountNumber,
      soldCountLabel,
      badge: parseExplicitBadge(explicitBadge),
      shopLabel: isOfficial ? 'Chính hãng' : 'Gian hàng uy tín',
      affiliateUrl,
      image,
      images,
      description: description || undefined,
      rowIndex,
      sheetRowNumber,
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

      if (b.soldCountNumber !== a.soldCountNumber) {
        return b.soldCountNumber - a.soldCountNumber;
      }

      const scoreDiff = representativeScore(b) - representativeScore(a);
      if (scoreDiff !== 0) return scoreDiff;

      if (a.salePrice > 0 && b.salePrice > 0 && a.salePrice !== b.salePrice) {
        return a.salePrice - b.salePrice;
      }

      return a.rowIndex - b.rowIndex;
    });

    const rep = sortedMembers[0];

    if (sortedMembers.length > 1) {
      for (let mIdx = 1; mIdx < sortedMembers.length; mIdx++) {
        const mergedMember = sortedMembers[mIdx];
        recordDrop(
          mergedMember.sheetRowNumber,
          mergedMember.name,
          'gop_nhom_group_id',
          `Gộp vào bảng so sánh của nhóm Group ID "${groupId}" (đại diện: ${rep.sku})`,
        );
      }
    }

    const baseCanonicalSlug =
      members.length > 1
        ? createSlug(rep.name.replace(/[-–]\s*(?:h[aà]ng\s*)?o(?:r)?der\b/gi, ' '), 65) || rep.slug
        : rep.slug;

    const finalSlugRes = buildUniqueSlug(
      baseCanonicalSlug,
      finalUsedSlugs,
      rep.itemId || '',
      rep.shopId || '',
      rep.sku,
    );
    const canonicalSlug = finalSlugRes.slug;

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
    const mergedPriceUpdatedAt =
      rep.priceUpdatedAt || members.find((m) => m.priceUpdatedAt)?.priceUpdatedAt;

    const groupOffers = sortedMembers.map((member, idx) => ({
      id: member.id,
      sku: member.sku,
      originalSlug: member.slug,
      name: member.name,
      differenceLabel: buildOfferDifferenceLabel(member),
      salePrice: member.salePrice,
      maxPrice: member.maxPrice,
      priceText: member.priceText,
      originalPrice: member.originalPrice,
      priceUpdatedAt: member.priceUpdatedAt || mergedPriceUpdatedAt,
      shopId: member.shopId,
      itemId: member.itemId,
      priorityGroup: member.priorityGroup,
      soldCountNumber: member.soldCountNumber,
      soldCountLabel: member.soldCountLabel,
      shopLabel: member.shopLabel,
      affiliateUrl: member.affiliateUrl,
      image: member.image || rep.image,
      isRepresentative: idx === 0,
    }));

    const { rowIndex: _r, sheetRowNumber: _sr, isOfficial: _o, ...repClean } = rep;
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
        priceUpdatedAt: mergedPriceUpdatedAt,
        description: mergedDescription,
      },
    });
  }

  deduplicated.sort((a, b) => a.firstRowIndex - b.firstRowIndex);
  const finalProducts = deduplicated.map((entry) => entry.product);

  return {
    products: finalProducts,
    diagnostics: {
      tong_dong_CSV_tai_ve: totalCsvRows,
      tong_dong_hien_thi_tren_web: finalProducts.length,
      so_dong_bi_loai: Math.max(0, totalCsvRows - finalProducts.length),
      so_dong_bi_loai_theo_ly_do: emptyCounts,
      canh_bao_du_lieu_trong: {
        khong_co_gia: missingPriceWarnings,
        khong_co_anh: missingImageWarnings,
        trung_slug_da_them_hau_to_item_id: duplicateSlugDisambiguatedCount,
      },
      toi_da_20_dong_dau_bi_loai: droppedSamples,
      cot_da_nhan_dien: {
        danh_muc: headerCategory,
        ten_san_pham: headerName,
        gia_ban: headerPrice,
        gia_goc: headerOriginalPrice,
        luot_ban: headerSold,
        link_san_pham: headerProductLink,
        link_affiliate: headerAffiliateLink,
        hinh_anh: imageHeaders,
        mo_ta: headerDescription,
        loc_trung: headerDup,
        shop_id: headerShopId,
        item_id: headerItemId,
        nhom_uu_tien: headerPriorityGroup,
        nhan: headerBadge,
        tieu_diem: headerFeatured,
        ngay_cap_nhat: headerPriceUpdatedAt,
        group_id: headerGroupId,
      },
      csv_parse_errors: parsedCsv.errors.length,
    },
  };
}

export function parseSheetCsv(csvText) {
  return parseSheetCsvWithDiagnostics(csvText).products;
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
      target.searchParams.set('t', String(Math.floor(Date.now() / 300000)));
      const upstream = await fetch(target.toString(), {
        cache: 'no-store',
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

export function resolveOfferValidFrom(priceUpdatedAt) {
  const today = new Date().toISOString().slice(0, 10);
  const raw = String(priceUpdatedAt || '').trim();
  if (!raw) return today;

  const isoMatch = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (y >= 2020 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  const vnMatch = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (vnMatch) {
    const d = Number(vnMatch[1]);
    const m = Number(vnMatch[2]);
    const y = Number(vnMatch[3]);
    if (y >= 2020 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  return today;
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
  const validFrom = resolveOfferValidFrom(product.priceUpdatedAt);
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
    validFrom,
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

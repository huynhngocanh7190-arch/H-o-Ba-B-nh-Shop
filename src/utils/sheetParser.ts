import Papa from 'papaparse';
import { AFFILIATE_ID as CONFIG_AFFILIATE_ID } from '../config/tracking';
import { getProductReviewEnrichment } from '../data/productReviews';
import {
  createSlug,
  findCategoryBySlug,
  findProductBySlug,
  getProductSlug,
  normalizeSlugParam,
  slugifyCategory,
  toBasicVietnameseSlug,
  truncateSlugAtWordBoundary,
} from './slug';

import {
  DEFAULT_PRODUCT_DESCRIPTION_FALLBACK,
  sanitizeProductText,
} from './sanitizeProductText';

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

export type ProductBadge = 'Deal hot' | 'Bán chạy' | 'Giảm sâu';

export interface ProductSpec {
  label: string;
  value: string;
}

export interface ProductOfferItem {
  id: string;
  sku: string;
  originalSlug: string;
  name: string;
  differenceLabel: string;
  salePrice: number;
  maxPrice?: number;
  priceText: string;
  originalPrice?: number;
  priceUpdatedAt?: string;
  shopId?: string;
  itemId?: string;
  priorityGroup?: string;
  soldCountNumber: number;
  soldCountLabel: string;
  shopLabel: string;
  affiliateUrl: string;
  image: string;
  isRepresentative: boolean;
}

export interface ProductItem {
  id: string;
  sku: string;
  slug: string;
  groupId: string;
  canonicalSlug: string;
  aliasSlugs: string[];
  mergedSkus: string[];
  groupOffers: ProductOfferItem[];
  name: string;
  categoryName: string;
  categorySlug: string;
  salePrice: number;
  maxPrice?: number;
  priceText: string;
  originalPrice?: number;
  priceUpdatedAt?: string;
  shopId?: string;
  itemId?: string;
  priorityGroup?: string;
  featuredOrder?: number;
  soldCountNumber: number;
  soldCountLabel: string;
  badge?: ProductBadge;
  shopLabel: string;
  affiliateUrl: string;
  image: string;
  images: string[];
  description?: string;
  specs?: ProductSpec[];
  pros?: string[];
  cons?: string[];
  reviewContent?: string;
}

export interface CategorySummary {
  slug: string;
  name: string;
  count: number;
}

export type DroppedRowReasonCode =
  | 'thieu_ten'
  | 'thieu_gia'
  | 'thieu_link'
  | 'thieu_anh'
  | 'trung_slug'
  | 'loc_trung_khac_1'
  | 'trung_url'
  | 'gop_nhom_group_id'
  | 'bo_loc_khac';

export interface DroppedRowDiagnostic {
  dong_trong_sheet: number;
  ten_san_pham: string;
  ly_do: string;
  ma_ly_do: DroppedRowReasonCode;
}

export interface SheetParseDiagnostics {
  tong_dong_CSV_tai_ve: number;
  tong_dong_hien_thi_tren_web: number;
  so_dong_bi_loai: number;
  so_dong_bi_loai_theo_ly_do: Record<DroppedRowReasonCode, number>;
  canh_bao_du_lieu_trong: {
    khong_co_gia: number;
    khong_co_anh: number;
    trung_slug_da_them_hau_to_item_id: number;
  };
  toi_da_20_dong_dau_bi_loai: DroppedRowDiagnostic[];
  cot_da_nhan_dien: Record<string, string | string[] | null>;
  csv_parse_errors: number;
}

export interface ParseSheetCsvResult {
  products: ProductItem[];
  diagnostics: SheetParseDiagnostics;
}

/**
 * Tạo danh sách URL CSV ứng viên từ link Google Sheets (pubhtml, pub, edit, view)
 * để tải trực tiếp và tránh cache/CORS khi đồng bộ.
 */
export function getSheetCsvCandidates(rawUrl: string): string[] {
  const trimmed = rawUrl.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('/')) return [trimmed];

  try {
    const parsed = new URL(trimmed);
    const isGoogleSheets =
      parsed.hostname.includes('docs.google.com') &&
      parsed.pathname.includes('/spreadsheets/');
    if (!isGoogleSheets) return [trimmed];

    const gidMatch = (parsed.hash + parsed.search).match(/gid=(\d+)/);
    const gid = gidMatch ? gidMatch[1] : null;

    // Case 1: Published web link .../d/e/2PACX-.../pubhtml or /pub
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

    // Case 2: Standard sheet link .../d/<SHEET_ID>/edit...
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
    return [trimmed];
  }

  return [trimmed];
}

/**
 * Chuyển đổi link Google Sheets (pubhtml, pub, edit, view) sang link CSV tải trực tiếp.
 */
export function normalizeSheetCsvUrl(rawUrl: string): string {
  const candidates = getSheetCsvCandidates(rawUrl);
  return candidates[0] || rawUrl.trim();
}

function parseVndNumber(raw: string): number {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return 0;
  return Number.parseInt(digits, 10) || 0;
}

export interface ParsedPriceField {
  salePrice: number;
  maxPrice?: number;
  priceText: string;
  isPriceRange: boolean;
}

/**
 * Phân tích ô "Giá Bán" từ Google Sheets:
 * - Nếu là khoảng giá (vd: "2.489.000₫ - 2.990.000₫" hoặc "2489000 - 2990000"), giữ nguyên
 *   hiển thị khoảng giá và dùng giá thấp nhất làm `salePrice` để lọc/sắp xếp/tính ước tính.
 * - Nếu là 1 mức giá đơn, định dạng chuẩn VND.
 */
export function parsePriceField(raw: string): ParsedPriceField {
  const trimmed = String(raw || '').trim();
  if (!trimmed) {
    return { salePrice: 0, priceText: 'Xem giá ưu đãi', isPriceRange: false };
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
      return {
        salePrice: low,
        priceText: formatVnd(low),
        isPriceRange: false,
      };
    }
  }

  const single = parseVndNumber(trimmed);
  if (single > 0) {
    return {
      salePrice: single,
      priceText: formatVnd(single),
      isPriceRange: false,
    };
  }

  return { salePrice: 0, priceText: 'Xem giá ưu đãi', isPriceRange: false };
}

export const DEFAULT_PRICE_REFERENCE_NOTE = '';

export function formatPriceReferenceNote(priceUpdatedAt?: string): string {
  const cleanDate = String(priceUpdatedAt || '').trim();
  if (cleanDate) {
    return `Giá tham khảo • Cập nhật: ${cleanDate}`;
  }
  return '';
}

function parseSoldCount(raw: string): { count: number; label: string } {
  const trimmed = raw.trim();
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

export function formatVnd(amount: number): string {
  if (!amount || amount <= 0) return 'Xem giá ưu đãi';
  return `${new Intl.NumberFormat('vi-VN').format(amount)}₫`;
}

export function calcDiscountPercent(originalPrice?: number, salePrice?: number): number {
  if (!originalPrice || !salePrice || originalPrice <= salePrice) return 0;
  return Math.round(((originalPrice - salePrice) / originalPrice) * 100);
}

function normalizeHeaderKey(header: string): string {
  return header
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .trim()
    .toLowerCase();
}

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

export function inferBrand(name: string): string {
  const lower = name.toLowerCase();
  for (const brand of KNOWN_BRANDS) {
    if (lower.includes(brand.toLowerCase())) {
      return brand;
    }
  }
  return 'Hào Ba Bánh Shop';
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

function stripEmojisAndSymbols(text: string): string {
  return String(text || '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{200D}]/gu, ' ')
    .replace(/[•●▪▫★☆✦✧❖►▶✔✓✕✖]/g, ' ')
    .replace(/[【】（）《》「」『』]/g, ' ');
}

function toNaturalVietnameseCase(text: string): string {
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

export function sanitizeMerchantTitle(rawName: string): string {
  let title = sanitizeProductText(rawName, { field: 'title' })
    .replace(/[(\（][^)\）]*(?:quà tặng|tặng kèm|tặng pk|freeship|giá tốt|giao nhanh)[^)\）]*[)\）]/gi, ' ')
    .replace(/\[[^\]]*(?:hỏa tốc|freeship|free ship|tặng|quà|giảm|sale|khuyến mãi|chính hãng|loại tốt|new|hot|sẵn hàng|fullbox|giá tốt|giá rẻ)[^\]]*\]/gi, ' ');

  title = stripEmojisAndSymbols(title)
    .replace(/(?:tặng\s*pk|tặng\s*kèm[^,|–-]*|quà\s*tặng[^,|–-]*)/gi, ' ')
    .replace(/\b(?:sẵn hàng|new\s*20\d{2}|new\s*\d{2}\/\d{2}|freeship|miễn phí vận chuyển|giá tốt|giao nhanh|giá rẻ|siêu rẻ|xả kho|hotrend|hot trend|mua ngay)\b/gi, ' ')
    .replace(/\|[^|]*(?:giá tốt|giao nhanh|freeship|giá rẻ|mẫu mới|tặng\s*pk)[^|]*/gi, ' ');

  title = title
    .replace(/\[\s*1\s*cặp\s*\]/gi, '1 cặp')
    .replace(/[“”"]/g, '')
    .replace(/\s*[,;|–-]+\s*$/g, '')
    .replace(/^\s*[-–,;|+]+\s*/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  const letters = title.match(/\p{L}/gu) || [];
  const upperLetters = title.match(/\p{Lu}/gu) || [];
  if (letters.length >= 8 && upperLetters.length / letters.length > 0.6) {
    title = toNaturalVietnameseCase(title);
  }

  if (!title) {
    title = String(rawName || 'Sản phẩm chính hãng').trim();
  }

  if (title.length > 150) {
    const sliced = title.slice(0, 149);
    const lastSpace = sliced.lastIndexOf(' ');
    title = (lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).replace(/[,;.\s-]+$/, '');
  }

  return title;
}

export function buildProductDescription(product: ProductItem): string {
  if (product.description && product.description.trim()) {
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
    product.salePrice > 0
      ? `Giá tham khảo ${product.priceText}`
      : 'Giá ưu đãi mới nhất';
  return `${cleanTitle} thuộc danh mục ${product.categoryName} được tổng hợp tại Hào Ba Bánh Shop. ${pricePhrase} (${product.soldCountLabel}). Miễn phí vận chuyển toàn quốc theo chương trình ưu đãi, hỗ trợ trả hàng và hoàn tiền 15 ngày.`;
}

/**
 * Rút gọn tên sản phẩm gọn gàng dưới 60 ký tự (mặc định 58) theo ranh giới từ
 * để thẻ <title> chuẩn SEO và không bị cắt giữa chữ trên Google Search.
 */
export function buildConciseProductTitle(rawName: string, maxChars = 58): string {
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

/**
 * Tạo meta description chuẩn SEO (120–158 ký tự) tóm tắt rõ giá bán và điểm nổi bật sản phẩm.
 */
export function buildProductMetaDescription(product: ProductItem): string {
  const shortName = buildConciseProductTitle(product.name, 52);
  const discount = calcDiscountPercent(product.originalPrice, product.salePrice);
  const priceSummary =
    product.salePrice > 0
      ? `giá ${product.priceText}${discount > 0 ? ` (giảm ${discount}%)` : ''}`
      : 'giá ưu đãi mới nhất';

  let highlight = '';
  if (product.description && product.description.trim()) {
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
    : `Danh mục ${product.categoryName}, miễn phí vận chuyển, đổi trả 15 ngày tại Hào Ba Bánh Shop.`;

  const combined = `${base} ${suffix}`.replace(/\.\s*\./g, '.').replace(/\s{2,}/g, ' ').trim();
  if (combined.length <= 158) return combined;

  const sliced = combined.slice(0, 155);
  const lastSpace = sliced.lastIndexOf(' ');
  const trimmed = lastSpace > 100 ? sliced.slice(0, lastSpace) : sliced;
  return `${trimmed.replace(/[,;:.|\-–—\s]+$/g, '').trim()}...`;
}

function parseExplicitBadge(explicitBadge: string | undefined): ProductBadge | undefined {
  if (!explicitBadge) return undefined;
  const normalized = normalizeHeaderKey(explicitBadge);
  if (normalized === 'deal hot') return 'Deal hot';
  if (normalized === 'ban chay') return 'Bán chạy';
  if (normalized === 'giam sau') return 'Giảm sâu';
  return undefined;
}

const ENV_AFFILIATE_ID =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_SHOPEE_AFFILIATE_ID
    ? String(import.meta.env.VITE_SHOPEE_AFFILIATE_ID).trim()
    : '';

export const DEFAULT_SHOPEE_AFFILIATE_ID = '17308230701';
export const SHOPEE_AFFILIATE_ID =
  CONFIG_AFFILIATE_ID.trim() || ENV_AFFILIATE_ID || DEFAULT_SHOPEE_AFFILIATE_ID;

/**
 * Tự động gắn Shopee Affiliate ID vào link Shopee gốc (ví dụ cột E "Link sản phẩm")
 * bằng chuẩn Universal Link chính thức `s.shopee.vn/an_redir`, đồng thời giữ nguyên
 * các short link `s.shopee.vn/...` hoặc link đã gắn mã tiếp thị.
 */
export function buildShopeeAffiliateUrl(
  rawUrl: string,
  affiliateId: string = SHOPEE_AFFILIATE_ID,
): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';

  const normalized = trimmed.startsWith('http')
    ? trimmed
    : trimmed.includes('.') && !trimmed.includes(' ')
      ? `https://${trimmed}`
      : '';

  if (!normalized || !normalized.startsWith('http')) return '';

  const cleanAffId = String(affiliateId || '').replace(/[^\d]/g, '') || DEFAULT_SHOPEE_AFFILIATE_ID;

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

export function normalizeProductImageUrl(rawImage: string): string {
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

/**
 * Chuyển URL ảnh CDN Shopee (cf.shopee.vn/file/... hoặc *.susercontent.com/file/...)
 * sang bản WebP gọn nhẹ đúng kích thước hiển thị (@resize_w{width}_nl.webp, vd: 160px ~8.7KB,
 * 320px ~23–25KB thay vì ảnh gốc 300–415KB hay _tn JPEG ~35KB).
 * Tự động loại bỏ đuôi ảnh (.jpg/.png/.webp), hậu tố _tn hoặc @resize cũ để tránh lỗi 404.
 */
export function getShopeeThumbnailUrl(rawImage: string, width = 320): string {
  const trimmed = String(rawImage || '').trim();
  if (!trimmed || !trimmed.startsWith('http')) {
    return trimmed;
  }

  const safeWidth = Math.max(80, Math.min(800, Math.round(width)));

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    const isShopeeCdn =
      host === 'cf.shopee.vn' ||
      host === 'down-vn.img.susercontent.com' ||
      host.endsWith('.susercontent.com');

    if (!isShopeeCdn || !parsed.pathname.startsWith('/file/')) {
      return trimmed;
    }

    parsed.protocol = 'https:';
    const cleanPath = parsed.pathname
      .replace(/@resize_[^/]+$/i, '')
      .replace(/\.(?:jpe?g|png|webp|gif|bmp|tiff)$/i, '')
      .replace(/_tn$/i, '');

    parsed.pathname = `${cleanPath}@resize_w${safeWidth}_nl.webp`;
    return parsed.toString();
  } catch {
    return trimmed;
  }
}

function extractShopeeIdsFromUrl(rawUrl: string): { shopId?: string; itemId?: string } {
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

function sanitizeIdToken(value: string): string {
  return String(value || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .toLowerCase();
}

function buildUniqueSlug(
  baseSlug: string,
  usedSlugs: Set<string>,
  itemId: string,
  shopId: string,
  sku: string,
): { slug: string; wasDisambiguated: boolean } {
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

export function parseSheetCsvWithDiagnostics(csvText: string): ParseSheetCsvResult {
  const cleanText = String(csvText || '').replace(/^\uFEFF/, '');
  const emptyCounts: Record<DroppedRowReasonCode, number> = {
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

  const parsedCsv = Papa.parse<Record<string, string>>(cleanText, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (header, index) => {
      const trimmed = header.trim();
      return trimmed || `__empty_col_${index}`;
    },
  });

  const fields = (parsedCsv.meta.fields || []).filter((f) => !f.startsWith('__empty_col_'));
  const headerEntries = fields.map((raw) => ({ raw, norm: normalizeHeaderKey(raw) }));

  const findHeader = (
    candidates: string[],
    exclude?: (norm: string) => boolean,
  ): string | null => {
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

  const isImageHeader = (norm: string) =>
    /\b(hinh anh|anh san pham|anh|image|hinh)\b/.test(norm) && !norm.includes('danh muc');
  const isPriorityHeader = (norm: string) => /\b(uu tien|priority)\b/.test(norm);

  const headerCategory = findHeader(['danh muc']);
  const headerName = findHeader(['ten san pham', 'ten']);
  const headerPrice = findHeader(['gia ban', 'gia'], (norm) => norm.includes('gia goc'));
  const headerOriginalPrice = findHeader(['gia goc']);
  const headerSold = findHeader(['luot ban', 'da ban']);
  const headerAffiliateLink = findHeader(
    ['link affiliate', 'link aff', 'affiliate'],
    isImageHeader,
  );
  const headerProductLink = findHeader(
    ['link san pham', 'san pham url', 'link goc', 'link', 'url'],
    isImageHeader,
  );
  const imageHeaders = headerEntries
    .filter(({ norm }) => isImageHeader(norm))
    .map(({ raw }) => raw);
  const headerBadge = findHeader(['nhan', 'tag', 'badge']);
  // Tuyệt đối KHÔNG match cột "Nhóm ưu tiên" (tránh gộp nhầm toàn bộ dòng "ads" thành 1 nhóm)
  const headerGroupId = findHeader(
    ['groupid', 'group id', 'group_id', 'ma nhom', 'nhom san pham'],
    isPriorityHeader,
  );
  const headerPriorityGroup = findHeader(['nhom uu tien', 'uu tien', 'priority group', 'priority']);
  const headerFeatured = findHeader(['tieu diem hom nay', 'tieu diem', 'noi bat', 'featured', 'hero']);
  const headerShopId = findHeader(['shop id', 'shop_id', 'shopid']);
  const headerItemId = findHeader(['item id', 'item_id', 'itemid']);
  const headerDescription = findHeader([
    'mo ta san pham',
    'mo ta',
    'chi tiet',
    'ghi chu',
    'description',
  ]);
  const headerSpecs = findHeader(['thong so ky thuat', 'thong so', 'specs']);
  const headerPros = findHeader(['uu diem', 'pros']);
  const headerCons = findHeader(['nhuoc diem', 'cons']);
  const headerReviewContent = findHeader(['danh gia chi tiet', 'bai danh gia', 'review']);
  const headerPriceUpdatedAt = findHeader([
    'ngay cap nhat',
    'ngay cap nhat gia',
    'cap nhat gia',
    'cap nhat',
    'updated at',
    'updated_at',
  ]);
  const headerDup = findHeader(['loc trung']);

  const getCell = (rowObj: Record<string, string>, headerNameKey: string | null): string => {
    if (!headerNameKey) return '';
    return String(rowObj[headerNameKey] ?? '').trim();
  };

  const parseSpecList = (raw: string): ProductSpec[] | undefined => {
    const items = raw
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const sepIdx = line.indexOf(':');
        if (sepIdx <= 0) return null;
        const label = line.slice(0, sepIdx).trim();
        const value = line.slice(sepIdx + 1).trim();
        return label && value ? { label, value } : null;
      })
      .filter((item): item is ProductSpec => Boolean(item));
    return items.length > 0 ? items : undefined;
  };

  const parseBulletList = (raw: string): string[] | undefined => {
    const items = raw
      .split(/[\n;]+/)
      .map((item) => item.replace(/^[-•*+]\s*/, '').trim())
      .filter(Boolean);
    return items.length > 0 ? items : undefined;
  };

  interface RawParsedProduct extends ProductItem {
    rowIndex: number;
    sheetRowNumber: number;
    explicitGroupId: string;
    isOfficial: boolean;
  }

  const normalizeAsciiLower = (text: string): string =>
    String(text || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .toLowerCase();

  const buildOfferDifferenceLabel = (item: RawParsedProduct): string => {
    const raw = item.name;
    const ascii = normalizeAsciiLower(raw);
    const highlights: string[] = [];

    if (/hoa\s*toc.*hcm/.test(ascii)) {
      highlights.push('Hỏa tốc HCM');
    } else if (/hoa\s*toc/.test(ascii)) {
      highlights.push('Giao hỏa tốc');
    }

    if (/chinh\s*hang|\bmall\b/.test(ascii)) {
      highlights.push('Bản Chính hãng');
    }

    if (/zp\/a/.test(ascii)) {
      highlights.push('Bản ZP/A');
    }

    if (/visai|vi\s*sai/.test(ascii)) {
      highlights.push('Cầu vi sai chống lật');
    }

    if (/3\s*che\s*do|ba\s*che\s*do/.test(ascii)) {
      highlights.push('3 chế độ lái');
    }

    const wattMatch = raw.match(/\b(\d{3,4})\s*w\b/i);
    if (wattMatch) {
      highlights.push(`Động cơ ${wattMatch[1]}W`);
    }

    if (/4\s*binh.*48v\s*15ah|48v\s*15ah/.test(ascii)) {
      highlights.push('4 bình 48V-15Ah / Pin Lithium');
    } else if (/pin\s*lithium/.test(ascii)) {
      highlights.push('Pin Lithium');
    } else if (/newber/.test(ascii)) {
      highlights.push('Mẫu Newber');
    }

    const yearMatch = raw.match(/\b(2026|2025)\b/);
    if (yearMatch) {
      highlights.push(`Bản ${yearMatch[1]}`);
    }

    const bhMatch = ascii.match(/(?:bh|bao\s*hanh)\s*(\d+)\s*thang/);
    if (bhMatch && highlights.length < 3) {
      highlights.push(`BH ${bhMatch[1]} tháng`);
    }

    if (/order|oder/.test(ascii)) {
      highlights.push('Hàng Order');
    }

    if (/tan\s*trang/.test(ascii)) {
      highlights.push('Máy tân trang đẹp 95–99%');
    } else if (/may\s*cu|da\s*qua\s*su\s*dung/.test(ascii)) {
      highlights.push('Máy đã qua sử dụng');
    }

    if (/tang\s*(?:kem\s*)?(?:cap\s*sac|kinh|pk|phu\s*kien)/.test(ascii) && highlights.length < 3) {
      highlights.push('Tặng phụ kiện');
    }

    const uniqueHighlights = Array.from(new Set(highlights)).slice(0, 3);
    if (uniqueHighlights.length > 0) {
      return uniqueHighlights.join(' · ');
    }

    return item.shopLabel || 'Phiên bản tiêu chuẩn';
  };

  const droppedSamples: DroppedRowDiagnostic[] = [];
  const recordDrop = (
    sheetRowNumber: number,
    productName: string,
    code: DroppedRowReasonCode,
    detail: string,
  ) => {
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

  const seenUrlsByCategory = new Set<string>();
  const seenUrlsAnyCategory = new Set<string>();
  const usedRawSlugs = new Set<string>();
  const rawProducts: RawParsedProduct[] = [];

  const totalCsvRows = parsedCsv.data.length;

  for (let idx = 0; idx < totalCsvRows; idx++) {
    const rowObj = parsedCsv.data[idx];
    const rowIndex = idx + 1;
    const sheetRowNumber = idx + 2; // Hàng 1 là tiêu đề

    if (!rowObj || typeof rowObj !== 'object') {
      recordDrop(sheetRowNumber, '', 'bo_loc_khac', 'Dòng CSV không hợp lệ');
      continue;
    }

    const categoryName = getCell(rowObj, headerCategory) || 'Sản phẩm khác';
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
    let featuredOrder: number | undefined;
    if (rawFeatured) {
      const normFeat = normalizeHeaderKey(rawFeatured);
      const numMatch = normFeat.match(/^\d+$/);
      if (numMatch) {
        const parsedNum = Number.parseInt(numMatch[0], 10);
        if (parsedNum > 0) featuredOrder = parsedNum;
      } else if (['x', 'co', 'yes', 'true', 'hot', 'main', 'chinh', 'ok', 'ghim'].includes(normFeat)) {
        featuredOrder = 100;
      }
    }
    const urlIds = extractShopeeIdsFromUrl(rawLink);
    const shopId = getCell(rowObj, headerShopId) || urlIds.shopId || '';
    const itemId = getCell(rowObj, headerItemId) || urlIds.itemId || '';
    const rawDescription = getCell(rowObj, headerDescription);
    // Defer full regex sanitization of long Markdown descriptions until detail view / search / JSON-LD
    // to eliminate multi-second main-thread blocking (TBT) when parsing 800+ rows on mobile.
    const description = rawDescription ? rawDescription.trim() : '';
    const rawSpecs = getCell(rowObj, headerSpecs);
    const rawPros = getCell(rowObj, headerPros);
    const rawCons = getCell(rowObj, headerCons);
    const rawReviewContent = getCell(rowObj, headerReviewContent);
    const priceUpdatedAt = getCell(rowObj, headerPriceUpdatedAt);
    const dupMarker = getCell(rowObj, headerDup);

    if (!rawName) {
      recordDrop(sheetRowNumber, '', 'thieu_ten', 'Thiếu cột "Tên Sản Phẩm"');
      continue;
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
    if (salePrice <= 0) {
      missingPriceWarnings += 1;
    }
    if (!image) {
      missingImageWarnings += 1;
    }

    const originalPrice = rawOriginalPrice ? parseVndNumber(rawOriginalPrice) : undefined;
    const { count: soldCountNumber, label: soldCountLabel } = parseSoldCount(rawSold);

    const sku = `HBB-${String(rowIndex).padStart(4, '0')}`;
    const baseSlug = createSlug(rawName, 65) || `san-pham-${sku.toLowerCase()}`;
    const slugResolution = buildUniqueSlug(baseSlug, usedRawSlugs, itemId, shopId, sku);
    const rawSlug = slugResolution.slug;
    if (slugResolution.wasDisambiguated) {
      duplicateSlugDisambiguatedCount += 1;
    }

    const enrichment = getProductReviewEnrichment(sku, rawSlug, rawProducts.length + 1);
    const specs = (rawSpecs ? parseSpecList(rawSpecs) : undefined) || enrichment?.specs;
    const pros = (rawPros ? parseBulletList(rawPros) : undefined) || enrichment?.pros;
    const cons = (rawCons ? parseBulletList(rawCons) : undefined) || enrichment?.cons;
    const reviewContent = rawReviewContent || enrichment?.reviewContent;
    const isOfficial =
      rawName.toLowerCase().includes('chính hãng') || rawName.toLowerCase().includes('mall');

    // Chỉ gộp nhóm khi bảng tính có cột Group ID / Mã nhóm rõ ràng (KHÔNG tự gộp mơ hồ làm ẩn sản phẩm)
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
      specs,
      pros,
      cons,
      reviewContent: reviewContent || undefined,
      rowIndex,
      sheetRowNumber,
      explicitGroupId,
      isOfficial,
    });
  }

  // Chỉ gộp khi có nhiều sản phẩm cùng explicit Group ID
  const groupedMap = new Map<string, RawParsedProduct[]>();
  for (const item of rawProducts) {
    const existing = groupedMap.get(item.groupId);
    if (existing) {
      existing.push(item);
    } else {
      groupedMap.set(item.groupId, [item]);
    }
  }

  const representativeScore = (item: RawParsedProduct): number => {
    const base = item.soldCountNumber > 0 ? item.soldCountNumber : 0;
    const officialBoost = item.isOfficial ? base + 100 : 0;
    return base + officialBoost;
  };

  const finalUsedSlugs = new Set<string>();
  const deduplicated: Array<{ firstRowIndex: number; product: ProductItem }> = [];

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

    const mergedSpecs = rep.specs || members.find((m) => m.specs?.length)?.specs;
    const mergedPros = rep.pros || members.find((m) => m.pros?.length)?.pros;
    const mergedCons = rep.cons || members.find((m) => m.cons?.length)?.cons;
    const mergedReviewContent =
      rep.reviewContent || members.find((m) => m.reviewContent)?.reviewContent;
    const mergedDescription =
      rep.description || members.find((m) => m.description)?.description;
    const mergedPriceUpdatedAt =
      rep.priceUpdatedAt || members.find((m) => m.priceUpdatedAt)?.priceUpdatedAt;

    const groupOffers: ProductOfferItem[] = sortedMembers.map((member, idx) => ({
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

    const {
      rowIndex: _rowIndex,
      sheetRowNumber: _sheetRowNumber,
      explicitGroupId: _explicitGroupId,
      isOfficial: _isOfficial,
      ...repProductFields
    } = rep;

    deduplicated.push({
      firstRowIndex,
      product: {
        ...repProductFields,
        slug: canonicalSlug,
        groupId,
        canonicalSlug,
        aliasSlugs,
        mergedSkus,
        groupOffers,
        priceUpdatedAt: mergedPriceUpdatedAt,
        description: mergedDescription,
        specs: mergedSpecs,
        pros: mergedPros,
        cons: mergedCons,
        reviewContent: mergedReviewContent,
      },
    });
  }

  deduplicated.sort((a, b) => a.firstRowIndex - b.firstRowIndex);
  const finalProducts = deduplicated.map((entry) => entry.product);

  const diagnostics: SheetParseDiagnostics = {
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
  };

  return { products: finalProducts, diagnostics };
}

export function parseSheetCsv(csvText: string): ProductItem[] {
  return parseSheetCsvWithDiagnostics(csvText).products;
}

export function extractCategories(products: ProductItem[]): CategorySummary[] {
  const map = new Map<string, CategorySummary>();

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

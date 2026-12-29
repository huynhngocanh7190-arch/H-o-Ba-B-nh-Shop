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
  industryName?: string;
  industrySlug?: string;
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
  level?: 1 | 2;
  parentSlug?: string;
  parentName?: string;
}

export interface IndustryGroup {
  slug: string;
  name: string;
  count: number;
  subcategories: CategorySummary[];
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
    const sheetName = parsed.searchParams.get('sheet')?.trim() || null;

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

const NEEDS_TITLE_SANITIZE_RE =
  /[<>\\"\n\r\t“”‘’]|&[a-z#0-9]+;|\\u|\s{2,}|\s[,.;:!?]/i;

const FEATURED_TRUE_TOKENS = new Set([
  'x',
  'co',
  'yes',
  'true',
  'hot',
  'main',
  'chinh',
  'ok',
  'ghim',
]);

interface RawParsedProduct extends ProductItem {
  rowIndex: number;
  sheetRowNumber: number;
  explicitGroupId: string;
  isOfficial: boolean;
}

interface ResolvedSheetHeaders {
  headerSku: string | null;
  headerIndustry: string | null;
  headerCategory: string | null;
  headerName: string | null;
  headerPrice: string | null;
  headerOriginalPrice: string | null;
  headerSold: string | null;
  headerAffiliateLink: string | null;
  headerProductLink: string | null;
  imageHeaders: string[];
  headerBadge: string | null;
  headerGroupId: string | null;
  headerPriorityGroup: string | null;
  headerFeatured: string | null;
  headerStatus: string | null;
  headerShopId: string | null;
  headerItemId: string | null;
  headerDescription: string | null;
  headerSpecs: string | null;
  headerPros: string | null;
  headerCons: string | null;
  headerReviewContent: string | null;
  headerPriceUpdatedAt: string | null;
  headerDup: string | null;
  idxSku: number;
  idxIndustry: number;
  idxCategory: number;
  idxName: number;
  idxPrice: number;
  idxOriginalPrice: number;
  idxSold: number;
  idxAffiliateLink: number;
  idxProductLink: number;
  idxImages: number[];
  idxBadge: number;
  idxGroupId: number;
  idxPriorityGroup: number;
  idxFeatured: number;
  idxStatus: number;
  idxShopId: number;
  idxItemId: number;
  idxDescription: number;
  idxSpecs: number;
  idxPros: number;
  idxCons: number;
  idxReviewContent: number;
  idxPriceUpdatedAt: number;
  idxDup: number;
}

function createEmptyDroppedCounts(): Record<DroppedRowReasonCode, number> {
  return {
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
}

function createEmptyResult(): ParseSheetCsvResult {
  return {
    products: [],
    diagnostics: {
      tong_dong_CSV_tai_ve: 0,
      tong_dong_hien_thi_tren_web: 0,
      so_dong_bi_loai: 0,
      so_dong_bi_loai_theo_ly_do: createEmptyDroppedCounts(),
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

function resolveSheetHeaders(rawFields: string[]): ResolvedSheetHeaders {
  const indexMap = new Map<string, number>();
  const headerEntries: Array<{ raw: string; norm: string }> = [];

  for (let i = 0; i < rawFields.length; i++) {
    const raw = rawFields[i];
    if (!raw || raw.startsWith('__empty_col_')) continue;
    if (!indexMap.has(raw)) {
      indexMap.set(raw, i);
      headerEntries.push({ raw, norm: normalizeHeaderKey(raw) });
    }
  }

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

  const toIdx = (header: string | null): number =>
    header !== null ? (indexMap.get(header) ?? -1) : -1;

  const isImageHeader = (norm: string) =>
    /\b(hinh anh|anh san pham|anh|image|hinh)\b/.test(norm) && !norm.includes('danh muc');
  const isPriorityHeader = (norm: string) => /\b(uu tien|priority)\b/.test(norm);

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
  // Tuyệt đối KHÔNG match cột "Nhóm ưu tiên" (tránh gộp nhầm toàn bộ dòng "ads" thành 1 nhóm)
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

  return {
    headerSku,
    headerIndustry,
    headerCategory,
    headerName,
    headerPrice,
    headerOriginalPrice,
    headerSold,
    headerAffiliateLink,
    headerProductLink,
    imageHeaders,
    headerBadge,
    headerGroupId,
    headerPriorityGroup,
    headerFeatured,
    headerStatus,
    headerShopId,
    headerItemId,
    headerDescription,
    headerSpecs,
    headerPros,
    headerCons,
    headerReviewContent,
    headerPriceUpdatedAt,
    headerDup,
    idxSku: toIdx(headerSku),
    idxIndustry: toIdx(headerIndustry),
    idxCategory: toIdx(headerCategory),
    idxName: toIdx(headerName),
    idxPrice: toIdx(headerPrice),
    idxOriginalPrice: toIdx(headerOriginalPrice),
    idxSold: toIdx(headerSold),
    idxAffiliateLink: toIdx(headerAffiliateLink),
    idxProductLink: toIdx(headerProductLink),
    idxImages: imageHeaders.map((h) => indexMap.get(h) ?? -1).filter((idx) => idx >= 0),
    idxBadge: toIdx(headerBadge),
    idxGroupId: toIdx(headerGroupId),
    idxPriorityGroup: toIdx(headerPriorityGroup),
    idxFeatured: toIdx(headerFeatured),
    idxStatus: toIdx(headerStatus),
    idxShopId: toIdx(headerShopId),
    idxItemId: toIdx(headerItemId),
    idxDescription: toIdx(headerDescription),
    idxSpecs: toIdx(headerSpecs),
    idxPros: toIdx(headerPros),
    idxCons: toIdx(headerCons),
    idxReviewContent: toIdx(headerReviewContent),
    idxPriceUpdatedAt: toIdx(headerPriceUpdatedAt),
    idxDup: toIdx(headerDup),
  };
}

function parseSpecList(raw: string): ProductSpec[] | undefined {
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
}

function parseBulletList(raw: string): string[] | undefined {
  const items = raw
    .split(/[\n;]+/)
    .map((item) => item.replace(/^[-•*+]\s*/, '').trim())
    .filter(Boolean);
  return items.length > 0 ? items : undefined;
}

function normalizeAsciiLower(text: string): string {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase();
}

function buildOfferDifferenceLabel(item: RawParsedProduct): string {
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
}

function representativeScore(item: RawParsedProduct): number {
  const base = item.soldCountNumber > 0 ? item.soldCountNumber : 0;
  const officialBoost = item.isOfficial ? base + 100 : 0;
  return base + officialBoost;
}

interface ParseAccumulator {
  headers: ResolvedSheetHeaders;
  emptyCounts: Record<DroppedRowReasonCode, number>;
  droppedSamples: DroppedRowDiagnostic[];
  missingPriceWarnings: number;
  missingImageWarnings: number;
  duplicateSlugDisambiguatedCount: number;
  seenUrlsByCategory: Set<string>;
  seenUrlsAnyCategory: Set<string>;
  usedRawSlugs: Set<string>;
  rawProducts: RawParsedProduct[];
  recordDrop: (
    sheetRowNumber: number,
    productName: string,
    code: DroppedRowReasonCode,
    detail: string,
  ) => void;
}

function createParseAccumulator(headers: ResolvedSheetHeaders): ParseAccumulator {
  const emptyCounts = createEmptyDroppedCounts();
  const droppedSamples: DroppedRowDiagnostic[] = [];
  return {
    headers,
    emptyCounts,
    droppedSamples,
    missingPriceWarnings: 0,
    missingImageWarnings: 0,
    duplicateSlugDisambiguatedCount: 0,
    seenUrlsByCategory: new Set<string>(),
    seenUrlsAnyCategory: new Set<string>(),
    usedRawSlugs: new Set<string>(),
    rawProducts: [],
    recordDrop(sheetRowNumber, productName, code, detail) {
      emptyCounts[code] += 1;
      if (droppedSamples.length < 20) {
        droppedSamples.push({
          dong_trong_sheet: sheetRowNumber,
          ten_san_pham: productName || '(Trống tên sản phẩm)',
          ly_do: detail,
          ma_ly_do: code,
        });
      }
    },
  };
}

function getArrayCell(row: string[], colIdx: number): string {
  if (colIdx < 0 || colIdx >= row.length) return '';
  const val = row[colIdx];
  return val ? val.trim() : '';
}

function processSheetRow(row: string[], idx: number, acc: ParseAccumulator): void {
  const rowIndex = idx + 1;
  const sheetRowNumber = idx + 2; // Hàng 1 là tiêu đề

  if (!Array.isArray(row)) {
    acc.recordDrop(sheetRowNumber, '', 'bo_loc_khac', 'Dòng CSV không hợp lệ');
    return;
  }

  const h = acc.headers;
  const rawName = getArrayCell(row, h.idxName);
  if (!rawName) {
    acc.recordDrop(sheetRowNumber, '', 'thieu_ten', 'Thiếu cột "Tên Sản Phẩm"');
    return;
  }

  // Respect TrangThai column: only display rows explicitly set to "Hien"
  if (h.idxStatus >= 0) {
    const rawStatus = getArrayCell(row, h.idxStatus);
    const normStatus = normalizeHeaderKey(rawStatus);
    if (normStatus && normStatus !== 'hien') {
      acc.recordDrop(sheetRowNumber, rawName, 'bo_loc_khac', `TrangThai = "${rawStatus}" (đang ẩn)`);
      return;
    }
  }

  const rawAffiliateCell = getArrayCell(row, h.idxAffiliateLink);
  const rawProductCell = getArrayCell(row, h.idxProductLink);
  const rawLink = rawAffiliateCell || rawProductCell;
  const affiliateUrl = buildShopeeAffiliateUrl(rawLink);

  if (!affiliateUrl || !affiliateUrl.startsWith('http')) {
    acc.recordDrop(
      sheetRowNumber,
      rawName,
      'thieu_link',
      rawLink
        ? `Link sản phẩm không hợp lệ: ${rawLink.slice(0, 60)}`
        : 'Thiếu cột "Link sản phẩm"',
    );
    return;
  }

  const industryName = getArrayCell(row, h.idxIndustry) || '';
  const rawCategoryName = getArrayCell(row, h.idxCategory);
  const categoryName = rawCategoryName || industryName || 'Sản phẩm khác';
  const categorySlug = slugifyCategory(categoryName);
  const resolvedIndustryName = industryName || categoryName;
  const resolvedIndustrySlug = slugifyCategory(resolvedIndustryName);

  const dedupeKey = `${categorySlug}::${affiliateUrl}`;
  if (acc.seenUrlsByCategory.has(dedupeKey)) {
    acc.recordDrop(
      sheetRowNumber,
      rawName,
      'trung_url',
      'Trùng hoàn toàn Link sản phẩm trong cùng Danh Mục',
    );
    return;
  }

  const dupMarker = getArrayCell(row, h.idxDup);
  if (dupMarker && dupMarker !== '1' && acc.seenUrlsAnyCategory.has(affiliateUrl)) {
    acc.recordDrop(
      sheetRowNumber,
      rawName,
      'loc_trung_khac_1',
      `Cột "Lọc trùng" = "${dupMarker}" (≠ 1) và trùng Link sản phẩm đã tồn tại`,
    );
    return;
  }
  acc.seenUrlsByCategory.add(dedupeKey);
  acc.seenUrlsAnyCategory.add(affiliateUrl);

  // Fast-path: only invoke expensive regex title sanitizer when rawName contains special artifacts;
  // full sanitization still runs lazily in detail view & JSON-LD metadata.
  const name = NEEDS_TITLE_SANITIZE_RE.test(rawName)
    ? sanitizeProductText(rawName, { field: 'title' }) || rawName
    : rawName;

  const images: string[] = [];
  for (let i = 0; i < h.idxImages.length; i++) {
    const cell = getArrayCell(row, h.idxImages[i]);
    if (!cell) continue;
    if (cell.includes('\n') || cell.includes(',') || cell.includes(';')) {
      const parts = cell.split(/[\n,;]+/);
      for (let p = 0; p < parts.length; p++) {
        const normalized = normalizeProductImageUrl(parts[p]);
        if (normalized) images.push(normalized);
      }
    } else {
      const normalized = normalizeProductImageUrl(cell);
      if (normalized) images.push(normalized);
    }
  }
  const image = images[0] || '';

  const rawPrice = getArrayCell(row, h.idxPrice);
  const { salePrice, maxPrice, priceText } = parsePriceField(rawPrice);
  if (salePrice <= 0) {
    acc.missingPriceWarnings += 1;
  }
  if (!image) {
    acc.missingImageWarnings += 1;
  }

  const rawOriginalPrice = getArrayCell(row, h.idxOriginalPrice);
  const originalPrice = rawOriginalPrice ? parseVndNumber(rawOriginalPrice) : undefined;
  const { count: soldCountNumber, label: soldCountLabel } = parseSoldCount(
    getArrayCell(row, h.idxSold),
  );

  const explicitBadge = getArrayCell(row, h.idxBadge) || undefined;
  const explicitGroupId = getArrayCell(row, h.idxGroupId);
  const priorityGroup = getArrayCell(row, h.idxPriorityGroup);
  const rawFeatured = getArrayCell(row, h.idxFeatured);
  let featuredOrder: number | undefined;
  if (rawFeatured) {
    const normFeat = normalizeHeaderKey(rawFeatured);
    if (/^\d+$/.test(normFeat)) {
      const parsedNum = Number.parseInt(normFeat, 10);
      if (parsedNum > 0) featuredOrder = parsedNum;
    } else if (FEATURED_TRUE_TOKENS.has(normFeat)) {
      featuredOrder = 100;
    }
  }

  const urlIds = extractShopeeIdsFromUrl(rawLink);
  const shopId = getArrayCell(row, h.idxShopId) || urlIds.shopId || '';
  const itemId = getArrayCell(row, h.idxItemId) || urlIds.itemId || '';
  // Defer full regex sanitization of long Markdown descriptions until detail view / search / JSON-LD
  // to eliminate multi-second main-thread blocking (TBT) when parsing 800+ rows on mobile.
  const description = getArrayCell(row, h.idxDescription);
  const rawSpecs = getArrayCell(row, h.idxSpecs);
  const rawPros = getArrayCell(row, h.idxPros);
  const rawCons = getArrayCell(row, h.idxCons);
  const rawReviewContent = getArrayCell(row, h.idxReviewContent);
  const priceUpdatedAt = getArrayCell(row, h.idxPriceUpdatedAt);

  const rawSku = getArrayCell(row, h.idxSku);
  const sku = rawSku || `HBB-${String(rowIndex).padStart(4, '0')}`;
  const baseSlug = createSlug(rawName, 65) || `san-pham-${sku.toLowerCase()}`;
  const slugResolution = buildUniqueSlug(baseSlug, acc.usedRawSlugs, itemId, shopId, sku);
  const rawSlug = slugResolution.slug;
  if (slugResolution.wasDisambiguated) {
    acc.duplicateSlugDisambiguatedCount += 1;
  }

  const enrichment = getProductReviewEnrichment(sku, rawSlug, acc.rawProducts.length + 1);
  const specs = (rawSpecs ? parseSpecList(rawSpecs) : undefined) || enrichment?.specs;
  const pros = (rawPros ? parseBulletList(rawPros) : undefined) || enrichment?.pros;
  const cons = (rawCons ? parseBulletList(rawCons) : undefined) || enrichment?.cons;
  const reviewContent = rawReviewContent || enrichment?.reviewContent;
  const rawNameLower = rawName.toLowerCase();
  const isOfficial = rawNameLower.includes('chính hãng') || rawNameLower.includes('mall');

  // Chỉ gộp nhóm khi bảng tính có cột Group ID / Mã nhóm rõ ràng (KHÔNG tự gộp mơ hồ làm ẩn sản phẩm)
  const normalizedExplicitGroup = explicitGroupId ? createSlug(explicitGroupId, 60) : '';
  const groupId = normalizedExplicitGroup || `single-${sku.toLowerCase()}`;

  acc.rawProducts.push({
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
    industryName: resolvedIndustryName,
    industrySlug: resolvedIndustrySlug,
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

function finalizeGroupEntry(
  groupId: string,
  members: RawParsedProduct[],
  finalUsedSlugs: Set<string>,
  acc: ParseAccumulator,
): { firstRowIndex: number; product: ProductItem } {
  const firstRowIndex =
    members.length === 1 ? members[0].rowIndex : Math.min(...members.map((m) => m.rowIndex));

  const sortedMembers =
    members.length === 1
      ? members
      : [...members].sort((a, b) => {
          const aHasVisualAndPrice = a.image && a.salePrice > 0 ? 1 : 0;
          const bHasVisualAndPrice = b.image && b.salePrice > 0 ? 1 : 0;
          if (bHasVisualAndPrice !== aHasVisualAndPrice) {
            return bHasVisualAndPrice - aHasVisualAndPrice;
          }

          // Prioritize highest LuotBan (soldCountNumber) for each GroupID representative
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
      acc.recordDrop(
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

  const aliasSlugs =
    members.length === 1
      ? []
      : Array.from(
          new Set(
            members
              .map((m) => m.slug)
              .filter((s) => s && s.toLowerCase() !== canonicalSlug.toLowerCase()),
          ),
        );
  const mergedSkus =
    members.length === 1 ? [rep.sku] : Array.from(new Set(members.map((m) => m.sku)));

  const mergedSpecs =
    members.length === 1 ? rep.specs : rep.specs || members.find((m) => m.specs?.length)?.specs;
  const mergedPros =
    members.length === 1 ? rep.pros : rep.pros || members.find((m) => m.pros?.length)?.pros;
  const mergedCons =
    members.length === 1 ? rep.cons : rep.cons || members.find((m) => m.cons?.length)?.cons;
  const mergedReviewContent =
    members.length === 1
      ? rep.reviewContent
      : rep.reviewContent || members.find((m) => m.reviewContent)?.reviewContent;
  const mergedDescription =
    members.length === 1
      ? rep.description
      : rep.description || members.find((m) => m.description)?.description;
  const mergedPriceUpdatedAt =
    members.length === 1
      ? rep.priceUpdatedAt
      : rep.priceUpdatedAt || members.find((m) => m.priceUpdatedAt)?.priceUpdatedAt;

  // Only populate groupOffers when a group genuinely has multiple offers to compare.
  // Single-item groups save ~1 MB of duplicated memory & localStorage JSON with zero behavior change.
  const groupOffers: ProductOfferItem[] =
    sortedMembers.length > 1
      ? sortedMembers.map((member, idx) => ({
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
        }))
      : [];

  const {
    rowIndex: _rowIndex,
    sheetRowNumber: _sheetRowNumber,
    explicitGroupId: _explicitGroupId,
    isOfficial: _isOfficial,
    ...repProductFields
  } = rep;

  return {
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
  };
}

function buildDiagnosticsFromAccumulator(
  acc: ParseAccumulator,
  totalCsvRows: number,
  finalProductsCount: number,
  csvParseErrors: number,
): SheetParseDiagnostics {
  const h = acc.headers;
  return {
    tong_dong_CSV_tai_ve: totalCsvRows,
    tong_dong_hien_thi_tren_web: finalProductsCount,
    so_dong_bi_loai: Math.max(0, totalCsvRows - finalProductsCount),
    so_dong_bi_loai_theo_ly_do: acc.emptyCounts,
    canh_bao_du_lieu_trong: {
      khong_co_gia: acc.missingPriceWarnings,
      khong_co_anh: acc.missingImageWarnings,
      trung_slug_da_them_hau_to_item_id: acc.duplicateSlugDisambiguatedCount,
    },
    toi_da_20_dong_dau_bi_loai: acc.droppedSamples,
    cot_da_nhan_dien: {
      danh_muc: h.headerCategory,
      ten_san_pham: h.headerName,
      gia_ban: h.headerPrice,
      gia_goc: h.headerOriginalPrice,
      luot_ban: h.headerSold,
      link_san_pham: h.headerProductLink,
      link_affiliate: h.headerAffiliateLink,
      hinh_anh: h.imageHeaders,
      mo_ta: h.headerDescription,
      loc_trung: h.headerDup,
      shop_id: h.headerShopId,
      item_id: h.headerItemId,
      nhom_uu_tien: h.headerPriorityGroup,
      nhan: h.headerBadge,
      tieu_diem: h.headerFeatured,
      ngay_cap_nhat: h.headerPriceUpdatedAt,
      group_id: h.headerGroupId,
    },
    csv_parse_errors: csvParseErrors,
  };
}

function parseCsvTableSync(cleanText: string): {
  fields: string[];
  rows: string[][];
  errorCount: number;
} {
  const parsed = Papa.parse<string[]>(cleanText, {
    header: false,
    skipEmptyLines: 'greedy',
  });
  const allRows = parsed.data || [];
  if (allRows.length === 0) {
    return { fields: [], rows: [], errorCount: parsed.errors.length };
  }
  const fields = (allRows[0] || []).map((header, index) => {
    const trimmed = String(header ?? '').trim();
    return trimmed || `__empty_col_${index}`;
  });
  return {
    fields,
    rows: allRows.slice(1),
    errorCount: parsed.errors.length,
  };
}

const CSV_WORKER_SOURCE = `
self.onmessage = function(e) {
  try {
    var text = e.data || '';
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    var len = text.length;
    var rows = [];
    var row = [];
    var field = '';
    var i = 0;
    var inQuotes = false;
    var hasNonWhitespace = false;

    while (i < len) {
      var ch = text.charCodeAt(i);
      if (inQuotes) {
        if (ch === 34) {
          if (i + 1 < len && text.charCodeAt(i + 1) === 34) {
            field += '"';
            i += 2;
            continue;
          }
          inQuotes = false;
          i++;
          continue;
        }
        var start = i;
        while (i < len && text.charCodeAt(i) !== 34) i++;
        var chunk = text.slice(start, i);
        field += chunk;
        if (!hasNonWhitespace && chunk.trim().length > 0) hasNonWhitespace = true;
        continue;
      }

      if (ch === 34 && field.length === 0) {
        inQuotes = true;
        i++;
        continue;
      }
      if (ch === 44) {
        row.push(field);
        field = '';
        i++;
        continue;
      }
      if (ch === 13 || ch === 10) {
        row.push(field);
        if (hasNonWhitespace) rows.push(row);
        row = [];
        field = '';
        hasNonWhitespace = false;
        if (ch === 13 && i + 1 < len && text.charCodeAt(i + 1) === 10) i++;
        i++;
        continue;
      }
      var segStart = i;
      while (i < len) {
        var c = text.charCodeAt(i);
        if (c === 44 || c === 13 || c === 10 || c === 34) break;
        i++;
      }
      var seg = text.slice(segStart, i);
      field += seg;
      if (!hasNonWhitespace && seg.trim().length > 0) hasNonWhitespace = true;
    }

    if (field.length > 0 || row.length > 0) {
      row.push(field);
      if (hasNonWhitespace) rows.push(row);
    }

    if (rows.length === 0) {
      self.postMessage({ fields: [], rows: [], errorCount: 0 });
      return;
    }

    var rawHeader = rows[0];
    var fields = new Array(rawHeader.length);
    for (var h = 0; h < rawHeader.length; h++) {
      var trimmed = (rawHeader[h] || '').trim();
      fields[h] = trimmed || ('__empty_col_' + h);
    }
    self.postMessage({ fields: fields, rows: rows.slice(1), errorCount: 0 });
  } catch (err) {
    self.postMessage({ error: String(err) });
  }
};
`;

function parseCsvTableInWorker(
  cleanText: string,
  signal?: AbortSignal,
): Promise<{ fields: string[]; rows: string[][]; errorCount: number } | null> {
  if (
    typeof Worker === 'undefined' ||
    typeof Blob === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return Promise.resolve(null);
  }

  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }

    let worker: Worker | null = null;
    let blobUrl: string | null = null;
    let settled = false;

    const cleanup = () => {
      if (signal) signal.removeEventListener('abort', handleAbort);
      if (worker) {
        worker.terminate();
        worker = null;
      }
      if (blobUrl) {
        URL.revokeObjectURL(blobUrl);
        blobUrl = null;
      }
    };

    const handleAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new DOMException('Aborted', 'AbortError'));
    };

    try {
      const blob = new Blob([CSV_WORKER_SOURCE], { type: 'application/javascript' });
      blobUrl = URL.createObjectURL(blob);
      worker = new Worker(blobUrl);
    } catch {
      cleanup();
      resolve(null);
      return;
    }

    if (signal) {
      signal.addEventListener('abort', handleAbort, { once: true });
    }

    worker.onmessage = (event: MessageEvent) => {
      if (settled) return;
      settled = true;
      const data = event.data as
        | { fields: string[]; rows: string[][]; errorCount: number }
        | { error: string };
      cleanup();
      if (!data || 'error' in data || !Array.isArray(data.fields) || !Array.isArray(data.rows)) {
        resolve(null);
        return;
      }
      resolve(data);
    };

    worker.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(null);
    };

    worker.postMessage(cleanText);
  });
}

function yieldToMainThread(signal?: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    let onAbort: (() => void) | null = null;
    const timer = setTimeout(() => {
      if (signal && onAbort) {
        signal.removeEventListener('abort', onAbort);
      }
      if (signal?.aborted) {
        reject(new DOMException('Aborted', 'AbortError'));
        return;
      }
      resolve();
    }, 0);
    if (signal) {
      onAbort = () => {
        clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      };
      signal.addEventListener('abort', onAbort, { once: true });
    }
  });
}

function buildGroupedMap(rawProducts: RawParsedProduct[]): Map<string, RawParsedProduct[]> {
  const groupedMap = new Map<string, RawParsedProduct[]>();
  for (let i = 0; i < rawProducts.length; i++) {
    const item = rawProducts[i];
    const existing = groupedMap.get(item.groupId);
    if (existing) {
      existing.push(item);
    } else {
      groupedMap.set(item.groupId, [item]);
    }
  }
  return groupedMap;
}

export function parseSheetCsvWithDiagnostics(csvText: string): ParseSheetCsvResult {
  const cleanText = String(csvText || '').replace(/^\uFEFF/, '');
  if (!cleanText.trim()) return createEmptyResult();

  const table = parseCsvTableSync(cleanText);
  const headers = resolveSheetHeaders(table.fields);
  const acc = createParseAccumulator(headers);
  const totalCsvRows = table.rows.length;

  for (let idx = 0; idx < totalCsvRows; idx++) {
    processSheetRow(table.rows[idx], idx, acc);
  }

  const groupedMap = buildGroupedMap(acc.rawProducts);
  const finalUsedSlugs = new Set<string>();
  const deduplicated: Array<{ firstRowIndex: number; product: ProductItem }> = [];

  for (const [groupId, members] of groupedMap.entries()) {
    deduplicated.push(finalizeGroupEntry(groupId, members, finalUsedSlugs, acc));
  }

  deduplicated.sort((a, b) => a.firstRowIndex - b.firstRowIndex);
  const finalProducts = deduplicated.map((entry) => entry.product);

  return {
    products: finalProducts,
    diagnostics: buildDiagnosticsFromAccumulator(
      acc,
      totalCsvRows,
      finalProducts.length,
      table.errorCount,
    ),
  };
}

/**
 * Parses CSV off the main thread in an inline Blob Web Worker (RFC-4180) and
 * transforms rows in short (~8ms) time-sliced batches so the main thread never
 * incurs a >50ms Long Task (TBT) on mobile CPUs.
 */
export async function parseSheetCsvAsync(
  csvText: string,
  signal?: AbortSignal,
): Promise<ParseSheetCsvResult> {
  const cleanText = String(csvText || '').replace(/^\uFEFF/, '');
  if (!cleanText.trim()) return createEmptyResult();

  const workerTable = await parseCsvTableInWorker(cleanText, signal);
  const table = workerTable ?? parseCsvTableSync(cleanText);
  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  const headers = resolveSheetHeaders(table.fields);
  const acc = createParseAccumulator(headers);
  const totalCsvRows = table.rows.length;
  const now = () =>
    typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? performance.now()
      : Date.now();
  const SLICE_BUDGET_MS = 8;

  let sliceStart = now();
  for (let idx = 0; idx < totalCsvRows; idx++) {
    processSheetRow(table.rows[idx], idx, acc);
    if (idx + 1 < totalCsvRows && now() - sliceStart >= SLICE_BUDGET_MS) {
      await yieldToMainThread(signal);
      sliceStart = now();
    }
  }

  const groupedMap = buildGroupedMap(acc.rawProducts);
  const finalUsedSlugs = new Set<string>();
  const deduplicated: Array<{ firstRowIndex: number; product: ProductItem }> = [];

  sliceStart = now();
  let groupCount = 0;
  for (const [groupId, members] of groupedMap.entries()) {
    deduplicated.push(finalizeGroupEntry(groupId, members, finalUsedSlugs, acc));
    groupCount += 1;
    if (groupCount < groupedMap.size && now() - sliceStart >= SLICE_BUDGET_MS) {
      await yieldToMainThread(signal);
      sliceStart = now();
    }
  }

  deduplicated.sort((a, b) => a.firstRowIndex - b.firstRowIndex);
  const finalProducts = deduplicated.map((entry) => entry.product);

  return {
    products: finalProducts,
    diagnostics: buildDiagnosticsFromAccumulator(
      acc,
      totalCsvRows,
      finalProducts.length,
      table.errorCount,
    ),
  };
}

export function parseSheetCsv(csvText: string): ProductItem[] {
  return parseSheetCsvWithDiagnostics(csvText).products;
}

const INDUSTRY_DISPLAY_ORDER = [
  'xe-dien',
  'cong-nghe',
  'gia-dung-thong-minh',
  'noi-that-goc-lam-viec',
  'qua-tet-doi-song',
];

export function extractIndustryGroups(products: ProductItem[]): IndustryGroup[] {
  const industryMap = new Map<
    string,
    { slug: string; name: string; count: number; subs: Map<string, CategorySummary> }
  >();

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

  return Array.from(industryMap.values())
    .map((entry) => ({
      slug: entry.slug,
      name: entry.name,
      count: entry.count,
      subcategories: Array.from(entry.subs.values()).sort((a, b) => b.count - a.count),
    }))
    .sort((a, b) => {
      const ia = INDUSTRY_DISPLAY_ORDER.indexOf(a.slug);
      const ib = INDUSTRY_DISPLAY_ORDER.indexOf(b.slug);
      if (ia >= 0 && ib >= 0) return ia - ib;
      if (ia >= 0) return -1;
      if (ib >= 0) return 1;
      return b.count - a.count;
    });
}

export function extractCategories(products: ProductItem[]): CategorySummary[] {
  const groups = extractIndustryGroups(products);
  const result: CategorySummary[] = [];
  const seen = new Set<string>();

  for (const group of groups) {
    if (!seen.has(group.slug)) {
      seen.add(group.slug);
      result.push({
        slug: group.slug,
        name: group.name,
        count: group.count,
        level: 1,
      });
    }
    for (const sub of group.subcategories) {
      if (!seen.has(sub.slug)) {
        seen.add(sub.slug);
        result.push(sub);
      }
    }
  }

  return result;
}

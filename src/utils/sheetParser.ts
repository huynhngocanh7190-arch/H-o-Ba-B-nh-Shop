import { getProductReviewEnrichment } from '../data/productReviews';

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
  priceText: string;
  originalPrice?: number;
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
  priceText: string;
  originalPrice?: number;
  soldCountNumber: number;
  soldCountLabel: string;
  badge: ProductBadge;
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

const SLUG_JUNK_TAG_PATTERN =
  /(?:h[oỏ]a\s*t[oố]c|freeship|free\s*ship|mi[eễ]n\s*ph[ií](?:\s*ship|\s*v[aậ]n\s*chuy[eể]n)?|t[aặ]ng(?:\s*k[eè]m|\s*pk)?|qu[aà]\s*t[aặ]ng|gi[aả]m\s*gi[aá]|sale|khuy[eế]n\s*m[aã]i|ch[ií]nh\s*h[aã]ng|lo[aạ]i\s*t[oố]t|new\s*\d*|hot(?:\s*trend)?|s[aẵ]n\s*h[aà]ng|full\s*box|gi[aá]\s*t[oố]t|gi[aá]\s*r[eẻ]|si[eê]u\s*r[eẻ]|x[aả]\s*kho|giao\s*nhanh|hcm|tp\.?\s*hcm|hn|h[aà]\s*n[oộ]i|to[aà]n\s*qu[oố]c|voucher|deal\s*hot|mall|auth|bh\s*\d+|b[aả]o\s*h[aà]nh)/i;

function toBasicVietnameseSlug(text: string): string {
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

function truncateSlugAtWordBoundary(slug: string, maxLength: number): string {
  if (!slug || maxLength <= 0 || slug.length <= maxLength) return slug;
  const sliced = slug.slice(0, maxLength);
  const lastDash = sliced.lastIndexOf('-');
  const trimmed = lastDash >= Math.floor(maxLength * 0.5) ? sliced.slice(0, lastDash) : sliced;
  return trimmed.replace(/-+$/g, '');
}

/**
 * Chuyển tên sản phẩm hoặc danh mục thành slug chuẩn SEO tiếng Việt không dấu,
 * viết thường, nối bằng dấu gạch ngang, tự động lọc bỏ các tiền tố rác như
 * "[Hỏa tốc HCM]", "(Hỏa tốc)", ký tự đặc biệt và giới hạn độ dài gọn gàng.
 */
export function createSlug(input: string, maxLength = 65): string {
  const original = String(input || '').trim();
  if (!original) return '';

  let cleaned = original
    // Loại bỏ emoji và ký tự trang trí đặc biệt
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{200D}]/gu, ' ')
    .replace(/[•●▪▫★☆✦✧❖►▶✔✓✕✖]/g, ' ');

  // Lọc bỏ các cụm thẻ rác nằm trong ngoặc vuông/ngoặc tròn/ngoặc Nhật ở mọi vị trí
  cleaned = cleaned
    .replace(/\[([^\]]{1,60})\]/g, (match, inner: string) =>
      SLUG_JUNK_TAG_PATTERN.test(inner) ? ' ' : match,
    )
    .replace(/[(（]([^)）]{1,60})[)）]/g, (match, inner: string) =>
      SLUG_JUNK_TAG_PATTERN.test(inner) ? ' ' : match,
    )
    .replace(/【([^】]{1,60})】/g, (match, inner: string) =>
      SLUG_JUNK_TAG_PATTERN.test(inner) ? ' ' : match,
    );

  // Lọc lặp các tiền tố dạng [...] / (...) / 【...】 còn sót ngay đầu chuỗi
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

  // Lọc các cụm khuyến mãi thừa ở cuối chuỗi sau dấu | hoặc -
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

export function slugifyCategory(name: string): string {
  return createSlug(name, 60) || 'san-pham-khac';
}

export function findProductBySlug(
  products: ProductItem[],
  rawSlug?: string | null,
): ProductItem | null {
  if (!rawSlug) return null;
  let decoded = rawSlug;
  try {
    decoded = decodeURIComponent(rawSlug);
  } catch {
    decoded = rawSlug;
  }
  const normalized = decoded.trim().toLowerCase();
  if (!normalized) return null;

  // 1. Ưu tiên khớp chính xác slug đại diện (canonical slug)
  const exactMatch = products.find((p) => p.slug.toLowerCase() === normalized);
  if (exactMatch) return exactMatch;

  // 2. Khớp với slug cũ / alias của các mã đã gộp vào nhóm
  const aliasMatch = products.find((p) =>
    p.aliasSlugs?.some((alias) => alias.toLowerCase() === normalized),
  );
  if (aliasMatch) return aliasMatch;

  // 3. Khớp với SKU đại diện hoặc bất kỳ SKU nào đã gộp trong nhóm (vd: /san-pham/HBB-0004)
  return (
    products.find(
      (p) =>
        p.sku.toLowerCase() === normalized ||
        normalized.endsWith(`-${p.sku.toLowerCase()}`) ||
        p.mergedSkus?.some(
          (sku) =>
            sku.toLowerCase() === normalized ||
            normalized.endsWith(`-${sku.toLowerCase()}`),
        ),
    ) || null
  );
}

export function findCategoryBySlug(
  categories: CategorySummary[],
  rawSlug?: string | null,
): CategorySummary | null {
  if (!rawSlug) return null;
  let decoded = rawSlug;
  try {
    decoded = decodeURIComponent(rawSlug);
  } catch {
    decoded = rawSlug;
  }
  const normalized = decoded.trim().toLowerCase();
  if (!normalized) return null;

  return (
    categories.find((c) => c.slug.toLowerCase() === normalized) ||
    categories.find((c) => toBasicVietnameseSlug(c.name) === normalized) ||
    null
  );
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

function parseCsvMatrix(csvText: string): string[][] {
  const cleanText = csvText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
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

function parseVndNumber(raw: string): number {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return 0;
  return Number.parseInt(digits, 10) || 0;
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
  let title = String(rawName || '')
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
    const cleanedDesc = stripEmojisAndSymbols(product.description.trim())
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

function inferBadge(
  explicitBadge: string | undefined,
  soldCount: number,
  salePrice: number,
  originalPrice: number | undefined,
  rowIndex: number,
): ProductBadge {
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

const ENV_AFFILIATE_ID =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_SHOPEE_AFFILIATE_ID
    ? String(import.meta.env.VITE_SHOPEE_AFFILIATE_ID).trim()
    : '';

export const DEFAULT_SHOPEE_AFFILIATE_ID = '17337660318';
export const SHOPEE_AFFILIATE_ID = ENV_AFFILIATE_ID || DEFAULT_SHOPEE_AFFILIATE_ID;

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

export function parseSheetCsv(csvText: string): ProductItem[] {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length < 2) return [];

  const headers = matrix[0].map(normalizeHeaderKey);

  const findCol = (...candidates: string[]): number => {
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

  const findLinkCol = (...candidates: string[]): number => {
    const isImageHeader = (h: string) =>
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
  const colSpecs = findCol('thong so ky thuat', 'thong so', 'specs');
  const colPros = findCol('uu diem', 'pros');
  const colCons = findCol('nhuoc diem', 'cons');
  const colReviewContent = findCol('danh gia chi tiet', 'bai danh gia', 'review');
  const colDup = findCol('loc trung');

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
    explicitGroupId: string;
    preferredGroupSlug?: string;
    isOfficial: boolean;
  }

  const EXPLICIT_SKU_GROUP_OVERRIDES: Record<
    string,
    { groupId: string; preferredSlug: string }
  > = {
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

  const AUTO_MODEL_GROUP_RULES: Array<{
    groupId: string;
    preferredSlug: string;
    pattern: RegExp;
  }> = [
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

  const normalizeAsciiLower = (text: string): string =>
    String(text || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .toLowerCase();

  const buildCoreProductKey = (name: string): string => {
    return normalizeAsciiLower(name)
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
  };

  const resolveProductGroup = (
    sku: string,
    name: string,
    categorySlug: string,
    explicitGroupId: string,
  ): { groupId: string; preferredSlug?: string } => {
    if (explicitGroupId) {
      const normalizedGroup = createSlug(explicitGroupId, 60);
      if (normalizedGroup) {
        return { groupId: normalizedGroup };
      }
    }

    const skuOverride = EXPLICIT_SKU_GROUP_OVERRIDES[sku.toUpperCase()];
    if (skuOverride) {
      return skuOverride;
    }

    const asciiName = normalizeAsciiLower(name);
    for (const rule of AUTO_MODEL_GROUP_RULES) {
      if (rule.pattern.test(asciiName)) {
        return {
          groupId: rule.groupId,
          preferredSlug: rule.preferredSlug,
        };
      }
    }

    const coreKey = buildCoreProductKey(name);
    if (coreKey.length >= 8) {
      return {
        groupId: `${categorySlug}::${coreKey}`,
      };
    }

    return { groupId: `single-${sku.toLowerCase()}` };
  };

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

  const seenUrlsByCategory = new Set<string>();
  const usedRawSlugs = new Set<string>();
  const rawProducts: RawParsedProduct[] = [];

  for (let i = 1; i < matrix.length; i++) {
    const row = matrix[i];
    if (!row || row.length < 4) continue;

    const categoryName = (colCategory >= 0 ? row[colCategory] : row[0] || '').trim() || 'Sản phẩm khác';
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
    const rawSpecs = colSpecs >= 0 ? (row[colSpecs] || '').trim() : '';
    const rawPros = colPros >= 0 ? (row[colPros] || '').trim() : '';
    const rawCons = colCons >= 0 ? (row[colCons] || '').trim() : '';
    const rawReviewContent = colReviewContent >= 0 ? (row[colReviewContent] || '').trim() : '';
    const dupMarker = colDup >= 0 ? (row[colDup] || '').trim() : '';

    if (!name || !affiliateUrl || !affiliateUrl.startsWith('http')) continue;

    // Lọc bỏ các dòng trùng lặp hoàn toàn cùng danh mục + URL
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

    const enrichment = getProductReviewEnrichment(sku, rawSlug, rawProducts.length + 1);
    const specs = (rawSpecs ? parseSpecList(rawSpecs) : undefined) || enrichment?.specs;
    const pros = (rawPros ? parseBulletList(rawPros) : undefined) || enrichment?.pros;
    const cons = (rawCons ? parseBulletList(rawCons) : undefined) || enrichment?.cons;
    const reviewContent = rawReviewContent || enrichment?.reviewContent;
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
      specs,
      pros,
      cons,
      reviewContent: reviewContent || undefined,
      rowIndex: i,
      explicitGroupId,
      preferredGroupSlug: groupMeta.preferredSlug,
      isOfficial,
    });
  }

  // Gộp nhóm sản phẩm trùng để chọn 1 sản phẩm đại diện duy nhất mỗi nhóm (chống Keyword Cannibalization)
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

      const aEnriched = a.reviewContent || a.specs?.length ? 1 : 0;
      const bEnriched = b.reviewContent || b.specs?.length ? 1 : 0;
      if (bEnriched !== aEnriched) return bEnriched - aEnriched;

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

    // Kế thừa mô tả / bài đánh giá / thông số nếu thành viên khác trong nhóm có sẵn
    const mergedSpecs = rep.specs || members.find((m) => m.specs?.length)?.specs;
    const mergedPros = rep.pros || members.find((m) => m.pros?.length)?.pros;
    const mergedCons = rep.cons || members.find((m) => m.cons?.length)?.cons;
    const mergedReviewContent =
      rep.reviewContent || members.find((m) => m.reviewContent)?.reviewContent;
    const mergedDescription =
      rep.description || members.find((m) => m.description)?.description;

    const groupOffers: ProductOfferItem[] = sortedMembers.map((member, idx) => ({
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

    const {
      rowIndex: _rowIndex,
      explicitGroupId: _explicitGroupId,
      preferredGroupSlug: _preferredGroupSlug,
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
        description: mergedDescription,
        specs: mergedSpecs,
        pros: mergedPros,
        cons: mergedCons,
        reviewContent: mergedReviewContent,
      },
    });
  }

  deduplicated.sort((a, b) => a.firstRowIndex - b.firstRowIndex);
  return deduplicated.map((entry) => entry.product);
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

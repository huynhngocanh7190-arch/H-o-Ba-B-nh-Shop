/**
 * Nguồn chân lý duy nhất (Single Source of Truth) cho việc tạo slug và tìm sản phẩm/danh mục theo slug.
 * Được dùng chung giữa Frontend (Vite/React) và Backend SSR / Sitemap (Vercel API).
 */

const SLUG_JUNK_TAG_PATTERN =
  /(?:h[oỏ]a\s*t[oố]c|freeship|free\s*ship|mi[eễ]n\s*ph[ií](?:\s*ship|\s*v[aậ]n\s*chuy[eể]n)?|t[aặ]ng(?:\s*k[eè]m|\s*pk)?|qu[aà]\s*t[aặ]ng|gi[aả]m\s*gi[aá]|sale|khuy[eế]n\s*m[aã]i|ch[ií]nh\s*h[aã]ng|lo[aạ]i\s*t[oố]t|new\s*\d*|hot(?:\s*trend)?|s[aẵ]n\s*h[aà]ng|full\s*box|gi[aá]\s*t[oố]t|gi[aá]\s*r[eẻ]|si[eê]u\s*r[eẻ]|x[aả]\s*kho|giao\s*nhanh|hcm|tp\.?\s*hcm|hn|h[aà]\s*n[oộ]i|to[aà]n\s*qu[oố]c|voucher|deal\s*hot|mall|auth|bh\s*\d+|b[aả]o\s*h[aà]nh)/i;

export function toBasicVietnameseSlug(text) {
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

export function truncateSlugAtWordBoundary(slug, maxLength) {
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
export function createSlug(input, maxLength = 65) {
  const original = String(input || '').trim();
  if (!original) return '';

  let cleaned = original
    // Loại bỏ emoji và ký tự trang trí đặc biệt
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{200D}]/gu, ' ')
    .replace(/[•●▪▫★☆✦✧❖►▶✔✓✕✖]/g, ' ');

  // Lọc bỏ các cụm thẻ rác nằm trong ngoặc vuông/ngoặc tròn/ngoặc Nhật ở mọi vị trí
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
    .replace(
      /\|[^|]*(?:gi[aá]\s*t[oố]t|giao\s*nhanh|freeship|gi[aá]\s*r[eẻ]|t[aặ]ng\s*pk|qu[aà]\s*t[aặ]ng|h[oỏ]a\s*t[oố]c)[^|]*/gi,
      ' ',
    )
    .replace(/\s{2,}/g, ' ')
    .trim();

  let slug = toBasicVietnameseSlug(cleaned);
  if (!slug) {
    slug = toBasicVietnameseSlug(original);
  }

  return truncateSlugAtWordBoundary(slug, maxLength);
}

/**
 * Chuẩn hóa tham số slug từ URL (:slug) về cùng định dạng ASCII không dấu viết thường
 * để đối chiếu an toàn với slug đã tạo từ createSlug().
 */
export function normalizeSlugParam(rawSlug) {
  if (!rawSlug) return '';
  let decoded = String(rawSlug);
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    decoded = String(rawSlug);
  }
  const stripped = decoded.trim().replace(/^\/+|\/+$/g, '');
  return toBasicVietnameseSlug(stripped);
}

export function slugifyCategory(name) {
  return createSlug(name, 60) || 'san-pham-khac';
}

/**
 * Lấy đường dẫn slug chuẩn duy nhất của sản phẩm để gắn lên các liên kết trang chủ,
 * trang danh mục, bài viết và sitemap.
 */
export function getProductSlug(product) {
  if (!product) return '';
  if (product.slug) {
    const normalized = normalizeSlugParam(product.slug);
    if (normalized) return normalized;
  }
  if (product.canonicalSlug) {
    const normalized = normalizeSlugParam(product.canonicalSlug);
    if (normalized) return normalized;
  }
  const fromName = createSlug(product.name || '', 65);
  if (fromName) return fromName;
  return product.sku ? `san-pham-${toBasicVietnameseSlug(product.sku)}` : '';
}

const SKU_MATCH_STOP_WORDS = new Set([
  'va',
  'cho',
  'voi',
  'cac',
  'cua',
  'tai',
  'hang',
  'chinh',
  'gia',
  'tot',
  'ban',
  'mua',
  'loai',
  'moi',
  'sieu',
  'dep',
  'nhe',
  'cao',
  'cap',
  'tien',
  'loi',
  'khong',
  'co',
  'bo',
  'duoc',
  'dung',
  'tu',
  'den',
  'trong',
  'ngoai',
  'mot',
  'hai',
  'ba',
  'hbb',
]);

function extractMatchTokens(text) {
  return toBasicVietnameseSlug(text)
    .split('-')
    .filter((token) => token.length >= 2 && !SKU_MATCH_STOP_WORDS.has(token));
}

function isCompatibleSlugForProduct(baseSlug, product) {
  const urlTokens = Array.from(new Set(extractMatchTokens(baseSlug)));
  if (urlTokens.length === 0) return false;

  const productTokenSet = new Set(extractMatchTokens(product?.name || ''));
  if (productTokenSet.size === 0) return false;

  let overlap = 0;
  for (const token of urlTokens) {
    if (productTokenSet.has(token)) overlap += 1;
  }

  const recall = overlap / urlTokens.length;
  const precision = overlap / productTokenSet.size;
  const f1 = recall + precision > 0 ? (2 * recall * precision) / (recall + precision) : 0;

  return urlTokens.length === 1 ? overlap === 1 && precision >= 0.5 : overlap >= 3 && recall >= 0.7 && f1 >= 0.65;
}

/**
 * Tìm sản phẩm theo slug sử dụng cùng 1 hệ thống chuẩn hóa createSlug / normalizeSlugParam
 * để tuyệt đối không lệch ký tự giữa trang chủ, trang chi tiết và SSR.
 */
export function findProductBySlug(products, rawSlug) {
  if (!rawSlug || !Array.isArray(products) || products.length === 0) return null;

  let decoded = String(rawSlug);
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    decoded = String(rawSlug);
  }

  const trimmed = decoded.trim().replace(/^\/+|\/+$/g, '');
  if (!trimmed) return null;

  const normalized = toBasicVietnameseSlug(trimmed);
  const cleanedSlug = createSlug(trimmed, 65);
  const strippedSkuBase = normalized.replace(/-hbb-\d+$/i, '').replace(/-+$/, '');
  const strippedSkuCleaned =
    strippedSkuBase && strippedSkuBase !== normalized ? createSlug(strippedSkuBase, 65) : '';

  if (!normalized && !cleanedSlug) return null;

  const matchCandidate = (candidateNorm, candidateClean) => {
    if (!candidateNorm && !candidateClean) return null;

    // 1. Ưu tiên khớp chính xác slug đại diện (canonical slug)
    const exactMatch = products.find((p) => {
      const productSlug = getProductSlug(p);
      return (
        (candidateNorm && productSlug === candidateNorm) ||
        (candidateClean && productSlug === candidateClean)
      );
    });
    if (exactMatch) return exactMatch;

    // 2. Khớp với slug cũ / alias của các mã đã gộp trong cùng nhóm
    const aliasMatch = products.find(
      (p) =>
        Array.isArray(p.aliasSlugs) &&
        p.aliasSlugs.some((alias) => {
          const normAlias = normalizeSlugParam(alias);
          return (
            (candidateNorm && normAlias === candidateNorm) ||
            (candidateClean && normAlias === candidateClean)
          );
        }),
    );
    if (aliasMatch) return aliasMatch;

    // 3. Khớp trực tiếp theo tên sản phẩm hoặc các phiên bản trong nhóm thông qua cùng hàm createSlug
    const byGeneratedName = products.find((p) => {
      const generated = createSlug(p.name || '', 65);
      if (
        generated &&
        ((candidateNorm && generated === candidateNorm) ||
          (candidateClean && generated === candidateClean))
      ) {
        return true;
      }
      if (Array.isArray(p.groupOffers)) {
        return p.groupOffers.some((offer) => {
          const offerSlug = normalizeSlugParam(offer.originalSlug);
          const offerFromName = createSlug(offer.name || '', 65);
          return (
            (offerSlug &&
              ((candidateNorm && offerSlug === candidateNorm) ||
                (candidateClean && offerSlug === candidateClean))) ||
            (offerFromName &&
              ((candidateNorm && offerFromName === candidateNorm) ||
                (candidateClean && offerFromName === candidateClean)))
          );
        });
      }
      return false;
    });
    return byGeneratedName || null;
  };

  const directMatch = matchCandidate(normalized, cleanedSlug);
  if (directMatch) return directMatch;

  // 4. Với URL cũ có hậu tố -hbb-XXXX, ưu tiên tìm đúng sản phẩm theo phần tên gốc trước
  //    (tránh redirect sai sang sản phẩm khác khi số thứ tự dòng trong Google Sheet bị dịch chuyển)
  if (strippedSkuBase && strippedSkuBase !== normalized) {
    const baseMatch = matchCandidate(strippedSkuBase, strippedSkuCleaned);
    if (baseMatch) return baseMatch;
  }

  // 5. Khớp theo SKU:
  //    - Cho phép khớp trực tiếp khi tham số CHỈ là mã SKU (vd: "hbb-0017", dùng trong nhúng blog)
  //    - Với URL dạng "<ten-san-pham>-hbb-XXXX", chỉ khớp nếu tên sản phẩm thực sự tương đồng
  //      để tránh 301 sai sang sản phẩm khác khi dòng Google Sheet bị chèn/đảo vị trí.
  const lowerTrimmed = trimmed.toLowerCase();
  const isBareSku = /^hbb-\d+$/i.test(normalized);
  const matchesSkuSafely = (skuValue, product) => {
    const s = String(skuValue || '').toLowerCase();
    if (!s) return false;
    if (s === lowerTrimmed || s === normalized) return true;
    if (!isBareSku && normalized.endsWith(`-${s}`)) {
      return isCompatibleSlugForProduct(strippedSkuBase, product);
    }
    return false;
  };

  return (
    products.find((p) => {
      if (matchesSkuSafely(p.sku, p)) return true;
      if (Array.isArray(p.mergedSkus)) {
        return p.mergedSkus.some((sku) => matchesSkuSafely(sku, p));
      }
      return false;
    }) || null
  );
}

/**
 * Tìm danh mục theo slug sử dụng cùng 1 hàm slugifyCategory / normalizeSlugParam.
 */
export function findCategoryBySlug(categories, rawSlug) {
  if (!rawSlug || !Array.isArray(categories) || categories.length === 0) return null;

  const normalized = normalizeSlugParam(rawSlug);
  const cleaned = slugifyCategory(String(rawSlug));
  if (!normalized) return null;

  return (
    categories.find((c) => {
      const catSlug = normalizeSlugParam(c.slug);
      return catSlug === normalized || catSlug === cleaned;
    }) ||
    categories.find((c) => {
      const fromName = slugifyCategory(c.name);
      return fromName === normalized || toBasicVietnameseSlug(c.name) === normalized;
    }) ||
    null
  );
}

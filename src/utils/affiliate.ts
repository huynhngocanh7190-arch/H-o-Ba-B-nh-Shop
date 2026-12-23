import type { MouseEvent as ReactMouseEvent } from 'react';

/**
 * ============================================================================
 * AFFILIATE ATTRIBUTION (sub_id) & GA4 / GOOGLE TAG TRACKING HELPER
 * ============================================================================
 * - Tự động đọc và lưu tham số chiến dịch từ URL landing (utm_campaign, utm_term,
 *   utm_content, gclid) vào sessionStorage + cookie ngắn hạn.
 * - Tự động sinh mã `sub_id` URL-safe (<= 100 ký tự) theo ưu tiên:
 *   1) Tham số chiến dịch từ URL (utm_campaign / utm_term / utm_content / gclid)
 *   2) Cấu trúc dự phòng: `<page_type>|<slug>|<device>` (vd: `product|xe-dien-3-banh|mobile`)
 * - Tự động gắn `sub_id` (hoặc `sub_id1` nếu cấu hình) vào link affiliate mà không
 *   làm hỏng tham số gốc / chữ ký URL; không ghi đè `sub_id` cố định đã đặt sẵn trừ
 *   khi bật `overwriteSubId: true`.
 * - Gửi sự kiện GA4 `affiliate_click` (`transport_type: 'beacon'`) và gọi an toàn
 *   `gtag_report_conversion` (nếu có) mà không chặn mở tab mới.
 */

export const DEFAULT_PLACEHOLDER_SUB_ID = 'haobabanhshop';
export const MAX_SUB_ID_LENGTH = 100;

const STORAGE_ATTR_KEY = 'hbb_affiliate_attribution_v1';
const STORAGE_SUB_ID_KEY = 'hbb_affiliate_sub_id_v1';
const COOKIE_SUB_ID_KEY = 'hbb_aff_sub_id';
const COOKIE_ATTR_KEY = 'hbb_aff_attr';
const COOKIE_TTL_SECONDS = 60 * 60; // 60 phút trong phiên duyệt

const AFFILIATE_HOST_PATTERNS = [
  /(^|\.)shopee\.vn$/i,
  /(^|\.)shope\.ee$/i,
  /(^|\.)lazada\.vn$/i,
  /(^|\.)tiki\.vn$/i,
  /(^|\.)ti\.ki$/i,
  /(^|\.)sendo\.vn$/i,
  /(^|\.)accesstrade\.com\.vn$/i,
  /(^|\.)isclix\.com$/i,
  /(^|\.)rutgon\.me$/i,
];

export interface StoredAttribution {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
  gclid?: string;
  capturedAt: number;
}

export interface DecorateAffiliateUrlOptions {
  /** Truyền sub_id tùy chỉnh; nếu bỏ trống sẽ tự động sinh từ phiên/trang hiện tại */
  subId?: string;
  /** Tên tham số query cần gắn (mặc định 'sub_id', có thể đổi sang 'sub_id1') */
  paramName?: string;
  /** Có ghi đè lên tham số sub_id cố định đã tồn tại trong URL hay không (mặc định false) */
  overwriteSubId?: boolean;
  /** Slug sản phẩm hoặc bài viết dùng làm ngữ cảnh khi thiếu UTM */
  productSlug?: string;
  /** Loại trang tùy chỉnh (home | category | product | blog | page) */
  pageType?: string;
}

export interface TrackAffiliateClickContext {
  href: string;
  productSlug?: string;
  itemId?: string;
  sku?: string;
  pageType?: string;
  paramName?: string;
  overwriteSubId?: boolean;
  customSubId?: string;
}

export interface AffiliateClickPayload {
  event_category: 'affiliate';
  product_slug: string;
  item_id: string;
  link_url: string;
  sub_id: string;
  transport_type: 'beacon';
}

// Tránh gửi trùng 2 lần nếu cả React onClick lẫn delegated listener cùng nhận 1 sự kiện click
const trackedNativeEvents = new WeakSet<Event>();

/** Chuyển chuỗi tiếng Việt / ký tự đặc biệt thành token URL-safe [a-zA-Z0-9_-] */
function sanitizeSubIdToken(raw: string | null | undefined, maxLen = 40): string {
  if (!raw) return '';
  const cleaned = String(raw)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '');

  if (!cleaned) return '';
  return cleaned.length > maxLen ? cleaned.slice(0, maxLen).replace(/[-_]+$/g, '') : cleaned;
}

/** Chuẩn hóa toàn bộ chuỗi sub_id (cho phép dấu phân tách |), giới hạn <= 100 ký tự */
export function normalizeSubId(rawSubId: string): string {
  const parts = String(rawSubId || '')
    .split('|')
    .map((part) => sanitizeSubIdToken(part, MAX_SUB_ID_LENGTH))
    .filter(Boolean);

  if (parts.length === 0) return DEFAULT_PLACEHOLDER_SUB_ID;

  let combined = parts.join('|');
  if (combined.length > MAX_SUB_ID_LENGTH) {
    combined = combined.slice(0, MAX_SUB_ID_LENGTH).replace(/[|_-]+$/g, '');
  }
  return combined || DEFAULT_PLACEHOLDER_SUB_ID;
}

function readCookie(name: string): string {
  if (typeof document === 'undefined') return '';
  const prefix = `${name}=`;
  const parts = document.cookie.split(';');
  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (part.startsWith(prefix)) {
      try {
        return decodeURIComponent(part.slice(prefix.length));
      } catch {
        return part.slice(prefix.length);
      }
    }
  }
  return '';
}

function writeCookie(name: string, value: string, maxAgeSeconds = COOKIE_TTL_SECONDS): void {
  if (typeof document === 'undefined') return;
  try {
    const secureFlag =
      typeof window !== 'undefined' && window.location?.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAgeSeconds}; SameSite=Lax${secureFlag}`;
  } catch {
    // Bỏ qua nếu trình duyệt chặn cookie
  }
}

function readStoredAttribution(): StoredAttribution | null {
  if (typeof window === 'undefined') return null;

  try {
    const fromSession = window.sessionStorage.getItem(STORAGE_ATTR_KEY);
    if (fromSession) {
      const parsed = JSON.parse(fromSession) as StoredAttribution;
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // Fallback sang cookie
  }

  try {
    const fromCookie = readCookie(COOKIE_ATTR_KEY);
    if (fromCookie) {
      const parsed = JSON.parse(fromCookie) as StoredAttribution;
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // Không có dữ liệu hợp lệ
  }

  return null;
}

function persistAttribution(attr: StoredAttribution): void {
  if (typeof window === 'undefined') return;
  const serialized = JSON.stringify(attr);
  try {
    window.sessionStorage.setItem(STORAGE_ATTR_KEY, serialized);
  } catch {
    // Trình duyệt ẩn danh / chặn storage
  }
  writeCookie(COOKIE_ATTR_KEY, serialized, COOKIE_TTL_SECONDS);
}

function persistSubId(subId: string): void {
  if (typeof window === 'undefined' || !subId) return;
  try {
    window.sessionStorage.setItem(STORAGE_SUB_ID_KEY, subId);
  } catch {
    // Trình duyệt ẩn danh / chặn storage
  }
  writeCookie(COOKIE_SUB_ID_KEY, subId, COOKIE_TTL_SECONDS);
}

export function getSavedSessionSubId(): string {
  if (typeof window === 'undefined') return '';
  try {
    const fromSession = window.sessionStorage.getItem(STORAGE_SUB_ID_KEY);
    if (fromSession) return normalizeSubId(fromSession);
  } catch {
    // Fallback sang cookie
  }
  const fromCookie = readCookie(COOKIE_SUB_ID_KEY);
  return fromCookie ? normalizeSubId(fromCookie) : '';
}

/** Xác định loại thiết bị ngắn gọn cho sub_id */
export function detectDeviceType(): 'mobile' | 'tablet' | 'desktop' {
  if (typeof window === 'undefined') return 'desktop';
  const width = window.innerWidth || 0;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  if (width > 0 && width < 768) return 'mobile';
  if (/Mobi|Android|iPhone|iPod/i.test(ua) && !/iPad|Tablet/i.test(ua)) return 'mobile';
  if ((width >= 768 && width < 1024) || /iPad|Tablet/i.test(ua)) return 'tablet';
  return 'desktop';
}

/** Suy luận loại trang và slug hiện tại từ pathname */
export function inferPageContext(pathname?: string): { pageType: string; slug: string } {
  const path =
    pathname ??
    (typeof window !== 'undefined' && window.location ? window.location.pathname : '/');
  const cleanPath = String(path || '/').replace(/\/+$/, '') || '/';

  if (cleanPath === '/') {
    return { pageType: 'home', slug: 'trang-chu' };
  }
  if (cleanPath.startsWith('/san-pham/')) {
    return {
      pageType: 'product',
      slug: sanitizeSubIdToken(decodeSafe(cleanPath.slice('/san-pham/'.length)), 48) || 'san-pham',
    };
  }
  if (cleanPath.startsWith('/blog/')) {
    return {
      pageType: 'blog',
      slug: sanitizeSubIdToken(decodeSafe(cleanPath.slice('/blog/'.length)), 48) || 'bai-viet',
    };
  }
  if (cleanPath === '/blog') {
    return { pageType: 'blog', slug: 'danh-sach' };
  }
  if (cleanPath.startsWith('/danh-muc/')) {
    return {
      pageType: 'category',
      slug: sanitizeSubIdToken(decodeSafe(cleanPath.slice('/danh-muc/'.length)), 48) || 'danh-muc',
    };
  }
  return {
    pageType: 'page',
    slug: sanitizeSubIdToken(decodeSafe(cleanPath.replace(/^\//, '')), 40) || 'page',
  };
}

function decodeSafe(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Đọc tham số chiến dịch từ URL hiện tại (utm_campaign, utm_term, utm_content, gclid...)
 * và lưu vào sessionStorage + cookie để dùng xuyên suốt phiên truy cập.
 */
export function captureAffiliateAttribution(search?: string): StoredAttribution | null {
  if (typeof window === 'undefined') return null;

  const query = search ?? window.location.search ?? '';
  const params = new URLSearchParams(query);

  const utmSource = sanitizeSubIdToken(params.get('utm_source'), 24);
  const utmMedium = sanitizeSubIdToken(params.get('utm_medium'), 24);
  const utmCampaign = sanitizeSubIdToken(params.get('utm_campaign'), 36);
  const utmTerm = sanitizeSubIdToken(params.get('utm_term'), 28);
  const utmContent = sanitizeSubIdToken(params.get('utm_content'), 28);
  const gclid = sanitizeSubIdToken(params.get('gclid'), 40);

  const hasIncoming = Boolean(utmCampaign || utmTerm || utmContent || gclid || utmSource || utmMedium);
  const existing = readStoredAttribution();

  let activeAttr: StoredAttribution | null = existing;

  if (hasIncoming) {
    activeAttr = {
      utm_source: utmSource || existing?.utm_source,
      utm_medium: utmMedium || existing?.utm_medium,
      utm_campaign: utmCampaign || existing?.utm_campaign,
      utm_term: utmTerm || existing?.utm_term,
      utm_content: utmContent || existing?.utm_content,
      gclid: gclid || existing?.gclid,
      capturedAt: Date.now(),
    };
    persistAttribution(activeAttr);
  }

  // Luôn lưu sub_id phiên mới nhất ngay khi người dùng vào trang hoặc đổi route
  const currentSubId = buildAffiliateSubId();
  persistSubId(currentSubId);

  return activeAttr;
}

/**
 * Tạo giá trị `sub_id` chuẩn (<= 100 ký tự, URL-safe):
 * - Ưu tiên tham số chiến dịch (utm_campaign, utm_term, utm_content, gclid)
 * - Nếu không có chiến dịch, ghép gọn: `<page_type>|<slug>|<device>`
 */
export function buildAffiliateSubId(options?: {
  productSlug?: string;
  pageType?: string;
}): string {
  const ctx = inferPageContext();
  const device = detectDeviceType();
  const attr = readStoredAttribution();

  const pageType = sanitizeSubIdToken(options?.pageType || ctx.pageType, 20) || 'page';
  const slug = sanitizeSubIdToken(options?.productSlug || ctx.slug, 44) || 'site';

  if (attr && (attr.utm_campaign || attr.utm_term || attr.utm_content || attr.gclid)) {
    const campaignTokens: string[] = [];

    if (attr.utm_campaign) campaignTokens.push(attr.utm_campaign);
    if (attr.utm_term) campaignTokens.push(attr.utm_term);
    if (attr.utm_content) campaignTokens.push(attr.utm_content);

    if (campaignTokens.length > 0) {
      // Bổ sung slug sản phẩm (nếu còn chỗ) & thiết bị để báo cáo dễ đối chiếu theo từng sản phẩm
      if (campaignTokens.length === 1 && slug && slug !== 'trang-chu') {
        campaignTokens.push(slug.slice(0, 32));
      }
      if (attr.gclid) {
        campaignTokens.push(`g_${attr.gclid.slice(0, 14)}`);
      }
      campaignTokens.push(device);
      return normalizeSubId(campaignTokens.join('|'));
    }

    // Trường hợp chỉ có gclid (Google Ads auto-tagging không gắn UTM thủ công)
    if (attr.gclid) {
      return normalizeSubId(`ads_gclid|${slug.slice(0, 36)}|${device}|${attr.gclid.slice(0, 22)}`);
    }
  }

  return normalizeSubId(`${pageType}|${slug}|${device}`);
}

/** Kiểm tra URL có phải link affiliate / đối tác thương mại điện tử hay không */
export function isAffiliateUrl(rawUrl: string | null | undefined): boolean {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed, typeof window !== 'undefined' ? window.location.origin : 'https://www.haobabanh.com');
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    return AFFILIATE_HOST_PATTERNS.some((pattern) => pattern.test(parsed.hostname));
  } catch {
    return false;
  }
}

/**
 * Tự động gắn hoặc cập nhật query `sub_id` (hoặc `sub_id1` nếu truyền `paramName`)
 * vào URL affiliate mà KHÔNG làm hỏng chữ ký/tham số bắt buộc sẵn có.
 * - Nếu URL đã có `sub_id` cố định khác giá trị mặc định ('haobabanhshop') thì giữ nguyên,
 *   trừ khi truyền `overwriteSubId: true`.
 */
export function decorateAffiliateUrl(
  rawUrl: string,
  options: DecorateAffiliateUrlOptions = {},
): { url: string; subId: string } {
  const trimmed = String(rawUrl || '').trim();
  const paramName = options.paramName || 'sub_id';
  const generatedSubId = options.subId
    ? normalizeSubId(options.subId)
    : buildAffiliateSubId({
        productSlug: options.productSlug,
        pageType: options.pageType,
      });

  if (!trimmed) {
    return { url: '', subId: generatedSubId };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { url: trimmed, subId: generatedSubId };
    }

    const existingValue = parsed.searchParams.get(paramName)?.trim() || '';
    const isFixedCustomSubId =
      Boolean(existingValue) &&
      existingValue.toLowerCase() !== DEFAULT_PLACEHOLDER_SUB_ID.toLowerCase();

    if (isFixedCustomSubId && !options.overwriteSubId) {
      return { url: parsed.toString(), subId: existingValue };
    }

    parsed.searchParams.set(paramName, generatedSubId);
    return { url: parsed.toString(), subId: generatedSubId };
  } catch {
    return { url: trimmed, subId: generatedSubId };
  }
}

/** Hàm tiện ích trả về trực tiếp chuỗi URL đã gắn sub_id (phù hợp dùng trong href={...}) */
export function appendAffiliateSubId(
  rawUrl: string,
  options: DecorateAffiliateUrlOptions = {},
): string {
  return decorateAffiliateUrl(rawUrl, options).url;
}

/**
 * Gửi sự kiện GA4 `affiliate_click` (`transport_type: 'beacon'`) và gọi an toàn
 * `gtag_report_conversion()` nếu có trên window — KHÔNG chặn mở tab mới.
 */
export function trackAffiliateClick(context: TrackAffiliateClickContext): AffiliateClickPayload {
  const { url: finalUrl, subId } = decorateAffiliateUrl(context.href, {
    subId: context.customSubId,
    paramName: context.paramName,
    overwriteSubId: context.overwriteSubId,
    productSlug: context.productSlug,
    pageType: context.pageType,
  });

  persistSubId(subId);

  const pageCtx = inferPageContext();
  const resolvedSlug =
    sanitizeSubIdToken(context.productSlug || pageCtx.slug, 64) || 'unknown';
  const resolvedItemId =
    sanitizeSubIdToken(context.itemId || context.sku || resolvedSlug, 64) || resolvedSlug;

  const payload: AffiliateClickPayload = {
    event_category: 'affiliate',
    product_slug: resolvedSlug,
    item_id: resolvedItemId,
    link_url: finalUrl,
    sub_id: subId,
    transport_type: 'beacon',
  };

  if (typeof window !== 'undefined') {
    if (typeof window.gtag === 'function') {
      try {
        window.gtag('event', 'affiliate_click', payload);
      } catch {
        // Không để lỗi tracking ảnh hưởng trải nghiệm mở link
      }
    }

    // Giữ nguyên chuyển đổi Google Ads hiện có (không truyền url để không chặn target="_blank")
    if (typeof window.gtag_report_conversion === 'function') {
      try {
        window.gtag_report_conversion();
      } catch {
        // Bỏ qua lỗi từ tag bên thứ 3
      }
    }
  }

  return payload;
}

/**
 * Handler dùng trực tiếp cho `onClick` của các nút/link mua hàng trong React.
 * Tự cập nhật lại `anchor.href` ngay trước khi trình duyệt mở tab mới và bắn sự kiện GA4.
 */
export function handleAffiliateLinkClick(
  event: ReactMouseEvent<HTMLAnchorElement>,
  context: Omit<TrackAffiliateClickContext, 'href'> & { href?: string } = {},
): AffiliateClickPayload | null {
  const nativeEvent = event.nativeEvent;
  if (trackedNativeEvents.has(nativeEvent)) {
    return null;
  }
  trackedNativeEvents.add(nativeEvent);

  const anchor = event.currentTarget;
  const rawHref = context.href || anchor.getAttribute('href') || '';
  if (!rawHref) return null;

  const productSlug =
    context.productSlug ||
    anchor.getAttribute('data-product-id') ||
    anchor.getAttribute('data-slug') ||
    undefined;
  const sku = context.sku || anchor.getAttribute('data-sku') || undefined;
  const itemId = context.itemId || sku || productSlug;

  const payload = trackAffiliateClick({
    href: rawHref,
    productSlug,
    itemId,
    sku,
    pageType: context.pageType,
    paramName: context.paramName,
    overwriteSubId: context.overwriteSubId,
    customSubId: context.customSubId,
  });

  // Cập nhật href thật trên thẻ <a> ngay trước khi trình duyệt điều hướng sang tab mới
  if (payload.link_url && anchor.getAttribute('href') !== payload.link_url) {
    anchor.setAttribute('href', payload.link_url);
  }
  anchor.setAttribute('data-sub-id', payload.sub_id);

  return payload;
}

/**
 * Listener ủy quyền toàn cục ở layout chính để bắt cả các link mua hàng/affiliate
 * không gắn onClick riêng lẻ (nhận diện qua `data-affiliate="true"`, class CTA hoặc domain affiliate).
 */
export function installGlobalAffiliateTracker(): () => void {
  if (typeof document === 'undefined') return () => {};

  const onDocumentClick = (event: MouseEvent) => {
    if (trackedNativeEvents.has(event)) return;

    const target = event.target as HTMLElement | null;
    if (!target || typeof target.closest !== 'function') return;

    const anchor = target.closest('a[href]') as HTMLAnchorElement | null;
    if (!anchor) return;

    const rawHref = anchor.getAttribute('href') || '';
    const isMarkedAffiliate =
      anchor.getAttribute('data-affiliate') === 'true' ||
      anchor.classList.contains('affiliate-cta') ||
      anchor.classList.contains('cta-buy');

    if (!isMarkedAffiliate && !isAffiliateUrl(rawHref)) {
      return;
    }

    trackedNativeEvents.add(event);

    const productSlug =
      anchor.getAttribute('data-product-id') ||
      anchor.getAttribute('data-slug') ||
      undefined;
    const sku = anchor.getAttribute('data-sku') || undefined;
    const pageType = anchor.getAttribute('data-page-type') || undefined;
    const paramName = anchor.getAttribute('data-sub-id-param') || 'sub_id';
    const overwriteSubId = anchor.getAttribute('data-overwrite-sub-id') === 'true';

    const payload = trackAffiliateClick({
      href: rawHref,
      productSlug,
      itemId: sku || productSlug,
      sku,
      pageType,
      paramName,
      overwriteSubId,
    });

    if (payload.link_url && anchor.getAttribute('href') !== payload.link_url) {
      anchor.setAttribute('href', payload.link_url);
    }
    anchor.setAttribute('data-sub-id', payload.sub_id);
  };

  // Bubble phase: React onClick (trên #root) chạy trước và đánh dấu trackedNativeEvents để tránh gửi trùng
  document.addEventListener('click', onDocumentClick, false);
  return () => {
    document.removeEventListener('click', onDocumentClick, false);
  };
}

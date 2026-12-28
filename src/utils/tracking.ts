import type { MouseEvent as ReactMouseEvent } from 'react';
import { TRACKING_CONFIG, type TrackingConfig } from '../config/tracking';

/**
 * ============================================================================
 * HỆ THỐNG ĐO LƯỜNG CHUYỂN ĐỔI (GA4 / GOOGLE ADS) & TỰ ĐỘNG GẮN SUB_ID SHOPEE
 * ============================================================================
 * - SPA Google Tag initializer (không nạp trùng script gtag/gtm 2 lần).
 * - Lưu nguồn truy cập (gclid, gbraid, wbraid, fbclid, UTM, referrer) 7 ngày
 *   vào cả sessionStorage và localStorage.
 * - Hàm chuẩn hóa `getBuyLink(rawUrl, meta)` cho toàn bộ link mua Shopee.
 * - Hàm đo lường `trackShopeeClick` (beacon, không chặn điều hướng) và
 *   `trackContactClick` cho nút Zalo / Gọi điện.
 */

export type ClickLocation =
  | 'product_detail'
  | 'product_card'
  | 'blog_cta'
  | 'sticky_mobile'
  | 'compare_table';

export type ContactChannel = 'zalo' | 'phone';

export interface TrafficAttribution {
  source: string;
  medium: string;
  campaign: string;
  term: string;
  content: string;
  gclid: string;
  gbraid: string;
  wbraid: string;
  fbclid: string;
  referrer: string;
  landingPath: string;
  capturedAt: number;
  expiresAt: number;
}

export interface BuyLinkMeta {
  productId?: string;
  productName: string;
  category?: string;
  price?: number;
  clickLocation: ClickLocation;
}

export interface BuyLinkResult {
  finalUrl: string;
  subId: string;
  subIdParts: {
    sub_id1: string;
    sub_id2: string;
    sub_id3: string;
    sub_id4: string;
    sub_id5: string;
  };
  attribution: TrafficAttribution;
}

export interface ShopeeGa4Payload {
  event_category: 'affiliate';
  event_label: string;
  item_name: string;
  item_category: string;
  value?: number;
  currency: 'VND';
  click_location: ClickLocation;
  page_path: string;
  traffic_source: string;
  campaign: string;
  sub_id: string;
  link_domain: string;
  transport_type: 'beacon';
}

export interface GoogleAdsConversionPayload {
  send_to: string;
  value?: number;
  currency: 'VND';
  transaction_id: string;
  transport_type: 'beacon';
}

export interface TrackShopeeClickResult {
  finalUrl: string;
  subId: string;
  attribution: TrafficAttribution;
  ga4Payload: ShopeeGa4Payload;
  adsPayload: GoogleAdsConversionPayload | null;
}

export interface ContactClickMeta {
  clickLocation?: string;
  label?: string;
}

export interface ContactGa4Payload {
  event_category: 'contact';
  event_label: string;
  contact_channel: ContactChannel;
  click_location: string;
  page_path: string;
  traffic_source: string;
  campaign: string;
  transport_type: 'beacon';
}

export interface TrackContactClickResult {
  channel: ContactChannel;
  attribution: TrafficAttribution;
  ga4Payload: ContactGa4Payload;
  adsPayload: GoogleAdsConversionPayload | null;
}

const ATTRIBUTION_STORAGE_KEY = 'hbb_traffic_attribution_v1';
const ATTRIBUTION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 ngày
const MAX_SUB_ID_LENGTH = 50;

const LOCATION_SHORT_MAP: Record<ClickLocation, string> = {
  product_detail: 'detail',
  product_card: 'card',
  blog_cta: 'blog_cta',
  sticky_mobile: 'sticky',
  compare_table: 'compare',
};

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

let googleTagInitialized = false;
let lastTrackedPageKey = '';
const trackedNativeEvents = new WeakSet<Event>();

/** Chuẩn hóa chuỗi tiếng Việt / ký tự đặc biệt thành ASCII [a-z0-9_-] an toàn cho sub_id */
export function sanitizeAsciiToken(
  raw: string | null | undefined,
  maxLen = 32,
  separator: '_' | '-' = '_',
): string {
  if (!raw) return '';
  const cleaned = String(raw)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]+/g, separator)
    .replace(/[_-]{2,}/g, separator)
    .replace(/^[_-]+|[_-]+$/g, '');

  if (!cleaned) return '';
  if (cleaned.length <= maxLen) return cleaned;
  return cleaned.slice(0, maxLen).replace(/[_-]+$/g, '');
}

/** Kiểm tra xem URL có thuộc hệ thống affiliate / Shopee hay không */
export function isAffiliateUrl(rawUrl: string | null | undefined): boolean {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return false;
  try {
    const base =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://www.haobabanh.com';
    const parsed = new URL(trimmed, base);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    return AFFILIATE_HOST_PATTERNS.some((pattern) => pattern.test(parsed.hostname));
  } catch {
    return false;
  }
}

/** Kiểm tra URL đã là link tiếp thị hợp lệ của Shopee (s.shopee.vn / shope.ee) chưa */
export function isShopeeAffiliateShortOrRedirUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    return host === 's.shopee.vn' || host === 'shope.ee';
  } catch {
    return false;
  }
}

function getSafeDomain(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return '';
  }
}

function detectDeviceType(): 'mobile' | 'tablet' | 'desktop' {
  if (typeof window === 'undefined') return 'desktop';
  const width = window.innerWidth || 0;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  if (width > 0 && width < 768) return 'mobile';
  if (/Mobi|Android|iPhone|iPod/i.test(ua) && !/iPad|Tablet/i.test(ua)) return 'mobile';
  if ((width >= 768 && width < 1024) || /iPad|Tablet/i.test(ua)) return 'tablet';
  return 'desktop';
}

export function isDebugTrackingEnabled(config: TrackingConfig = TRACKING_CONFIG): boolean {
  if (config.DEBUG_TRACKING) return true;
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search || '');
    return params.get('debug_tracking') === '1';
  } catch {
    return false;
  }
}

function ensureGtagStub(): void {
  if (typeof window === 'undefined') return;
  if (!Array.isArray(window.dataLayer)) {
    window.dataLayer = [];
  }
  if (typeof window.gtag !== 'function') {
    window.gtag = function gtag(...args: unknown[]) {
      window.dataLayer?.push(args);
    };
  }
}

/**
 * Khởi tạo Google Tag (GA4 + Google Ads) chuẩn cho React SPA.
 * - Kiểm tra `index.html` / DOM để tuyệt đối KHÔNG nạp trùng script gtag/gtm 2 lần.
 * - Chỉ tự động chèn `<script src=".../gtag/js">` khi chưa có script Google Tag nào trong DOM
 *   và đã điền ít nhất một mã (`GA4_MEASUREMENT_ID` hoặc `GOOGLE_ADS_ID`).
 */
export function initGoogleTag(config: TrackingConfig = TRACKING_CONFIG): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  ensureGtagStub();

  const ga4Id = config.GA4_MEASUREMENT_ID.trim();
  const adsId = config.GOOGLE_ADS_ID.trim();
  if (!ga4Id && !adsId) return;

  if (googleTagInitialized) return;
  googleTagInitialized = true;

  // Kiểm tra DOM xem đã có thẻ Google Tag (gtm.js, gtag/js) hoặc bộ nạp trì hoãn từ index.html chưa
  const existingGoogleTagScript = document.querySelector(
    'script[src*="googletagmanager.com/gtag/js"], script[src*="googletagmanager.com/gtm.js"]',
  );
  const isDeferredByHtml = Boolean(
    (window as Window & { __hbbGtagDeferred?: boolean }).__hbbGtagDeferred,
  );

  if (!existingGoogleTagScript && !isDeferredByHtml) {
    const primaryId = ga4Id || adsId;
    const script = document.createElement('script');
    script.async = true;
    script.defer = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(primaryId)}`;
    script.setAttribute('data-hbb-gtag', primaryId);
    document.head.appendChild(script);
    window.gtag?.('js', new Date());
  }

  if (ga4Id) {
    // Tắt auto page_view ban đầu vì SPA tự bắn trackPageView theo từng route
    window.gtag?.('config', ga4Id, { send_page_view: false });
  }

  if (adsId) {
    window.gtag?.('config', adsId);
  }

  if (isDebugTrackingEnabled(config)) {
    console.groupCollapsed('[Tracking] initGoogleTag');
    console.log({
      ga4Id: ga4Id || '(not set)',
      adsId: adsId || '(not set)',
      reusedExistingTagInDom: Boolean(existingGoogleTagScript),
    });
    console.groupEnd();
  }
}

/**
 * Gửi sự kiện SPA `page_view` mỗi khi người dùng chuyển route.
 * Chống bắn trùng liên tiếp trên cùng `pagePath` (ví dụ React StrictMode hoặc re-render).
 */
export function trackPageView(
  pagePath: string,
  pageTitle?: string,
  config: TrackingConfig = TRACKING_CONFIG,
): void {
  if (typeof window === 'undefined') return;
  ensureGtagStub();

  const resolvedPath = pagePath || `${window.location.pathname}${window.location.search}`;
  const resolvedTitle = pageTitle || (typeof document !== 'undefined' ? document.title : '');
  const dedupeKey = `${resolvedPath}::${resolvedTitle}`;
  if (dedupeKey === lastTrackedPageKey) return;
  lastTrackedPageKey = dedupeKey;

  const payload: Record<string, unknown> = {
    page_path: resolvedPath,
    page_title: resolvedTitle,
    page_location: window.location.href,
  };

  if (typeof window.gtag === 'function') {
    try {
      window.gtag('event', 'page_view', payload);
    } catch {
      // Không làm gián đoạn trải nghiệm duyệt trang
    }
  }

  if (isDebugTrackingEnabled(config)) {
    console.groupCollapsed('[Tracking] page_view');
    console.log(payload);
    console.groupEnd();
  }
}

function classifyReferrer(rawReferrer: string, currentHost?: string): { source: string; medium: string } {
  const trimmed = String(rawReferrer || '').trim();
  if (!trimmed) {
    return { source: 'direct', medium: 'none' };
  }

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();

    if (
      currentHost &&
      (host === currentHost.toLowerCase() ||
        host.replace(/^www\./, '') === currentHost.toLowerCase().replace(/^www\./, ''))
    ) {
      return { source: 'direct', medium: 'none' };
    }

    if (host.includes('google.')) {
      return { source: 'organic_google', medium: 'organic' };
    }
    if (host.includes('facebook.') || host === 'fb.com' || host.endsWith('.fb.com') || host.includes('instagram.')) {
      return { source: 'social_fb', medium: 'social' };
    }
    if (host.includes('tiktok.')) {
      return { source: 'social_tiktok', medium: 'social' };
    }
    if (host.includes('zalo.')) {
      return { source: 'social_zalo', medium: 'social' };
    }

    const cleanHost = sanitizeAsciiToken(host.replace(/^www\./, '').split('.')[0], 14) || 'referral';
    return { source: `ref_${cleanHost}`, medium: 'referral' };
  } catch {
    return { source: 'direct', medium: 'none' };
  }
}

function readStoredAttribution(now = Date.now()): TrafficAttribution | null {
  if (typeof window === 'undefined') return null;

  const tryRead = (storage: Storage | undefined): TrafficAttribution | null => {
    if (!storage) return null;
    try {
      const raw = storage.getItem(ATTRIBUTION_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as TrafficAttribution;
      if (!parsed || typeof parsed !== 'object') return null;
      if (typeof parsed.expiresAt === 'number' && parsed.expiresAt > now) {
        return parsed;
      }
      storage.removeItem(ATTRIBUTION_STORAGE_KEY);
      return null;
    } catch {
      return null;
    }
  };

  const fromSession = tryRead(window.sessionStorage);
  if (fromSession) return fromSession;

  const fromLocal = tryRead(window.localStorage);
  if (fromLocal) {
    // Đồng bộ lại vào sessionStorage cho phiên hiện tại
    try {
      window.sessionStorage.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify(fromLocal));
    } catch {
      // Bỏ qua nếu bị chặn
    }
    return fromLocal;
  }

  return null;
}

function persistAttribution(attr: TrafficAttribution): void {
  if (typeof window === 'undefined') return;
  const serialized = JSON.stringify(attr);
  try {
    window.sessionStorage.setItem(ATTRIBUTION_STORAGE_KEY, serialized);
  } catch {
    // Trình duyệt ẩn danh / chặn sessionStorage
  }
  try {
    window.localStorage.setItem(ATTRIBUTION_STORAGE_KEY, serialized);
  } catch {
    // Trình duyệt ẩn danh / chặn localStorage
  }
}

export interface CaptureAttributionInput {
  search?: string;
  pathname?: string;
  referrer?: string;
  hostname?: string;
  now?: number;
}

/**
 * Đọc tham số gclid, gbraid, wbraid, fbclid, utm_* từ URL và lưu vào cả
 * `sessionStorage` + `localStorage` với thời hạn 7 ngày.
 * - Nếu lượt truy cập mới có gclid/UTM: tự động ghi đè nguồn cũ.
 * - Nếu không có gclid/UTM và chưa có nguồn hợp lệ: phân loại theo `document.referrer`
 *   (google -> organic_google, facebook -> social_fb, tiktok -> social_tiktok, trống -> direct).
 */
export function captureTrafficAttribution(input: CaptureAttributionInput = {}): TrafficAttribution {
  const now = input.now ?? Date.now();
  const search =
    input.search ?? (typeof window !== 'undefined' ? window.location.search : '');
  const pathname =
    input.pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/');
  const referrer =
    input.referrer ?? (typeof document !== 'undefined' ? document.referrer : '');
  const hostname =
    input.hostname ?? (typeof window !== 'undefined' ? window.location.hostname : 'www.haobabanh.com');

  const params = new URLSearchParams(search);
  const gclid = sanitizeAsciiToken(params.get('gclid'), 48);
  const gbraid = sanitizeAsciiToken(params.get('gbraid'), 48);
  const wbraid = sanitizeAsciiToken(params.get('wbraid'), 48);
  const fbclid = sanitizeAsciiToken(params.get('fbclid'), 48);
  const utmSource = sanitizeAsciiToken(params.get('utm_source'), 24);
  const utmMedium = sanitizeAsciiToken(params.get('utm_medium'), 24);
  const utmCampaign = sanitizeAsciiToken(params.get('utm_campaign'), 32);
  const utmTerm = sanitizeAsciiToken(params.get('utm_term'), 28);
  const utmContent = sanitizeAsciiToken(params.get('utm_content'), 28);

  const hasPaidOrUtm = Boolean(
    gclid || gbraid || wbraid || fbclid || utmSource || utmMedium || utmCampaign || utmTerm || utmContent,
  );

  if (hasPaidOrUtm) {
    let source = utmSource;
    if (!source) {
      if (gclid || gbraid || wbraid) source = 'google';
      else if (fbclid) source = 'facebook';
      else source = classifyReferrer(referrer, hostname).source;
    }

    let medium = utmMedium;
    if (!medium) {
      if (gclid || gbraid || wbraid) medium = 'cpc';
      else if (fbclid) medium = 'paid_social';
      else medium = 'utm';
    }

    const fresh: TrafficAttribution = {
      source,
      medium,
      campaign: utmCampaign,
      term: utmTerm,
      content: utmContent,
      gclid,
      gbraid,
      wbraid,
      fbclid,
      referrer,
      landingPath: pathname || '/',
      capturedAt: now,
      expiresAt: now + ATTRIBUTION_TTL_MS,
    };
    persistAttribution(fresh);
    return fresh;
  }

  const existing = readStoredAttribution(now);
  if (existing) {
    return existing;
  }

  const fallback = classifyReferrer(referrer, hostname);
  const inferred: TrafficAttribution = {
    source: fallback.source,
    medium: fallback.medium,
    campaign: '',
    term: '',
    content: '',
    gclid: '',
    gbraid: '',
    wbraid: '',
    fbclid: '',
    referrer,
    landingPath: pathname || '/',
    capturedAt: now,
    expiresAt: now + ATTRIBUTION_TTL_MS,
  };
  persistAttribution(inferred);
  return inferred;
}

/** Lấy nguồn truy cập đang có hiệu lực (tự capture nếu chưa lưu) */
export function getTrafficAttribution(): TrafficAttribution {
  const existing = readStoredAttribution();
  if (existing) return existing;
  return captureTrafficAttribution();
}

/** Xóa attribution đang lưu (chủ yếu dùng cho mục đích test) */
export function clearTrafficAttribution(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(ATTRIBUTION_STORAGE_KEY);
  } catch {
    // ignore
  }
  try {
    window.localStorage.removeItem(ATTRIBUTION_STORAGE_KEY);
  } catch {
    // ignore
  }
}

function resolveShortSourceToken(attr: TrafficAttribution): string {
  const src = attr.source.toLowerCase();
  if (attr.gclid || attr.gbraid || attr.wbraid || src === 'google' || src === 'gg' || src === 'google_ads') {
    return 'gg';
  }
  if (src === 'organic_google') return 'organic';
  if (src === 'social_fb' || src === 'facebook' || src === 'fb' || attr.fbclid) return 'fb';
  if (src === 'social_tiktok' || src === 'tiktok' || src === 'tt') return 'tt';
  if (src === 'social_zalo' || src === 'zalo') return 'zalo';
  if (src === 'direct' || !src) return 'direct';
  return sanitizeAsciiToken(src, 10) || 'direct';
}

function buildCompactProductSlug(meta: BuyLinkMeta, maxLen: number): string {
  const nameClean = sanitizeAsciiToken(meta.productName, 64, '_');
  const idClean = sanitizeAsciiToken(meta.productId, 32, '_');
  const candidate = nameClean || idClean || 'sp';
  if (candidate.length <= maxLen) return candidate;

  // Cắt gọn theo ranh giới từ (_) để sub_id dễ đọc hơn
  const sliced = candidate.slice(0, maxLen);
  const lastUnderscore = sliced.lastIndexOf('_');
  if (lastUnderscore >= Math.floor(maxLen * 0.55)) {
    return sliced.slice(0, lastUnderscore).replace(/[_-]+$/g, '');
  }
  return sliced.replace(/[_-]+$/g, '');
}

/**
 * Sinh chuỗi `sub_id` ngắn gọn, chỉ gồm ASCII `[a-zA-Z0-9_-]`, không dấu, độ dài <= 50 ký tự.
 * Cấu trúc: `<nguon>_<chien_dich>_<vi_tri>_<ma_hoac_slug_sp>`
 * (Nếu chiến dịch đã chứa tiền tố nguồn như `gg_ghe`, không lặp thành `gg_gg_ghe`).
 */
export function buildTrackingSubId(
  meta: BuyLinkMeta,
  attr: TrafficAttribution,
): { subId: string; parts: BuyLinkResult['subIdParts'] } {
  const sourceToken = resolveShortSourceToken(attr);
  const campaignToken = sanitizeAsciiToken(attr.campaign, 18, '_');
  const locationToken = LOCATION_SHORT_MAP[meta.clickLocation] || 'cta';
  const deviceToken = detectDeviceType();

  // Ghép nguồn + chiến dịch (tránh lặp tiền tố gg_gg_ghe)
  let sourceCampaignToken = sourceToken;
  if (campaignToken) {
    if (
      campaignToken === sourceToken ||
      campaignToken.startsWith(`${sourceToken}_`) ||
      campaignToken.startsWith(`${sourceToken}-`)
    ) {
      sourceCampaignToken = campaignToken;
    } else {
      sourceCampaignToken = `${sourceToken}_${campaignToken}`;
    }
  }

  // Giới hạn phần tiền tố để luôn chừa chỗ cho tên/mã sản phẩm
  const prefix = `${sourceCampaignToken}_${locationToken}`;
  const remainingForProduct = Math.max(8, MAX_SUB_ID_LENGTH - prefix.length - 1);
  const productToken = buildCompactProductSlug(meta, remainingForProduct);

  let combined = `${prefix}_${productToken}`
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^[_-]+|[_-]+$/g, '');

  if (combined.length > MAX_SUB_ID_LENGTH) {
    combined = combined.slice(0, MAX_SUB_ID_LENGTH).replace(/[_-]+$/g, '');
  }

  return {
    subId: combined || 'direct_cta_sp',
    parts: {
      sub_id1: sourceToken,
      sub_id2: campaignToken || 'none',
      sub_id3: locationToken,
      sub_id4: buildCompactProductSlug(meta, 32),
      sub_id5: deviceToken,
    },
  };
}

function extractCleanOriginUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    if (host === 's.shopee.vn' && parsed.pathname.startsWith('/an_redir')) {
      const originLink = parsed.searchParams.get('origin_link');
      if (originLink && /^https?:\/\//i.test(originLink)) {
        return originLink;
      }
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

/**
 * Hàm chuẩn hóa link mua hàng duy nhất trên toàn website haobabanh.com.
 * - Nếu `AFFILIATE_LINK_TEMPLATE` đã điền: thay thế an toàn `{ORIGIN_URL}`, `{AFFILIATE_ID}`, `{SUB_ID}`, `{SUB_ID1}`..`{SUB_ID5}`.
 * - Nếu `AFFILIATE_LINK_TEMPLATE` để trống:
 *     + Nếu link đã là link affiliate hợp lệ dạng `s.shopee.vn` / `shope.ee` và có `SUB_ID_PARAM_NAME`:
 *       gắn/cập nhật `sub_id` bằng `URLSearchParams` (không làm hỏng `origin_link` / `affiliate_id`).
 *     + Nếu là link Shopee gốc thông thường: GIỮ NGUYÊN link gốc (tuyệt đối không tự bịa `?aff_id=...`).
 */
export function getBuyLink(
  rawUrl: string,
  meta: BuyLinkMeta,
  options?: {
    attribution?: TrafficAttribution;
    config?: TrackingConfig;
  },
): BuyLinkResult {
  const config = options?.config ?? TRACKING_CONFIG;
  const attribution = options?.attribution ?? getTrafficAttribution();
  const { subId, parts: subIdParts } = buildTrackingSubId(meta, attribution);
  const trimmed = String(rawUrl || '').trim();

  if (!trimmed) {
    return { finalUrl: '', subId, subIdParts, attribution };
  }

  try {
    const template = config.AFFILIATE_LINK_TEMPLATE.trim();

    if (template) {
      const originUrl = extractCleanOriginUrl(trimmed);
      const rendered = template
        .replace(/\{ORIGIN_URL\}/g, encodeURIComponent(originUrl))
        .replace(/\{RAW_ORIGIN_URL\}/g, originUrl)
        .replace(/\{AFFILIATE_ID\}/g, encodeURIComponent(config.AFFILIATE_ID.trim()))
        .replace(/\{SUB_ID\}/g, encodeURIComponent(subId))
        .replace(/\{SUB_ID1\}/g, encodeURIComponent(subIdParts.sub_id1))
        .replace(/\{SUB_ID2\}/g, encodeURIComponent(subIdParts.sub_id2))
        .replace(/\{SUB_ID3\}/g, encodeURIComponent(subIdParts.sub_id3))
        .replace(/\{SUB_ID4\}/g, encodeURIComponent(subIdParts.sub_id4))
        .replace(/\{SUB_ID5\}/g, encodeURIComponent(subIdParts.sub_id5));

      const validated = new URL(rendered);
      if (validated.protocol === 'http:' || validated.protocol === 'https:') {
        return { finalUrl: validated.toString(), subId, subIdParts, attribution };
      }
      return { finalUrl: trimmed, subId, subIdParts, attribution };
    }

    // Template trống: chỉ gắn sub_id nếu URL đã là link affiliate hợp lệ (s.shopee.vn / shope.ee)
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { finalUrl: trimmed, subId, subIdParts, attribution };
    }

    const subIdParam = config.SUB_ID_PARAM_NAME.trim();
    if (isShopeeAffiliateShortOrRedirUrl(parsed.toString())) {
      const configuredAffId = config.AFFILIATE_ID.trim();
      if (
        configuredAffId &&
        parsed.hostname.toLowerCase() === 's.shopee.vn' &&
        parsed.pathname.startsWith('/an_redir')
      ) {
        parsed.searchParams.set('affiliate_id', configuredAffId);
      }
      if (subIdParam) {
        parsed.searchParams.set(subIdParam, subId);
      }
      return { finalUrl: parsed.toString(), subId, subIdParts, attribution };
    }

    // Giữ nguyên link gốc — không tự bịa tham số affiliate
    return { finalUrl: parsed.toString(), subId, subIdParts, attribution };
  } catch {
    return { finalUrl: trimmed, subId, subIdParts, attribution };
  }
}

/**
 * Gửi sự kiện đo lường khi người dùng bấm nút mua hàng Shopee.
 * - KHÔNG chặn click mặc định (`e.preventDefault()`).
 * - Gửi GA4 `shopee_outbound_click` với `transport_type: 'beacon'`.
 * - Gửi Google Ads `conversion` (nếu đã cấu hình `GOOGLE_ADS_ID` & `GOOGLE_ADS_SHOPEE_CONV_LABEL`)
 *   với `value` là hoa hồng ước tính (KHÔNG gửi toàn bộ giá bán lẻ gốc).
 */
export function trackShopeeClick(
  meta: BuyLinkMeta,
  finalUrl: string,
  subId: string,
  options?: {
    attribution?: TrafficAttribution;
    pagePath?: string;
    config?: TrackingConfig;
  },
): TrackShopeeClickResult {
  const config = options?.config ?? TRACKING_CONFIG;
  const attribution = options?.attribution ?? getTrafficAttribution();
  const pagePath =
    options?.pagePath ??
    (typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}` : '/');

  const rate = Number(config.USE_ESTIMATED_COMMISSION_RATE) || 0;
  const estimatedValue =
    typeof meta.price === 'number' && meta.price > 0 && rate > 0
      ? Math.round(meta.price * rate)
      : undefined;

  const ga4Payload: ShopeeGa4Payload = {
    event_category: 'affiliate',
    event_label: meta.productName,
    item_name: meta.productName,
    item_category: meta.category || '',
    ...(estimatedValue !== undefined ? { value: estimatedValue } : {}),
    currency: 'VND',
    click_location: meta.clickLocation,
    page_path: pagePath,
    traffic_source: attribution.source,
    campaign: attribution.campaign || '(none)',
    sub_id: subId,
    link_domain: getSafeDomain(finalUrl),
    transport_type: 'beacon',
  };

  const adsId = config.GOOGLE_ADS_ID.trim();
  const adsConvLabel = config.GOOGLE_ADS_SHOPEE_CONV_LABEL.trim();
  const adsPayload: GoogleAdsConversionPayload | null =
    adsId && adsConvLabel
      ? {
          send_to: `${adsId}/${adsConvLabel}`,
          ...(estimatedValue !== undefined ? { value: estimatedValue } : {}),
          currency: 'VND',
          transaction_id: `${Date.now()}_${subId}`,
          transport_type: 'beacon',
        }
      : null;

  if (typeof window !== 'undefined') {
    ensureGtagStub();
    if (typeof window.gtag === 'function') {
      try {
        window.gtag('event', 'shopee_outbound_click', ga4Payload);
      } catch {
        // Không làm ảnh hưởng thao tác mở link
      }

      if (adsPayload) {
        try {
          window.gtag('event', 'conversion', adsPayload);
        } catch {
          // Không làm ảnh hưởng thao tác mở link
        }
      }
    }
  }

  if (isDebugTrackingEnabled(config)) {
    console.groupCollapsed('[Tracking] shopee_outbound_click');
    console.log({
      finalUrl,
      subId,
      attribution,
      ga4Payload,
      adsPayload,
    });
    console.groupEnd();
  }

  return {
    finalUrl,
    subId,
    attribution,
    ga4Payload,
    adsPayload,
  };
}

/**
 * Handler `onClick` tiện dụng cho thẻ `<a target="_blank" rel="nofollow sponsored noopener noreferrer">`.
 * KHÔNG gọi `e.preventDefault()`, cập nhật lại `href` tươi nhất ngay trước khi trình duyệt mở tab mới.
 */
export function handleBuyLinkClick(
  event: ReactMouseEvent<HTMLAnchorElement>,
  rawUrl: string,
  meta: BuyLinkMeta,
): TrackShopeeClickResult | null {
  const nativeEvent = event.nativeEvent;
  if (trackedNativeEvents.has(nativeEvent)) return null;
  trackedNativeEvents.add(nativeEvent);

  const anchor = event.currentTarget;
  const resolved = getBuyLink(rawUrl || anchor.getAttribute('href') || '', meta);
  if (!resolved.finalUrl) return null;

  if (anchor.getAttribute('href') !== resolved.finalUrl) {
    anchor.setAttribute('href', resolved.finalUrl);
  }
  anchor.setAttribute('data-sub-id', resolved.subId);

  return trackShopeeClick(meta, resolved.finalUrl, resolved.subId, {
    attribution: resolved.attribution,
  });
}

/**
 * Đo lường lượt bấm liên hệ qua Zalo hoặc Gọi điện.
 * - Gửi GA4 `contact_click` (`transport_type: 'beacon'`).
 * - Gửi Google Ads `conversion` nếu có cấu hình `GOOGLE_ADS_CONTACT_CONV_LABEL`.
 */
export function trackContactClick(
  channel: ContactChannel,
  meta: ContactClickMeta = {},
  options?: {
    attribution?: TrafficAttribution;
    pagePath?: string;
    config?: TrackingConfig;
  },
): TrackContactClickResult {
  const config = options?.config ?? TRACKING_CONFIG;
  const attribution = options?.attribution ?? getTrafficAttribution();
  const pagePath =
    options?.pagePath ??
    (typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}` : '/');

  const ga4Payload: ContactGa4Payload = {
    event_category: 'contact',
    event_label: meta.label || (channel === 'zalo' ? 'Zalo tư vấn' : 'Gọi điện hotline'),
    contact_channel: channel,
    click_location: meta.clickLocation || 'unknown',
    page_path: pagePath,
    traffic_source: attribution.source,
    campaign: attribution.campaign || '(none)',
    transport_type: 'beacon',
  };

  const adsId = config.GOOGLE_ADS_ID.trim();
  const adsContactLabel = config.GOOGLE_ADS_CONTACT_CONV_LABEL.trim();
  const adsPayload: GoogleAdsConversionPayload | null =
    adsId && adsContactLabel
      ? {
          send_to: `${adsId}/${adsContactLabel}`,
          currency: 'VND',
          transaction_id: `${Date.now()}_${channel}`,
          transport_type: 'beacon',
        }
      : null;

  if (typeof window !== 'undefined') {
    ensureGtagStub();
    if (typeof window.gtag === 'function') {
      try {
        window.gtag('event', 'contact_click', ga4Payload);
      } catch {
        // ignore
      }

      if (adsPayload) {
        try {
          window.gtag('event', 'conversion', adsPayload);
        } catch {
          // ignore
        }
      }
    }
  }

  if (isDebugTrackingEnabled(config)) {
    console.groupCollapsed('[Tracking] contact_click');
    console.log({
      channel,
      attribution,
      ga4Payload,
      adsPayload,
    });
    console.groupEnd();
  }

  return {
    channel,
    attribution,
    ga4Payload,
    adsPayload,
  };
}

/**
 * Safety-net listener ở mức document: chỉ chạy cho các thẻ `<a>` affiliate nào chưa được
 * xử lý bởi `handleBuyLinkClick` (nhờ `WeakSet<Event>` chống bắn trùng 100%).
 */
export function installGlobalOutboundFallbackTracker(): () => void {
  if (typeof document === 'undefined') return () => {};

  const onDocumentClick = (event: MouseEvent) => {
    if (trackedNativeEvents.has(event)) return;
    const target = event.target as HTMLElement | null;
    if (!target || typeof target.closest !== 'function') return;

    const anchor = target.closest('a[href]') as HTMLAnchorElement | null;
    if (!anchor) return;

    const rawHref = anchor.getAttribute('href') || '';
    const isMarkedAffiliate = anchor.getAttribute('data-affiliate') === 'true';
    if (!isMarkedAffiliate && !isAffiliateUrl(rawHref)) return;

    trackedNativeEvents.add(event);

    const clickLocationAttr = anchor.getAttribute('data-click-location') as ClickLocation | null;
    const clickLocation: ClickLocation =
      clickLocationAttr && clickLocationAttr in LOCATION_SHORT_MAP
        ? clickLocationAttr
        : window.location.pathname.startsWith('/blog')
          ? 'blog_cta'
          : window.location.pathname.startsWith('/san-pham')
            ? 'product_detail'
            : 'product_card';

    const productName =
      anchor.getAttribute('data-product-name') ||
      anchor.textContent?.trim() ||
      anchor.getAttribute('data-product-id') ||
      'Sản phẩm';
    const productId = anchor.getAttribute('data-product-id') || anchor.getAttribute('data-sku') || undefined;
    const category = anchor.getAttribute('data-category') || undefined;
    const rawPrice = Number(anchor.getAttribute('data-price') || '0');

    const meta: BuyLinkMeta = {
      productId,
      productName,
      category,
      price: Number.isFinite(rawPrice) && rawPrice > 0 ? rawPrice : undefined,
      clickLocation,
    };

    const resolved = getBuyLink(rawHref, meta);
    if (resolved.finalUrl && anchor.getAttribute('href') !== resolved.finalUrl) {
      anchor.setAttribute('href', resolved.finalUrl);
    }
    anchor.setAttribute('data-sub-id', resolved.subId);

    trackShopeeClick(meta, resolved.finalUrl || rawHref, resolved.subId, {
      attribution: resolved.attribution,
    });
  };

  document.addEventListener('click', onDocumentClick, false);
  return () => {
    document.removeEventListener('click', onDocumentClick, false);
  };
}

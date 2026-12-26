/**
 * Re-export thống nhất từ hệ thống đo lường & gắn sub_id tập trung (`./tracking`).
 * Giữ file này để đảm bảo tương thích ngược cho mọi import cũ.
 */
export {
  buildTrackingSubId,
  captureTrafficAttribution,
  clearTrafficAttribution,
  getBuyLink,
  getTrafficAttribution,
  handleBuyLinkClick,
  initGoogleTag,
  installGlobalOutboundFallbackTracker,
  isAffiliateUrl,
  isDebugTrackingEnabled,
  isShopeeAffiliateShortOrRedirUrl,
  sanitizeAsciiToken,
  trackContactClick,
  trackPageView,
  trackShopeeClick,
  type BuyLinkMeta,
  type BuyLinkResult,
  type CaptureAttributionInput,
  type ClickLocation,
  type ContactChannel,
  type ContactClickMeta,
  type ContactGa4Payload,
  type GoogleAdsConversionPayload,
  type ShopeeGa4Payload,
  type TrackContactClickResult,
  type TrackShopeeClickResult,
  type TrafficAttribution,
} from './tracking';

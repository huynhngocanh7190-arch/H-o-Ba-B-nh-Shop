/**
 * ============================================================================
 * FILE CẤU HÌNH AFFILIATE SHOPEE — HÀO BA BÁNH
 * ============================================================================
 * Hướng dẫn tự động cập nhật từ Google Sheets:
 * 1. Mở Google Sheets chứa danh sách sản phẩm của bạn.
 * 2. Chọn: Tệp (File) -> Chia sẻ (Share) -> Xuất bản lên web (Publish to the web).
 * 3. Chọn trang tính cần xuất bản (hoặc Toàn bộ tài liệu) và định dạng "Giá trị được phân tách bằng dấu phẩy (.csv)" (hoặc Trang web).
 * 4. Sao chép đường dẫn Google cung cấp và dán vào hằng số `PUBLISHED_SHEET_CSV_URL` bên dưới.
 *    (Website hỗ trợ tự chuyển đổi cả link `/pubhtml`, `/pub?output=csv` và link `/edit`).
 * 5. Nếu để trống `PUBLISHED_SHEET_CSV_URL`, website sẽ tự động tải dữ liệu từ file CSV đính kèm sẵn.
 * ============================================================================
 */

export type {
  ProductBadge,
  ProductItem,
  ProductOfferItem,
  ProductSpec,
  CategorySummary,
  IndustryGroup,
  DroppedRowDiagnostic,
  DroppedRowReasonCode,
  SheetParseDiagnostics,
  ParseSheetCsvResult,
} from '../utils/sheetParser';
export {
  DEFAULT_PRICE_REFERENCE_NOTE,
  DEFAULT_PRODUCT_DESCRIPTION_FALLBACK,
  calcDiscountPercent,
  createSlug,
  extractIndustryGroups,
  findCategoryBySlug,
  findProductBySlug,
  formatPriceReferenceNote,
  formatVnd,
  getProductSlug,
  getShopeeThumbnailUrl,
  normalizeSlugParam,
  parsePriceField,
  parseSheetCsv,
  parseSheetCsvWithDiagnostics,
  sanitizeProductText,
  slugifyCategory,
  SHOPEE_AFFILIATE_ID,
  buildShopeeAffiliateUrl,
} from '../utils/sheetParser';

const ENV_SHEET_URL =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_SHEET_URL
    ? String(import.meta.env.VITE_SHEET_URL).trim()
    : '';

/**
 * Dán link Google Sheets đã xuất bản lên web của bạn vào đây (hoặc cấu hình biến môi trường
 * `VITE_SHEET_URL` trên Vercel) để toàn bộ người truy cập luôn nhận dữ liệu mới nhất.
 */
export const PUBLISHED_SHEET_CSV_URL =
  ENV_SHEET_URL ||
  'https://docs.google.com/spreadsheets/d/1zSlKAGCCpZhncsx1W5XEmdW1AT_YX7N1QgNt4JgjGDo/gviz/tq?tqx=out:csv&sheet=SanPham';

/**
 * File CSV mặc định đính kèm trong dự án (dùng khi chưa cấu hình link Google Sheets trực tuyến).
 */
export const FALLBACK_LOCAL_CSV_URL = '/assets/aistudio/Haobabanh_73dcad61';

/**
 * Chu kỳ tự động kiểm tra cập nhật dữ liệu mới từ Google Sheets (mặc định: 60 giây).
 */
export const AUTO_REFRESH_INTERVAL_MS = 60 * 1000;

export interface SocialLinkItem {
  label: string;
  href: string;
}

export const SITE_CONFIG = {
  brandName: 'Hào Ba Bánh Shop',
  brandPrefix: 'Hào Ba Bánh',
  brandAccent: 'Shop',
  heroBadge: 'Link Sản Phẩm Chính Hãng',
  heroTitle: 'Deal hot mỗi ngày – mua ngay kẻo lỡ',
  heroSubtitle:
    'Chuyên trang tổng hợp deal hot đa ngành chính hãng: Xe điện, Công nghệ, Gia dụng thông minh, Nội thất & Góc làm việc, Quà Tết & Đời sống. Cập nhật giá bán & lượt mua thực tế mỗi ngày.',
  heroCtaText: 'Xem deal hot hôm nay',
  footerDisclaimer: 'Website chia sẻ các sản phẩm chất lượng, với giá ưu đãi.',
  footerPrivacyNote: 'Không cần đăng nhập, không thu thập dữ liệu người dùng.',
  lastUpdatedLabel: 'Cập nhật deal mới mỗi ngày',
};

export const REASONS_TO_BUY = [
  {
    number: '01',
    title: 'Chọn lọc deal tốt',
    description:
      'Chỉ giới thiệu sản phẩm có lượt bán cao và phản hồi tích cực từ người mua thực tế, loại bỏ deal kém chất lượng.',
  },
  {
    number: '02',
    title: 'Không tăng giá',
    description:
      'Giá hiển thị được đồng bộ trực tiếp từ bảng dữ liệu và chuyển thẳng tới gian hàng chính hãng, không cộng thêm chi phí trung gian.',
  },
  {
    number: '03',
    title: 'Link Sản Phẩm Chính Hãng',
    description:
      'Ưu tiên đường dẫn tới các gian hàng chính hãng và nhà bán uy tín có chính sách đổi trả, bảo hành rõ ràng.',
  },
  {
    number: '04',
    title: 'Cập nhật hằng ngày',
    description:
      'Danh mục và giá bán được làm mới liên tục hằng ngày để bạn luôn kịp săn các deal ưu đãi tốt nhất.',
  },
];

export const SOCIAL_LINKS: SocialLinkItem[] = [
  {
    label: 'Facebook',
    href: 'https://www.facebook.com/haobabanhshop',
  },
  {
    label: 'TikTok',
    href: 'https://www.tiktok.com/@haobabanh',
  },
];

export const CONTACT_INFO = {
  phone: '0932 574 379',
  phoneHref: 'tel:0932574379',
  zalo: '0932 574 379',
  zaloHref: 'https://zalo.me/0932574379',
  address:
    '101/29/10/10 Đường ĐT 7-3, Ấp 4, xã Đông Thạnh, huyện Hóc Môn, Thành phố Hồ Chí Minh, Việt Nam',
  mapsHref: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    '101/29/10/10 Đường ĐT 7-3, Ấp 4, xã Đông Thạnh, huyện Hóc Môn, Thành phố Hồ Chí Minh, Việt Nam',
  )}`,
  email: 'doxuanhao@gmail.com',
  emailHref: 'mailto:doxuanhao@gmail.com',
  workingHours: '08:00 – 21:00 (Thứ 2 – Chủ Nhật)',
};

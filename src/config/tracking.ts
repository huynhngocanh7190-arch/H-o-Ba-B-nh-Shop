/**
 * ============================================================================
 * CẤU HÌNH TẬP TRUNG HỆ THỐNG ĐO LƯỜNG & AFFILIATE (haobabanh.com)
 * ============================================================================
 * Chỉ cần dán đúng mã vào 4 dòng chính bên dưới là toàn bộ website tự hoạt động:
 *   1. GA4_MEASUREMENT_ID
 *   2. GOOGLE_ADS_ID
 *   3. GOOGLE_ADS_SHOPEE_CONV_LABEL
 *   4. AFFILIATE_LINK_TEMPLATE (và AFFILIATE_ID nếu template có {AFFILIATE_ID})
 */

/** Mã đo lường Google Analytics 4 — Điền dạng "G-XXXXXXXXXX" */
export const GA4_MEASUREMENT_ID = 'G-V7XD454DCV';

/** Mã tài khoản Google Ads — Điền dạng "AW-XXXXXXXXXX" (hiện đang gắn sẵn mã của shop) */
export const GOOGLE_ADS_ID = 'AW-18606228761';

/** Conversion Label cho hành động "Bấm mua tại Shopee" trong Google Ads */
export const GOOGLE_ADS_SHOPEE_CONV_LABEL = 'dkt6CObg9sIdEJmKkqhF';

/** Conversion Label tùy chọn cho nút liên hệ Zalo / Gọi điện (để trống nếu chưa tạo) */
export const GOOGLE_ADS_CONTACT_CONV_LABEL = '';

/** Mã số Shopee Affiliate ID (điền khi Shopee cấp, hiện đang dùng mã của shop) */
export const AFFILIATE_ID = '17308230701';

/**
 * Nguyên mẫu Universal Link / Custom Link từ trang quản trị Shopee Affiliate.
 * Hỗ trợ các placeholder:
 *   - {ORIGIN_URL}     : URL sản phẩm gốc đã encodeURIComponent
 *   - {AFFILIATE_ID}   : Mã AFFILIATE_ID ở trên
 *   - {SUB_ID}         : Chuỗi sub_id tự động sinh (<= 50 ký tự, ASCII)
 *   - {SUB_ID1}..{SUB_ID5} : Các thành phần tách riêng (nguồn, chiến dịch, vị trí, sản phẩm, thiết bị)
 *
 * Ví dụ:
 *   "https://s.shopee.vn/an_redir?origin_link={ORIGIN_URL}&affiliate_id={AFFILIATE_ID}&sub_id={SUB_ID}"
 *
 * Nếu để trống "":
 *   - Giữ nguyên link Shopee gốc (không tự bịa tham số ?aff_id=...).
 *   - Chỉ gắn/cập nhật thêm tham số SUB_ID_PARAM_NAME bằng URLSearchParams nếu link đã là
 *     link affiliate hợp lệ dạng s.shopee.vn / shope.ee.
 */
export const AFFILIATE_LINK_TEMPLATE = '';

/** Tên tham số sub_id gắn lên link affiliate (ví dụ "sub_id" hoặc "sub_id1") */
export const SUB_ID_PARAM_NAME = 'sub_id';

/**
 * Tỷ lệ ước tính hoa hồng để gửi giá trị chuyển đổi (value) cho GA4 & Google Ads.
 * - Mặc định 0.05 (5% giá sản phẩm) — KHÔNG gửi toàn bộ giá bán lẻ gốc làm doanh thu để tránh lệch ROAS.
 * - Đặt 0 nếu muốn dùng giá trị mặc định cấu hình sẵn trong Google Ads.
 */
export const USE_ESTIMATED_COMMISSION_RATE = 0.05;

/**
 * Bật log kiểm tra chi tiết ra Console (console.groupCollapsed "[Tracking] ...").
 * Ngoài ra luôn tự bật khi URL chứa ?debug_tracking=1.
 * Có thể đổi thành false sau khi kiểm tra xong trên production.
 */
export const DEBUG_TRACKING = true;

export interface TrackingConfig {
  GA4_MEASUREMENT_ID: string;
  GOOGLE_ADS_ID: string;
  GOOGLE_ADS_SHOPEE_CONV_LABEL: string;
  GOOGLE_ADS_CONTACT_CONV_LABEL: string;
  AFFILIATE_ID: string;
  AFFILIATE_LINK_TEMPLATE: string;
  SUB_ID_PARAM_NAME: string;
  USE_ESTIMATED_COMMISSION_RATE: number;
  DEBUG_TRACKING: boolean;
}

export const TRACKING_CONFIG: TrackingConfig = {
  GA4_MEASUREMENT_ID,
  GOOGLE_ADS_ID,
  GOOGLE_ADS_SHOPEE_CONV_LABEL,
  GOOGLE_ADS_CONTACT_CONV_LABEL,
  AFFILIATE_ID,
  AFFILIATE_LINK_TEMPLATE,
  SUB_ID_PARAM_NAME,
  USE_ESTIMATED_COMMISSION_RATE,
  DEBUG_TRACKING,
};

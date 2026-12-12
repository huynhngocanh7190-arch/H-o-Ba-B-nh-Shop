import type { ProductSpec } from '../utils/sheetParser';

export interface ProductReviewEnrichment {
  specs?: ProductSpec[];
  pros?: string[];
  cons?: string[];
  reviewContent?: string;
}

/**
 * Dữ liệu đánh giá chuyên sâu tùy chọn (thông số kỹ thuật, ưu/nhược điểm, bài review chi tiết)
 * gắn theo mã SKU hoặc slug sản phẩm. Sản phẩm nào chưa có trong bảng này sẽ tự động ẩn phần review
 * để giao diện luôn gọn gàng.
 */
export const PRODUCT_REVIEW_ENRICHMENTS: Record<string, ProductReviewEnrichment> = {
  'HBB-0001': {
    specs: [
      { label: 'Thương hiệu & Model', value: 'OSAKA X5 PRO (Chính hãng)' },
      { label: 'Kích thước (D × R × C)', value: '163 × 76 × 110 cm' },
      { label: 'Động cơ', value: '3 pha không chổi than 1500W (nâng cấp từ 1000W)' },
      { label: 'Tốc độ tối đa', value: '38 km/h (3 cấp tốc độ 1 – 2 – 3 + số tiến/lùi)' },
      { label: 'Tùy chọn ắc quy', value: '48V-20Ah / 48V-25Ah / 48V-30Ah' },
      { label: 'Quãng đường / lần sạc', value: '30–35 km (20Ah) đến 70 km (30Ah)' },
      { label: 'Cỡ lốp & Vành', value: 'Lốp lớn 3.00-10 (vành 16 inch) không săm' },
      { label: 'Hệ thống phanh', value: 'Phanh tang trống + phanh chân có khóa phanh chống trôi dốc' },
      { label: 'Giảm xóc', value: 'Thụt dầu trước, lò xo trụ giảm chấn thủy lực sau' },
      { label: 'Tải trọng tối đa', value: '200 kg (Trọng lượng xe: 80 kg)' },
      { label: 'Thời gian sạc đầy', value: '7 – 8 tiếng (bộ sạc tự ngắt khi đầy)' },
      { label: 'Bảo hành tham khảo', value: 'Khung/vành/phuộc 24 tháng · Động cơ/bình/bo mạch 12 tháng' },
    ],
    pros: [
      'Động cơ 1500W 3 pha không chổi than mạnh mẽ, lên dốc hầm chung cư hay cầu vượt nhẹ nhàng kể cả khi chở 2 người.',
      'Nâng cấp lốp không săm 3.00-10 bản lớn giúp gầm cao thoáng, hạn chế xì hơi đột ngột và bám đường ổn định khi trời mưa.',
      'Thiết kế ghế trượt thông minh chuyển đổi linh hoạt 1, 2 hoặc 3 chỗ ngồi (có ghế phụ và tay vịn an toàn cho trẻ nhỏ).',
      'Trang bị đầy đủ số lùi, công tắc giới hạn 3 cấp tốc độ và khóa phanh chân khi dừng trên dốc — cực kỳ thân thiện với người cao tuổi.',
      'Hai giỏ chứa đồ trước và sau (có nắp khóa) gắn tách rời khỏi tay lái nên khi chở đồ nặng tay lái vẫn nhẹ và dễ điều khiển.',
    ],
    cons: [
      'Trọng lượng bản thân khoảng 80 kg để đảm bảo độ đầm chắc, nên cần lối dắt bằng phẳng hoặc có cầu dắt nhẹ khi đưa xe vào nhà.',
      'Thời gian sạc đầy kéo dài 7–8 tiếng, phù hợp nhất với thói quen cắm sạc qua đêm.',
      'Phiên bản bình 48V-20Ah chỉ đạt khoảng 30–35 km mỗi lần sạc; nếu đi chợ, thăm họ hàng xa thường xuyên nên chọn bản 48V-30Ah.',
    ],
    reviewContent: `## Đánh giá thực tế khả năng vận hành cho người lớn tuổi

Điểm đáng giá nhất trên OSAKA X5 PRO nằm ở cụm nâng cấp động cơ 1500W kết hợp lốp lớn 3.00-10 không săm. So với các mẫu xe ba bánh giá rẻ dùng động cơ 600W–800W bánh nhỏ, X5 PRO cho cảm giác đề-pa êm, không bị giật cục ở cấp số 1 nhưng vẫn đủ lực kéo khi đi hai người lớn hoặc lên dốc hầm, dốc cầu. Với tốc độ tối đa 38 km/h nhưng chia sẵn 3 nấc tốc độ riêng biệt, người cao tuổi chỉ cần để cố định nấc 1 hoặc nấc 2 là có thể di chuyển chậm rãi, an tâm trong khu dân cư.

## Trải nghiệm chỗ ngồi, phanh và độ an toàn

Hệ thống khung thép sơn tĩnh điện cùng trọng lượng xe 80 kg tạo trọng tâm thấp, giúp xe bám đường tốt và giảm hẳn cảm giác chòng chành khi vào cua. Phanh chân kết hợp chốt khóa phanh khi đậu trên nền dốc là chi tiết rất thiết thực: người lái không phải gồng tay giữ phanh khi dừng chờ đèn đỏ hoặc lên xuống xe. Đệm ghế bọc da nhân tạo khá dày, có thể trượt kéo gọn từ 1 chỗ thành 2–3 chỗ ngồi kèm tựa lưng và tay vịn cho bé ngồi trước.

## Nên chọn phiên bản ắc quy nào cho hợp lý?

OSAKA X5 PRO có 3 lựa chọn dung lượng bình gồm 20Ah, 25Ah và 30Ah. Nếu ông bà chủ yếu đi chợ, tập thể dục hoặc di chuyển quanh bán kính 3–5 km mỗi ngày, bản 48V-20Ah đã đủ dùng 4–5 ngày mới cần sạc một lần. Ngược lại, nếu gia đình muốn ít phải cắm sạc hơn và có nhu cầu đi xa 50–70 km/lần sạc, phiên bản 48V-30Ah là khoản đầu tư xứng đáng và giúp tuổi thọ ắc quy bền hơn về lâu dài.`,
  },
};

export function getProductReviewEnrichment(
  sku: string,
  slug: string,
  rowIndex?: number,
): ProductReviewEnrichment | undefined {
  if (PRODUCT_REVIEW_ENRICHMENTS[sku]) {
    return PRODUCT_REVIEW_ENRICHMENTS[sku];
  }
  if (PRODUCT_REVIEW_ENRICHMENTS[slug]) {
    return PRODUCT_REVIEW_ENRICHMENTS[slug];
  }
  if (rowIndex === 1) {
    return PRODUCT_REVIEW_ENRICHMENTS['HBB-0001'];
  }
  return undefined;
}

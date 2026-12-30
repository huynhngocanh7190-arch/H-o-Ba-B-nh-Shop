import {
  DEFAULT_BLOG_COVER_IMAGE,
  classifyBlogLinkHref as sharedClassifyBlogLinkHref,
  filterPublishedBlogPosts as sharedFilterPublishedBlogPosts,
  findBlogPostBySlugInList as sharedFindBlogPostBySlugInList,
  formatDateLabelFromIso as sharedFormatDateLabelFromIso,
  getTodayInVietnam as sharedGetTodayInVietnam,
  isBlogPostPublished as sharedIsBlogPostPublished,
  mergeBlogPosts as sharedMergeBlogPosts,
  normalizePublishDate as sharedNormalizePublishDate,
  parseBlogSheetCsv as sharedParseBlogSheetCsv,
  resolveBlogCoverCandidates as sharedResolveBlogCoverCandidates,
  resolvePrimaryBlogCoverUrl as sharedResolvePrimaryBlogCoverUrl,
  sortBlogPostsByPublishDate as sharedSortBlogPostsByPublishDate,
  stripMarkdownAndHtmlInline as sharedStripMarkdownAndHtmlInline,
} from '../../api/_lib/blogParser.js';

export type BlogBlock =
  | {
      type: 'heading';
      id: string;
      text: string;
    }
  | {
      type: 'subheading';
      text: string;
    }
  | {
      type: 'paragraph';
      text: string;
    }
  | {
      type: 'bullets';
      items: string[];
    }
  | {
      type: 'nested-bullets';
      items: Array<{
        text: string;
        subitems?: string[];
      }>;
    }
  | {
      type: 'callout';
      title: string;
      text: string;
      items?: string[];
    }
  | {
      type: 'table';
      headers: string[];
      rows: string[][];
    }
  | {
      type: 'divider';
    }
  | {
      type: 'product-embed';
      sku: string;
      fallbackSlug: string;
      label?: string;
      reason: string;
    };

export interface BlogPost {
  slug: string;
  title: string;
  seoTitle: string;
  metaDescription: string;
  excerpt: string;
  coverImage: string;
  coverCandidates?: string[];
  rawCoverImage?: string;
  fallbackCoverImage?: string;
  coverAlt: string;
  category: string;
  publishedDate: string;
  publishedDateLabel: string;
  readTimeLabel: string;
  author: string;
  relatedCategorySlug: string;
  relatedCategoryName: string;
  relatedProductSkus: string[];
  rawMarkdown?: string;
  blocks: BlogBlock[];
  source?: 'sheet' | 'builtin';
}

export interface ClassifiedBlogLink {
  kind: 'internal' | 'external' | 'anchor' | 'unsafe';
  href: string;
}

export interface ResolvedBlogCoverCandidate {
  src: string;
  fit: 'cover' | 'contain';
}

const DEFAULT_LIVE_BLOG_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1zSlKAGCCpZhncsx1W5XEmdW1AT_YX7N1QgNt4JgjGDo/gviz/tq?tqx=out:csv&sheet=Blog';

const ENV_BLOG_SHEET_URL =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_BLOG_SHEET_URL
    ? String(import.meta.env.VITE_BLOG_SHEET_URL).trim()
    : '';

/**
 * Link Google Sheets trực tuyến chính cho danh mục "Kinh nghiệm".
 */
export const PUBLISHED_BLOG_SHEET_CSV_URL =
  ENV_BLOG_SHEET_URL || DEFAULT_LIVE_BLOG_SHEET_URL;

/**
 * Danh sách link Google Sheets trực tuyến ưu tiên đồng bộ.
 */
export const PUBLISHED_BLOG_SHEET_URLS: string[] = Array.from(
  new Set([ENV_BLOG_SHEET_URL, DEFAULT_LIVE_BLOG_SHEET_URL].filter(Boolean)),
);

/**
 * Trang sheet Blog dự phòng nội bộ khi không thể kết nối mạng tới Google Sheets.
 */
export const BLOG_SHEET_CSV_URL = '/assets/aistudio/Blog_df5ef3b8';

export { DEFAULT_BLOG_COVER_IMAGE };

export const BLOG_POSTS: BlogPost[] = [
  {
    slug: 'kinh-nghiem-chon-mua-xe-dien-3-banh-cho-nguoi-gia',
    title: 'Kinh nghiệm chọn mua xe điện 3 bánh cho người già an toàn, dễ lái',
    seoTitle: 'Kinh nghiệm chọn mua xe điện 3 bánh cho người già | Hào Ba Bánh Shop',
    metaDescription:
      'Hướng dẫn 5 tiêu chí chọn mua xe điện 3 bánh cho người lớn tuổi: động cơ có cầu vi sai, phanh khóa dốc, ắc quy đi xa 50–70km và gợi ý các mẫu xe chính hãng dễ lái.',
    excerpt:
      'Hướng dẫn chi tiết 5 tiêu chí quan trọng nhất khi chọn xe điện 3 bánh cho ông bà: từ tốc độ giới hạn, cầu vi sai chống lật khi ôm cua đến dung lượng ắc quy và thiết kế yên tựa lưng.',
    coverImage: '/src/assets/images/blog_xe_dien_3_banh_nguoi_gia_1797074973705.jpg',
    fallbackCoverImage: '/src/assets/images/blog_xe_dien_3_banh_nguoi_gia_1797074973705.jpg',
    coverAlt: 'Xe điện 3 bánh dành cho người lớn tuổi di chuyển an toàn trên đường công viên buổi sáng',
    category: 'Xe điện',
    publishedDate: '2026-12-12',
    publishedDateLabel: '12/12/2026',
    readTimeLabel: '6 phút đọc',
    author: 'Đội ngũ Hào Ba Bánh Shop',
    relatedCategorySlug: 'xe-dien-3-banh',
    relatedCategoryName: 'Xe điện 3 bánh',
    relatedProductSkus: ['HBB-0001', 'HBB-0202', 'HBB-0197'],
    source: 'builtin',
    blocks: [
      {
        type: 'paragraph',
        text: 'Xe điện 3 bánh đang trở thành phương tiện đi lại quen thuộc giúp người lớn tuổi chủ động đi chợ, dạo công viên hay thăm con cháu mà không phải phụ thuộc người đưa đón. Tuy nhiên, khác với xe máy điện thông thường, xe cho ông bà đòi hỏi cao hơn ở độ thăng bằng, cảm giác ga mượt và thao tác phanh đơn giản. Dưới đây là 5 tiêu chí thực tế giúp gia đình chọn đúng mẫu xe an toàn, bền bỉ ngay từ đầu.',
      },
      {
        type: 'heading',
        id: 'tieu-chi-toc-do-va-so-lui',
        text: '1. Ưu tiên xe có 3 mức tốc độ và công tắc số lùi chủ động',
      },
      {
        type: 'paragraph',
        text: 'Phản xạ của người lớn tuổi khi xử lý tình huống bất ngờ thường chậm hơn người trẻ. Vì vậy, bạn nên tránh các mẫu xe vặn ga bị giật mạnh lúc khởi hành. Một chiếc xe điện 3 bánh đạt chuẩn cần có công tắc giới hạn 3 cấp tốc độ (chậm – trung bình – nhanh) để ông bà làm quen từ mức 15–20 km/h trước khi chạy nhanh hơn.',
      },
      {
        type: 'bullets',
        items: [
          'Công tắc số lùi (R) bố trí ngay cụm tay lái bên phải giúp quay đầu trong ngõ hẹp mà không cần xuống xe đẩy.',
          'Nút bấm to, ký hiệu rõ ràng bằng tiếng Việt hoặc biểu tượng dễ nhận diện.',
          'Tay ga êm, độ trễ vừa phải để tránh tình trạng vọt ga khi mới đặt tay lên.',
        ],
      },
      {
        type: 'heading',
        id: 'dong-co-va-cau-vi-sai',
        text: '2. Động cơ 600W–1000W kết hợp cầu vi sai giúp ôm cua không bị nghiêng',
      },
      {
        type: 'paragraph',
        text: 'Nhiều gia đình chỉ nhìn vào kiểu dáng mà bỏ qua cấu tạo trục sau. Thực tế, xe điện 3 bánh chở thêm đồ đi chợ hoặc chạy qua dốc hầm, gờ giảm tốc cần động cơ không chổi than từ 600W đến 1000W mới đủ lực kéo ổn định và ít nóng máy.',
      },
      {
        type: 'callout',
        title: 'Vì sao nên chọn xe có cầu vi sai?',
        text: 'Cầu vi sai cho phép hai bánh sau quay với tốc độ độc lập khi xe vào cua. Nhờ đó bánh xe bám đường đều hơn, giảm hẳn cảm giác bị văng đuôi hoặc nhấc bánh khi người lớn tuổi rẽ ở góc hẹp.',
      },
      {
        type: 'product-embed',
        sku: 'HBB-0001',
        fallbackSlug: 'xe-dien-3-banh-osaka-x5-pro',
        label: 'Mẫu bán chạy · Dễ làm quen',
        reason:
          'Khung sườn thấp dễ bước chân, hỗ trợ 3 mức tốc độ kèm số lùi và tầm hoạt động tới 70km/lần sạc — lựa chọn cân bằng cho nhu cầu đi chợ, dạo phố hằng ngày.',
      },
      {
        type: 'heading',
        id: 'chon-ac-quy-theo-quang-duong',
        text: '3. Chọn dung lượng ắc quy 20Ah hay 30Ah phù hợp thói quen sử dụng',
      },
      {
        type: 'paragraph',
        text: 'Không nhất thiết phải mua bộ bình lớn nhất nếu ông bà chỉ đi quãng đường ngắn quanh khu dân cư. Chọn đúng dung lượng bình giúp tối ưu chi phí mua ban đầu lẫn chi phí thay bình sau 1,5–2 năm sử dụng.',
      },
      {
        type: 'bullets',
        items: [
          'Đi 5–15 km/ngày (đi chợ, tập thể dục buổi sáng): bộ 4–5 bình 48V/60V-20Ah là đủ dùng 2–3 ngày mới cần cắm sạc một lần.',
          'Đi thường xuyên 20–40 km/ngày hoặc chở thêm cháu nhỏ: nên nâng lên cấu hình 60V-20Ah đến 30Ah để xe giữ lực kéo khỏe kể cả khi dung lượng pin còn dưới 30%.',
          'Ưu tiên bộ sạc chính hãng có chế độ tự ngắt khi đầy để người lớn tuổi cắm sạc qua đêm vẫn an toàn.',
        ],
      },
      {
        type: 'heading',
        id: 'phanh-lop-va-thiet-ke-cho-ngoi',
        text: '4. Kiểm tra phanh khóa dốc, lốp không săm và yên ngồi có tựa lưng',
      },
      {
        type: 'paragraph',
        text: 'Ngoài phanh tay trái – phải thông thường, các mẫu xe điện 3 bánh đời mới còn tích hợp thêm phanh chân và chốt khóa phanh khi đỗ. Chi tiết chốt khóa phanh cực kỳ hữu ích khi dừng xe trên mặt đường hơi dốc, ngăn xe tự trôi lúc ông bà bước xuống.',
      },
      {
        type: 'paragraph',
        text: 'Về phần ngồi, hãy ưu tiên ghế đệm dày có tựa lưng cao và hai tay vịn gập gọn. Nếu gia đình có nhu cầu chở thêm một người lớn hoặc đón cháu đi học, dạng yên trượt thông minh biến đổi từ 1 chỗ thành 2–3 chỗ sẽ linh hoạt hơn nhiều so với yên cố định.',
      },
      {
        type: 'product-embed',
        sku: 'HBB-0202',
        fallbackSlug: 'xe-dien-3-banh-f68',
        label: 'Tầm giá dễ tiếp cận · Đi xa 70km',
        reason:
          'Dòng xe điện 3 bánh F68 có khung thép chắc chắn, ghế tựa lưng êm ái và tầm hoạt động tới 70km/lần sạc phù hợp cho ông bà đi chợ, dạo phố.',
      },
      {
        type: 'heading',
        id: 'kiem-tra-bao-hanh-va-giao-nhan',
        text: '5. Chọn nơi bán minh bạch bảo hành và hỗ trợ phụ tùng lâu dài',
      },
      {
        type: 'paragraph',
        text: 'Xe điện 3 bánh là phương tiện sử dụng nhiều năm, vì vậy khâu hậu mãi quan trọng không kém giá bán. Trước khi đặt hàng, gia đình nên hỏi rõ thời gian bảo hành khung sườn, động cơ, bộ điều khiển (IC) và bình ắc quy, cũng như kiểm tra xem xe có được lắp ráp hoàn chỉnh trước khi bàn giao hay không.',
      },
      {
        type: 'product-embed',
        sku: 'HBB-0197',
        fallbackSlug: 'xe-dien-3-banh-super-r',
        label: 'Phiên bản cao cấp · Super R 2026',
        reason:
          'Thiết kế hiện đại, khung sườn đầm chắc và quãng đường 70km mỗi lần sạc, phù hợp cho gia đình muốn đầu tư mẫu xe vận hành ổn định lâu dài.',
      },
      {
        type: 'callout',
        title: 'Tóm tắt nhanh trước khi quyết định mua',
        text: 'Hãy đo trước chiều rộng cửa nhà (tối thiểu 80 cm) để đảm bảo xe ra vào thuận tiện, ưu tiên mẫu có cầu vi sai, phanh khóa dốc và 3 chế độ tốc độ. Nếu cần tư vấn thêm về chiều cao yên hoặc giao xe tận nhà, bạn có thể nhắn trực tiếp qua trang Liên hệ của Hào Ba Bánh Shop.',
      },
    ],
  },
];

export function parseBlogSheetCsv(csvText: string): BlogPost[] {
  return sharedParseBlogSheetCsv(csvText) as BlogPost[];
}

export function mergeBlogPosts(sheetPosts: BlogPost[], fallbackPosts: BlogPost[]): BlogPost[] {
  return sharedMergeBlogPosts(sheetPosts, fallbackPosts) as BlogPost[];
}

export function findBlogPostBySlug(slug?: string, posts: BlogPost[] = BLOG_POSTS): BlogPost | null {
  return (sharedFindBlogPostBySlugInList(posts, slug) as BlogPost | null) ?? null;
}

export function resolveBlogCoverCandidates(post: BlogPost): ResolvedBlogCoverCandidate[] {
  return sharedResolveBlogCoverCandidates(post) as ResolvedBlogCoverCandidate[];
}

export function resolvePrimaryBlogCoverUrl(post: BlogPost): string {
  return sharedResolvePrimaryBlogCoverUrl(post) as string;
}

export function classifyBlogLinkHref(rawHref?: string): ClassifiedBlogLink {
  return sharedClassifyBlogLinkHref(rawHref || '') as ClassifiedBlogLink;
}

export function stripMarkdownAndHtmlInline(text: string): string {
  return sharedStripMarkdownAndHtmlInline(text) as string;
}

export function normalizePublishDate(rawDate?: string | null): string {
  return sharedNormalizePublishDate(rawDate) as string;
}

export function formatDateLabelFromIso(isoDate?: string | null): string {
  return sharedFormatDateLabelFromIso(isoDate) as string;
}

export function getTodayInVietnam(now?: Date): string {
  return sharedGetTodayInVietnam(now) as string;
}

export function isBlogPostPublished(
  post: Pick<BlogPost, 'publishedDate'> | null | undefined,
  todayIso?: string,
): boolean {
  return Boolean(sharedIsBlogPostPublished(post, todayIso));
}

export function sortBlogPostsByPublishDate(posts: BlogPost[]): BlogPost[] {
  return sharedSortBlogPostsByPublishDate(posts) as BlogPost[];
}

export function filterPublishedBlogPosts(posts: BlogPost[], todayIso?: string): BlogPost[] {
  return sharedFilterPublishedBlogPosts(posts, todayIso) as BlogPost[];
}

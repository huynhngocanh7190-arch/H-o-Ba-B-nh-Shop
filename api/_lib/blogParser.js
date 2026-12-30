import { createSlug, normalizeSlugParam, slugifyCategory } from './slug.js';

export const DEFAULT_BLOG_COVER_IMAGE =
  '/src/assets/images/blog_xe_dien_3_banh_nguoi_gia_1797074973705.jpg';

const DEFAULT_BLOG_CATEGORY = 'Xe điện';
const DEFAULT_BLOG_AUTHOR = 'Đội ngũ Hào Ba Bánh Shop';
const DEFAULT_RELATED_CATEGORY_SLUG = 'xe-dien';
const DEFAULT_RELATED_CATEGORY_NAME = 'Xe điện';

const PRIVATE_AISTUDIO_DEV_HOST_RE = /^https?:\/\/ais-dev-[^/]+\.run\.app\//i;
const INTERNAL_SITE_HOSTS = new Set(['haobabanh.com', 'www.haobabanh.com']);

export function isPrivateAiStudioDevUrl(url) {
  return PRIVATE_AISTUDIO_DEV_HOST_RE.test(String(url || '').trim());
}

/**
 * Chuẩn hóa văn bản hiển thị thuần túy từ Markdown/HTML nội tuyến (dùng cho mục lục TOC & ID heading).
 */
export function stripMarkdownAndHtmlInline(text) {
  return String(text || '')
    .replace(/<[^>]+>/g, '')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`~]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Phân loại và kiểm tra an toàn đường dẫn trong bài viết Blog:
 * - Chặn tuyệt đối các giao thức không an toàn (javascript:, data:, vbscript:, ...)
 * - Đường dẫn nội bộ (haobabanh.com hoặc bắt đầu bằng /) -> trả về đường dẫn tương đối để mở cùng tab
 * - Đường dẫn ngoài (Shopee, đối tác, ...) -> gắn target="_blank" rel="sponsored nofollow noopener noreferrer"
 * @param {string} rawHref
 * @returns {{ kind: 'internal' | 'external' | 'anchor' | 'unsafe'; href: string }}
 */
export function classifyBlogLinkHref(rawHref) {
  const trimmed = String(rawHref || '').trim();
  if (!trimmed) return { kind: 'unsafe', href: '' };

  // Chặn ký tự điều khiển ẩn có thể dùng để lách kiểm tra giao thức
  const normalizedControl = trimmed.replace(/[\u0000-\u001F\u007F]+/g, '').trim();
  if (!normalizedControl) return { kind: 'unsafe', href: '' };

  if (normalizedControl.startsWith('#')) {
    return { kind: 'anchor', href: normalizedControl };
  }

  if (normalizedControl.startsWith('/') && !normalizedControl.startsWith('//')) {
    return { kind: 'internal', href: normalizedControl };
  }

  const candidate = normalizedControl.startsWith('//')
    ? `https:${normalizedControl}`
    : normalizedControl;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { kind: 'unsafe', href: '' };
    }

    const host = parsed.hostname.toLowerCase();
    if (INTERNAL_SITE_HOSTS.has(host)) {
      const internalPath = `${parsed.pathname || '/'}${parsed.search || ''}${parsed.hash || ''}`;
      return {
        kind: 'internal',
        href: internalPath.startsWith('/') ? internalPath : `/${internalPath}`,
      };
    }

    return { kind: 'external', href: parsed.toString() };
  } catch {
    return { kind: 'unsafe', href: '' };
  }
}

/**
 * Trích xuất và chuẩn hóa danh sách URL ảnh hợp lệ từ ô cột D ("AnhBia") trong Google Sheets.
 * Hỗ trợ: link ảnh trực tiếp (http/https/data:image/path), công thức =IMAGE("..."),
 * Markdown ![](url), thẻ <img src="...">, link chia sẻ Google Drive & Dropbox.
 */
export function normalizeCoverImageCandidates(rawValue) {
  let text = String(rawValue || '').trim();
  if (!text) return [];

  // 1. Công thức Google Sheets: =IMAGE("https://...") hoặc =IMAGE('https://...', 1)
  const imageFormulaMatch = text.match(/^=\s*image\s*\(\s*["']([^"']+)["']/i);
  if (imageFormulaMatch && imageFormulaMatch[1]) {
    text = imageFormulaMatch[1].trim();
  }

  // 2. Thẻ HTML <img src="...">
  const htmlImgMatch = text.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (htmlImgMatch && htmlImgMatch[1]) {
    text = htmlImgMatch[1].trim();
  }

  // 3. Cú pháp Markdown ![alt](url)
  const mdImgMatch = text.match(/!\[[^\]]*\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/);
  if (mdImgMatch && mdImgMatch[1]) {
    text = mdImgMatch[1].trim();
  }

  // Hỗ trợ Data URI nguyên vẹn (không split theo dấu phẩy)
  if (/^data:image\/[a-z0-9.+-]+;base64,/i.test(text)) {
    return [text];
  }

  // Tách nhiều link nếu ô chứa nhiều dòng hoặc ngăn cách bằng | / ;
  const rawTokens = text
    .split(/[\r\n|;]+/)
    .map((item) => item.trim().replace(/^["'<]+|["'>]+$/g, ''))
    .filter(Boolean);

  const candidates = [];

  for (let token of rawTokens) {
    if (!token) continue;
    if (token.startsWith('//')) {
      token = `https:${token}`;
    }

    if (token.startsWith('/')) {
      candidates.push(token);
      continue;
    }

    if (!/^https?:\/\//i.test(token)) {
      if (/^[a-z0-9.-]+\.[a-z]{2,}\//i.test(token)) {
        token = `https://${token}`;
      } else {
        continue;
      }
    }

    // Link preview nội bộ ais-dev-*.run.app từ workspace khác luôn chặn cookie cross-site (302 HTML)
    if (isPrivateAiStudioDevUrl(token)) {
      continue;
    }

    try {
      const parsed = new URL(token);
      const host = parsed.hostname.toLowerCase();

      // Google Drive share links -> chuyển sang URL ảnh trực tiếp tải được trong <img>
      if (host === 'drive.google.com' || host === 'docs.google.com') {
        const driveIdMatch =
          parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
          parsed.pathname.match(/\/d\/([a-zA-Z0-9_-]+)/);
        const driveId = driveIdMatch?.[1] || parsed.searchParams.get('id');
        if (driveId) {
          candidates.push(`https://lh3.googleusercontent.com/d/${driveId}=w1600`);
          candidates.push(`https://drive.google.com/thumbnail?id=${driveId}&sz=w1600`);
          candidates.push(`https://drive.google.com/uc?export=view&id=${driveId}`);
          continue;
        }
      }

      // Dropbox share links -> đổi dl=0 thành raw=1
      if (host.endsWith('dropbox.com')) {
        parsed.searchParams.delete('dl');
        parsed.searchParams.set('raw', '1');
        candidates.push(parsed.toString());
        continue;
      }

      candidates.push(parsed.toString());
    } catch {
      // Bỏ qua URL không hợp lệ
    }
  }

  return Array.from(new Set(candidates));
}

/**
 * Tạo danh sách ứng viên ảnh bìa theo thứ tự ưu tiên cho một bài viết:
 * 1) Ảnh từ cột D ("AnhBia") đã chuẩn hóa (hoặc ảnh bìa riêng của bài viết mặc định)
 * 2) Ảnh bìa dự phòng mặc định (chỉ khi AnhBia trống hoặc tải lỗi — TUYỆT ĐỐI không lấy ảnh sản phẩm ở cột MaSanPhamLienQuan)
 * @param {any} post
 */
export function resolveBlogCoverCandidates(post) {
  const result = [];
  const seen = new Set();

  const pushCandidate = (src, fit = 'cover') => {
    const clean = String(src || '').trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    result.push({ src: clean, fit });
  };

  if (Array.isArray(post?.coverCandidates) && post.coverCandidates.length > 0) {
    for (const src of post.coverCandidates) {
      if (!isPrivateAiStudioDevUrl(src)) {
        pushCandidate(src, 'cover');
      }
    }
  }

  if (post?.coverImage && !isPrivateAiStudioDevUrl(post.coverImage)) {
    pushCandidate(post.coverImage, 'cover');
  }

  if (post?.fallbackCoverImage) {
    pushCandidate(post.fallbackCoverImage, 'cover');
  }

  pushCandidate(DEFAULT_BLOG_COVER_IMAGE, 'cover');
  return result;
}

/**
 * @param {any} post
 */
export function resolvePrimaryBlogCoverUrl(post) {
  const candidates = resolveBlogCoverCandidates(post);
  return candidates[0]?.src || DEFAULT_BLOG_COVER_IMAGE;
}

function parseCsvMatrix(csvText) {
  const cleanText = String(csvText || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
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

function normalizeHeaderKey(header) {
  return String(header || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9]+/g, '')
    .trim()
    .toLowerCase();
}

const VIETNAM_TIMEZONE = 'Asia/Ho_Chi_Minh';

function isValidCalendarDate(year, month, day) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (year < 1900 || year > 2199 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

/**
 * Chuẩn hóa chuỗi ngày đăng (hỗ trợ YYYY-MM-DD, YYYY/MM/DD, DD/MM/YYYY, DD-MM-YYYY)
 * về chuẩn so sánh 'YYYY-MM-DD'. Trả về '' nếu trống hoặc không hợp lệ.
 * @param {string | undefined | null} rawDate
 * @returns {string}
 */
export function normalizePublishDate(rawDate) {
  const trimmed = String(rawDate || '').trim();
  if (!trimmed) return '';

  const isoMatch = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:$|[\sT])/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (isValidCalendarDate(y, m, d)) {
      return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
    return '';
  }

  const dmyMatch = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:$|[\sT])/);
  if (dmyMatch) {
    const d = Number(dmyMatch[1]);
    const m = Number(dmyMatch[2]);
    const y = Number(dmyMatch[3]);
    if (isValidCalendarDate(y, m, d)) {
      return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
    return '';
  }

  return '';
}

/**
 * Chuyển chuỗi ngày chuẩn 'YYYY-MM-DD' sang hiển thị 'DD/MM/YYYY'.
 * @param {string | undefined | null} isoDate
 * @returns {string}
 */
export function formatDateLabelFromIso(isoDate) {
  const normalized = normalizePublishDate(isoDate);
  if (!normalized) return '';
  const [y, m, d] = normalized.split('-');
  return `${d}/${m}/${y}`;
}

/**
 * Lấy ngày hiện tại theo đúng múi giờ Việt Nam (Asia/Ho_Chi_Minh, UTC+7) định dạng 'YYYY-MM-DD'.
 * @param {Date} [now]
 * @returns {string}
 */
export function getTodayInVietnam(now = new Date()) {
  try {
    const formatted = new Intl.DateTimeFormat('en-CA', {
      timeZone: VIETNAM_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
    const normalized = normalizePublishDate(formatted);
    if (normalized) return normalized;
  } catch {
    // Fallback thủ công UTC+7 nếu môi trường thiếu Intl timezone data
  }
  const vnDate = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const y = vnDate.getUTCFullYear();
  const m = String(vnDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(vnDate.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Kiểm tra bài viết đã đến lịch xuất bản hay chưa theo ngày hiện tại tại Việt Nam (UTC+7).
 * - Nếu NgayDang trống -> mặc định cho hiển thị (true) để không làm ẩn bài cũ.
 * - Nếu NgayDang hợp lệ -> chỉ xuất bản khi NgayDang <= todayIso.
 * @param {{ publishedDate?: string | null } | null | undefined} post
 * @param {string} [todayIso]
 * @returns {boolean}
 */
export function isBlogPostPublished(post, todayIso = getTodayInVietnam()) {
  const normalized = normalizePublishDate(post?.publishedDate);
  if (!normalized) return true;
  return normalized <= todayIso;
}

/**
 * Sắp xếp danh sách bài viết theo NgayDang mới nhất lên trên cùng (bài trống ngày xuống sau).
 * @template T
 * @param {T[]} posts
 * @returns {T[]}
 */
export function sortBlogPostsByPublishDate(posts) {
  return [...(posts || [])].sort((a, b) => {
    const dateA = normalizePublishDate(a?.publishedDate);
    const dateB = normalizePublishDate(b?.publishedDate);
    if (dateA && !dateB) return -1;
    if (!dateA && dateB) return 1;
    if (dateA && dateB) {
      const diff = dateB.localeCompare(dateA);
      if (diff !== 0) return diff;
    }
    return (b?._rowIndex || 0) - (a?._rowIndex || 0);
  });
}

/**
 * Chỉ giữ lại các bài viết đã xuất bản (NgayDang <= ngày hiện tại theo UTC+7)
 * và sắp xếp theo NgayDang mới nhất lên trên cùng.
 * @template T
 * @param {T[]} posts
 * @param {string} [todayIso]
 * @returns {T[]}
 */
export function filterPublishedBlogPosts(posts, todayIso = getTodayInVietnam()) {
  return sortBlogPostsByPublishDate(
    (posts || []).filter((post) => isBlogPostPublished(post, todayIso)),
  );
}

function formatVietnameseDate(rawDate) {
  const trimmed = String(rawDate || '').trim();
  if (!trimmed) {
    return { iso: '', label: '' };
  }

  const normalized = normalizePublishDate(trimmed);
  if (normalized) {
    return { iso: normalized, label: formatDateLabelFromIso(normalized) };
  }

  return { iso: '', label: trimmed };
}

function estimateReadTimeLabel(markdown) {
  const words = String(markdown || '')
    .replace(/[#>*|`_-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const minutes = Math.max(3, Math.ceil(words / 220));
  return `${minutes} phút đọc`;
}

export function extractRelatedProductRefs(rawField) {
  const text = String(rawField || '').trim();
  if (!text) return [];

  const tokens = text
    .split(/[\n,;]+/)
    .map((item) => item.trim())
    .filter(Boolean);

  const refs = [];
  for (const token of tokens) {
    // URL dạng https://www.haobabanh.com/san-pham/xe-dien-3-banh-osaka-x5-pro hoặc /san-pham/...
    const productPathMatch = token.match(/\/san-pham\/([^/?#]+)/i);
    if (productPathMatch && productPathMatch[1]) {
      const slug = normalizeSlugParam(productPathMatch[1]);
      if (slug) refs.push(slug);
      continue;
    }

    // Mã SKU dạng HBB-0001
    if (/^hbb-\d+$/i.test(token)) {
      refs.push(token.toUpperCase());
      continue;
    }

    // Slug hoặc tên sản phẩm
    const slug = normalizeSlugParam(token);
    if (slug) refs.push(slug);
  }

  return Array.from(new Set(refs));
}

function isTableSeparatorLine(line) {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = trimmed
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
  return cells.length >= 2 && cells.every((c) => /^:?-{3,}:?$/.test(c));
}

function splitTableRow(line) {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

/**
 * Chuyển đổi nội dung Markdown giàu định dạng (heading ##/###, blockquote, bảng,
 * danh sách lồng nhau, đường kẻ ngang, đoạn văn in đậm) sang mảng BlogBlock có cấu trúc.
 */
export function parseMarkdownToBlocks(markdown, relatedRefs = []) {
  const lines = String(markdown || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n');

  const blocks = [];
  const usedHeadingIds = new Set();

  const nextHeadingId = (text) => {
    const base = createSlug(text, 60) || `muc-${blocks.length + 1}`;
    let candidate = base;
    let counter = 2;
    while (usedHeadingIds.has(candidate)) {
      candidate = `${base}-${counter}`;
      counter++;
    }
    usedHeadingIds.add(candidate);
    return candidate;
  };

  let i = 0;
  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Horizontal divider (--- or ***)
    if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'divider' });
      i++;
      continue;
    }

    // H2 Heading (## ...)
    const h2Match = trimmed.match(/^##\s+(.+)$/);
    if (h2Match) {
      const text = stripMarkdownAndHtmlInline(h2Match[1]);
      blocks.push({
        type: 'heading',
        id: nextHeadingId(text),
        text,
      });
      i++;
      continue;
    }

    // H3 Subheading (### ...)
    const h3Match = trimmed.match(/^###+\s+(.+)$/);
    if (h3Match) {
      blocks.push({
        type: 'subheading',
        text: h3Match[1].trim(),
      });
      i++;
      continue;
    }

    // Blockquote (> ...)
    if (trimmed.startsWith('>')) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }

      let title = '';
      const paragraphs = [];
      const bulletItems = [];

      for (const qLine of quoteLines) {
        const cleanQ = qLine.trim();
        if (!cleanQ) continue;
        if (/^[-*+]\s+/.test(cleanQ)) {
          bulletItems.push(cleanQ.replace(/^[-*+]\s+/, '').trim());
        } else if (!title && /^\*\*[^*]+\*\*:?$/.test(cleanQ)) {
          title = cleanQ.replace(/^\*\*|\*\*:?$/g, '').replace(/:$/, '').trim();
        } else if (!title && bulletItems.length === 0 && paragraphs.length === 0 && cleanQ.endsWith(':')) {
          title = cleanQ.replace(/\*\*/g, '').replace(/:$/, '').trim();
        } else {
          paragraphs.push(cleanQ);
        }
      }

      blocks.push({
        type: 'callout',
        title: title || 'Điểm cần lưu ý',
        text: paragraphs.join(' '),
        items: bulletItems.length > 0 ? bulletItems : undefined,
      });
      continue;
    }

    // Markdown Table (| ... | followed by | :--- | ... |)
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparatorLine(lines[i + 1])
    ) {
      const headers = splitTableRow(trimmed);
      i += 2; // skip header + separator
      const rows = [];
      while (i < lines.length) {
        const rowTrimmed = lines[i].trim();
        if (!rowTrimmed || !rowTrimmed.includes('|')) break;
        const cells = splitTableRow(rowTrimmed);
        if (cells.length > 0) {
          rows.push(cells);
        }
        i++;
      }
      if (headers.length > 0 && rows.length > 0) {
        blocks.push({
          type: 'table',
          headers,
          rows,
        });
      }
      continue;
    }

    // Bullet List (- ... or * ..., supporting indented sub-bullets)
    if (/^\s*[-*+]\s+/.test(rawLine)) {
      const items = [];
      while (i < lines.length) {
        const currRaw = lines[i];
        const currTrimmed = currRaw.trim();
        if (!currTrimmed) {
          // Cho phép dòng trống giữa các nhóm bullet cùng danh sách nếu dòng kế tiếp cũng là bullet
          if (i + 1 < lines.length && /^\s*[-*+]\s+/.test(lines[i + 1])) {
            i++;
            continue;
          }
          break;
        }
        const bulletMatch = currRaw.match(/^(\s*)[-*+]\s+(.+)$/);
        if (!bulletMatch) break;

        const indent = bulletMatch[1].length;
        const itemText = bulletMatch[2].trim();

        if (indent >= 2 && items.length > 0) {
          const parent = items[items.length - 1];
          if (!parent.subitems) parent.subitems = [];
          parent.subitems.push(itemText);
        } else {
          items.push({ text: itemText });
        }
        i++;
      }

      if (items.length > 0) {
        const hasSubitems = items.some((it) => it.subitems && it.subitems.length > 0);
        if (hasSubitems) {
          blocks.push({
            type: 'nested-bullets',
            items,
          });
        } else {
          blocks.push({
            type: 'bullets',
            items: items.map((it) => it.text),
          });
        }
      }
      continue;
    }

    // Standard Paragraph (group consecutive non-special lines)
    const paraLines = [];
    while (i < lines.length) {
      const currRaw = lines[i];
      const currTrimmed = currRaw.trim();
      if (
        !currTrimmed ||
        /^(?:-{3,}|\*{3,}|_{3,})$/.test(currTrimmed) ||
        /^##+\s+/.test(currTrimmed) ||
        currTrimmed.startsWith('>') ||
        /^\s*[-*+]\s+/.test(currRaw) ||
        (currTrimmed.includes('|') &&
          i + 1 < lines.length &&
          isTableSeparatorLine(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(currTrimmed);
      i++;
    }

    if (paraLines.length > 0) {
      blocks.push({
        type: 'paragraph',
        text: paraLines.join('\n'),
      });
    }
  }

  // Tự động chèn thẻ sản phẩm liên quan từ cột MaSanPhamLienQuan ngay cuối bài viết
  if (relatedRefs.length > 0) {
    for (const ref of relatedRefs.slice(0, 3)) {
      const isSku = /^hbb-\d+$/i.test(ref);
      blocks.push({
        type: 'product-embed',
        sku: isSku ? ref.toUpperCase() : '',
        fallbackSlug: isSku ? '' : ref,
        label: 'Sản phẩm gợi ý trong bài viết',
        reason:
          'Xem chi tiết thông số kỹ thuật, giá bán cập nhật mới nhất và lựa chọn gian hàng chính hãng uy tín tại Hào Ba Bánh Shop.',
      });
    }
  }

  return blocks;
}

/**
 * Parse file CSV Blog (từ Google Sheets xuất bản hoặc file đính kèm) thành danh sách BlogPost chuẩn SEO.
 * Hỗ trợ các cột: TieuDe, Slug, MoTaNgan, AnhBia, NoiDung, MaSanPhamLienQuan, NgayDang (và cột tùy chọn DanhMuc, TacGia).
 */
export function parseBlogSheetCsv(csvText) {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length < 2) return [];

  const headers = matrix[0].map(normalizeHeaderKey);
  const findCol = (...candidates) => {
    for (const candidate of candidates) {
      const exactIdx = headers.findIndex((h) => h === candidate);
      if (exactIdx >= 0) return exactIdx;
    }
    return headers.findIndex((h) => candidates.some((c) => h.includes(c)));
  };

  const colTitle = findCol('tieude', 'title', 'tenbaiviet', 'ten');
  const colSlug = findCol('slug', 'duongdan', 'url');
  const colExcerpt = findCol('motangan', 'mota', 'tomtat', 'excerpt', 'description');
  const colCover = findCol(
    'anhbia',
    'hinhbia',
    'linkanhbia',
    'anhdaidien',
    'hinhanh',
    'linkanh',
    'urlanh',
    'thumbnail',
    'thumb',
    'cover',
    'image',
    'anh',
  );
  const colContent = findCol('noidung', 'content', 'baiviet', 'body');
  const colRelated = findCol(
    'masanphamlienquan',
    'sanphamlienquan',
    'linksanpham',
    'related',
    'sku',
  );
  const colDate = findCol('ngaydang', 'ngay', 'date', 'published');
  const colCategory = findCol('chuyenmuc', 'danhmuc', 'category');
  const colAuthor = findCol('tacgia', 'author');

  // Kiểm tra chắc chắn đây là bảng Blog (có ít nhất tiêu đề và nội dung)
  if (colTitle < 0 || colContent < 0) return [];

  const posts = [];
  const usedSlugs = new Set();

  for (let i = 1; i < matrix.length; i++) {
    const row = matrix[i];
    if (!row || row.length < 2) continue;

    const title = (row[colTitle] || '').trim();
    const rawContent = (row[colContent] || '').trim();
    if (!title || !rawContent) continue;

    const rawSlug = colSlug >= 0 ? (row[colSlug] || '').trim() : '';
    let slug = normalizeSlugParam(rawSlug) || createSlug(title, 70);
    if (!slug) continue;
    if (usedSlugs.has(slug)) {
      slug = `${slug}-${i}`;
    }
    usedSlugs.add(slug);

    const rawExcerpt = colExcerpt >= 0 ? (row[colExcerpt] || '').trim() : '';
    const excerpt =
      rawExcerpt ||
      rawContent
        .replace(/[#>*|`_-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 180);

    const rawCover = colCover >= 0 ? (row[colCover] || '').trim() : '';
    const coverCandidates = normalizeCoverImageCandidates(rawCover);
    const coverImage = coverCandidates[0] || DEFAULT_BLOG_COVER_IMAGE;

    const rawRelated = colRelated >= 0 ? (row[colRelated] || '').trim() : '';
    const relatedRefs = extractRelatedProductRefs(rawRelated);

    const rawDate = colDate >= 0 ? (row[colDate] || '').trim() : '';
    const { iso: publishedDate, label: publishedDateLabel } = formatVietnameseDate(rawDate);

    const category =
      (colCategory >= 0 ? (row[colCategory] || '').trim() : '') || DEFAULT_BLOG_CATEGORY;
    const author =
      (colAuthor >= 0 ? (row[colAuthor] || '').trim() : '') || DEFAULT_BLOG_AUTHOR;

    const blocks = parseMarkdownToBlocks(rawContent, relatedRefs);
    const seoTitle =
      title.length <= 58
        ? `${title} | Hào Ba Bánh Shop`
        : `${title.slice(0, 58).trim()} | Hào Ba Bánh Shop`;

    const relatedCategorySlug = slugifyCategory(category) || DEFAULT_RELATED_CATEGORY_SLUG;
    const relatedCategoryName = category || DEFAULT_RELATED_CATEGORY_NAME;

    posts.push({
      _rowIndex: i,
      slug,
      title,
      seoTitle,
      metaDescription: excerpt.slice(0, 160),
      excerpt,
      coverImage,
      coverCandidates,
      rawCoverImage: rawCover || undefined,
      fallbackCoverImage: DEFAULT_BLOG_COVER_IMAGE,
      coverAlt: title,
      category,
      publishedDate,
      publishedDateLabel,
      readTimeLabel: estimateReadTimeLabel(rawContent),
      author,
      relatedCategorySlug,
      relatedCategoryName,
      relatedProductSkus: relatedRefs,
      rawMarkdown: rawContent,
      blocks,
      source: 'sheet',
    });
  }

  // Sắp xếp bài mới nhất lên đầu theo ngày đăng (YYYY-MM-DD), cùng ngày thì ưu tiên dòng mới thêm ở dưới lên đầu
  const sortedPosts = sortBlogPostsByPublishDate(posts);
  return sortedPosts.map(({ _rowIndex, ...post }) => post);
}

/**
 * Gộp danh sách bài viết từ Google Sheet (ưu tiên hiển thị trước) với bài viết mặc định,
 * lọc trùng theo slug chuẩn hóa và sắp xếp theo NgayDang mới nhất lên trên cùng.
 */
export function mergeBlogPosts(sheetPosts, fallbackPosts) {
  const merged = [];
  const seen = new Set();

  for (const post of [...(sheetPosts || []), ...(fallbackPosts || [])]) {
    if (!post || !post.slug) continue;
    const key = normalizeSlugParam(post.slug);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push(post);
  }

  return sortBlogPostsByPublishDate(merged);
}

export function findBlogPostBySlugInList(posts, rawSlug) {
  const normalized = normalizeSlugParam(rawSlug);
  if (!normalized || !Array.isArray(posts)) return null;
  return posts.find((post) => normalizeSlugParam(post.slug) === normalized) || null;
}

/**
 * Tiện ích dùng chung (Client + SSR/API) làm sạch văn bản hiển thị cho 2 trường:
 * - "Tên Sản Phẩm" (field: 'title')
 * - "Mô tả" (field: 'description')
 *
 * Nguyên tắc an toàn:
 * - Chỉ xử lý chuỗi text được truyền vào, không đụng tới link, hình ảnh, giá bán, lượt bán, danh mục.
 * - Bảo toàn tên hãng sản xuất, thông số kỹ thuật, link kiểm tra bảo hành chính hãng (vd: checkcoverage.apple.com)
 *   và các câu mô tả tính năng thiết bị (vd: "máy không hỗ trợ Zalo").
 */

export const DEFAULT_PRODUCT_DESCRIPTION_FALLBACK =
  'Vui lòng xem thông số chi tiết và chính sách bảo hành tại trang sản phẩm của nhà bán.';

const OFFICIAL_BRAND_WHITELIST = new Set([
  'apple',
  'samsung',
  'xiaomi',
  'redmi',
  'poco',
  'vinfast',
  'osaka',
  'oppo',
  'vivo',
  'realme',
  'honor',
  'huawei',
  'nokia',
  'sony',
  'lg',
  'asus',
  'acer',
  'dell',
  'hp',
  'lenovo',
  'msi',
  'intel',
  'amd',
  'nvidia',
  'logitech',
  'anker',
  'baseus',
  'ugreen',
  'philips',
  'panasonic',
  'bosch',
  'sunhouse',
  'elmich',
  'lock&lock',
  'jbl',
  'canon',
  'nikon',
  'ado',
  'g-force',
  'hakimi',
  'asama',
  'thống nhất',
  'hãng',
  'nhà sản xuất',
  'toàn quốc',
  'trung tâm bảo hành',
  'việt nam',
]);

// 2a. Sàn TMĐT & thuật ngữ của sàn (không phân biệt hoa/thường)
const MARKETPLACE_TERMS_PATTERN =
  /(?:shopee\s*pay|shopeepay|spay\s*later|spaylater|shopee\s*mall|shopee\s*express|shopee\s*voucher|shopee\s*xu|shopee\s*live|shopee\s*video|shipp?er\s*shopee|chính\s*sách\s*shopee|shopee|(?<![\p{L}\p{N}])spx(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])lazada(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])tiki(?![\p{L}\p{N}])|tiktok\s*shop|(?<![\p{L}\p{N}])sendo(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])sàn\s*s(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])sàn\s*cam(?![\p{L}\p{N}]))/iu;

const MARKETPLACE_TERMS_GLOBAL = new RegExp(MARKETPLACE_TERMS_PATTERN.source, 'giu');

// 2a (tt). Câu hướng dẫn thao tác của sàn
const PLATFORM_INSTRUCTION_PATTERN =
  /(?:cod\s*đã\s*được\s*kích\s*hoạt|xác\s*nhận\s*biên\s*nhận|bật\s*thông\s*báo\s*của\s*shopee|đồng\s*kiểm\s*\(\s*do\s*shopee\s*quyết\s*định\s*\)|áp\s*mã\s*shopee\s*voucher|nhập\s*mã\s*freeship\s*của\s*shopee|theo\s*quy\s*định\s*(?:trên|của)\s*sàn|(?<![\p{L}\p{N}])inb\s*shop(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])inbox\s*shop(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])follow\s*shop(?![\p{L}\p{N}])|nhấn\s*["“”']?theo\s*dõi["“”']?\s*(?:cửa\s*hàng|shop))/iu;

const PLATFORM_CTA_INLINE_GLOBAL =
  /(?:(?<![\p{L}\p{N}])inb\s*shop(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])inbox\s*shop(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])follow\s*shop(?![\p{L}\p{N}])|cod\s*đã\s*được\s*kích\s*hoạt|xác\s*nhận\s*biên\s*nhận|áp\s*mã\s*shopee\s*voucher)/giu;

// 2b. Danh sách tên shop cụ thể (không phân biệt hoa/thường)
const NAMED_COMPETITOR_SHOPS_PATTERN =
  /(?:fpt\s*shop|fptshop|gongonshop|(?<![\p{L}\p{N}])hn[\s_-]?bike(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])hk[\s_-]?bike(?![\p{L}\p{N}])|kimlong[\s_-]?biker?(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])bin\s*shop(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])binshop(?![\p{L}\p{N}])|kl\s*computer(?:\s*technology)?|mivietnam\s*store|arsc\s*store|arscstore|adlap\s*store|(?<![\p{L}\p{N}])ht\s*store(?![\p{L}\p{N}])|mobell\s*store|runtong\s*shop|xe\s*mạnh\s*cường|phong\s*vũ)/iu;

const NAMED_COMPETITOR_SHOPS_GLOBAL = new RegExp(
  NAMED_COMPETITOR_SHOPS_PATTERN.source,
  'giu',
);

// 2b (tt). Mẫu nhận diện chung cho tiêu đề / câu giới thiệu / chính sách chứa tên shop riêng
const GENERIC_SHOP_HEADING_OR_SENTENCE_PATTERNS = [
  /chính\s*sách\s*bảo\s*hành[^\n.!?]{0,80}\btại\s+([\p{L}\p{N}][\p{L}\p{N}_-]{1,40}(?:\s+[\p{L}\p{N}_-]{1,25}){0,3})/iu,
  /bảo\s*hành\s*(?:và\s*đổi\s*trả\s*)?tại\s+(?:chi\s*nhánh|cửa\s*hàng|shop|hệ\s*thống\s*cửa\s*hàng)\b/iu,
  /bảo\s*hành\s*(?:và\s*đổi\s*trả\s*)?tại\s+([\p{L}\p{N}][\p{L}\p{N}_-]{1,35}(?:\s+[\p{L}\p{N}_-]{1,25}){0,2})/iu,
  /mua\s*hàng\s*tại\s+([\p{L}\p{N}][\p{L}\p{N}_-]{1,35}(?:\s+[\p{L}\p{N}_-]{1,25}){0,2})/iu,
  /(?:shop\s*)?xe\s*điện\s+[\p{L}\p{N}_-]{2,35}(?:\s+[\p{L}\p{N}_-]{1,20}){0,2}\s+(?:xin\s*)?giới\s*thiệu/iu,
  /[\p{L}\p{N}_-]{2,30}\s+store\s+cam\s*(?:kết|đoan)/iu,
  /chào\s*mừng[^\n.!?]{0,45}đến\s*với\s*(?:cửa\s*hàng|shop|gian\s*hàng)/iu,
  /khách\s*hàng\s*của\s+([\p{L}\p{N}][\p{L}\p{N}_-]{1,35}(?:\s+[\p{L}\p{N}_-]{1,25}){0,2})/iu,
];

// 2b (tt). Thông tin liên hệ shop gốc (giữ nguyên câu mô tả tính năng thiết bị kiểu "máy không hỗ trợ Zalo")
const SHOP_CONTACT_LINE_PATTERN =
  /(?:(?<![\p{L}\p{N}])(?:sđt|sdt|hotline)\s*[:\-–.]?\s*(?:\+?84|0|\d{3,4})|(?<![\p{L}\p{N}])(?:sđt|sdt|hotline)\s*[:\-–]|add\s*zalo|kết\s*bạn\s*zalo|nhắn\s*(?:tin\s*)?zalo|liên\s*hệ\s*(?:qua\s*)?zalo|(?:ib|inbox)\s*zalo|zalo\s*(?:tư\s*vấn|hỗ\s*trợ|shop|cửa\s*hàng)?\s*[:\-–]\s*(?:\+?84|0)\d{6,}|zalo\s+(?:\+?84|0)\d{8,})/iu;

// 2c. Rác dịch máy kiểu Trung Quốc
const MACHINE_TRANSLATION_JUNK_PATTERN =
  /(?:trung\s*quốc\s*đại\s*lục|nhận\s*được\s*kho\s*báu|tất\s*cả\s*các\s*nàng\s*tiên|chàng\s*trai\s*đẹp\s*trai|khen\s*ngợi\s*năm\s*sao)/iu;

// 2c. Hashtag (#trendingshopee, #FPTShop, #xedienhnbike, #24, kể cả hashtag dính liền hoặc ##)
const HASHTAG_GLOBAL = /#+[\p{L}\p{N}_-]+/gu;

// 2c. Lỗi mã hóa font (mojibake) — cẩn trọng KHÔNG xóa chữ "Ã" tiếng Việt hợp lệ trong MÃ, HÃNG, ĐÃ, BÃO...
function cleanMojibake(text) {
  return (
    String(text || '')
      // Broken 4-byte UTF-8 emoji sequences starting with "ð" (U+00F0, never used in Vietnamese — Vietnamese uses "đ" U+0111)
      .replace(/ð(?:Ÿ[^\s]{0,6}|[^\s\p{L}\p{N}]{0,4})?/gu, ' ')
      // Broken UTF-8 punctuation / symbols starting with "â€", "âœ", "âš", "â­", "âž", "â˜", "â–", "â—"
      .replace(
        /â(?:€[^\s\p{L}\p{N}]{0,3}|€[a-zA-Z]?|œ[^\s]{0,3}|š[^\s]{0,3}|­[^\s]{0,3}|ž[^\s]{0,3}|˜[^\s]{0,3}|–[^\s]{0,3}|—[^\s]{0,3})/gu,
        ' ',
      )
      // Broken UTF-8 emoji variation selector "ï¸" (U+FE0F)
      .replace(/ï¸[^\s\p{L}\p{N}]?/gu, ' ')
      // Broken UTF-8 sequences starting with "Ã" followed by Latin-1/Windows-1252 mojibake symbol/non-ASCII char
      .replace(
        /Ã[\u0080-\u00BF\u0152\u0153\u0160\u0161\u0178\u017D\u017E\u0192\u02C6\u02DC\u2013-\u2026\u2030\u2039\u203A\u20AC\u2122]/g,
        ' ',
      )
      // Standalone isolated "Ã" (not attached to Vietnamese letters like MÃ, ĐÃ, HÃNG)
      .replace(/(?:^|(?<=[\s,.;:!?()[\]{}|–—-]))Ã(?=$|[\s,.;:!?()[\]{}|–—-])/g, ' ')
      // Broken UTF-8 NBSP ("Â ") and Unicode replacement char
      .replace(/Â(?=\s|$|[,.;:!?])/g, ' ')
      .replace(/\uFFFD+/g, ' ')
  );
}

/**
 * Bảo vệ tạm thời các URL hợp lệ (vd: https://checkcoverage.apple.com/vn/en/)
 * để không bị cắt câu hay xóa nhầm dấu chấm/dấu hai chấm trong quá trình làm sạch.
 */
function protectMarkdownImages(text) {
  const images = [];
  const protectedText = text.replace(
    /!\[([^\]\r\n]*)\]\(\s*(https?:\/\/[^\s)<>"]+)\s*\)/gi,
    (_, rawAlt, rawUrl) => {
      const alt = String(rawAlt || '').trim();
      const url = String(rawUrl || '').trim();
      const token = `__MD_IMG_TOKEN_${images.length}__`;
      images.push(`![${alt}](${url})`);
      return `\n\n${token}\n\n`;
    },
  );
  return { protectedText, images };
}

function restoreMarkdownImages(text, images) {
  if (!images.length) return text;
  return text.replace(/__MD_IMG_TOKEN_(\d+)__/g, (_, indexStr) => {
    const idx = Number(indexStr);
    return Number.isInteger(idx) && images[idx] ? images[idx] : '';
  });
}

function protectMarkdownLinks(text) {
  const links = [];
  const protectedText = text.replace(
    /(?<!!)\[([^\]\r\n]+)\]\(\s*(https?:\/\/[^\s)<>"]+)\s*\)/gi,
    (_, label, rawUrl) => {
      const token = `__MD_LINK_TOKEN_${links.length}__`;
      links.push(`[${String(label).trim()}](${String(rawUrl).trim()})`);
      return token;
    },
  );
  return { protectedText, links };
}

function restoreMarkdownLinks(text, links) {
  if (!links.length) return text;
  return text.replace(/__MD_LINK_TOKEN_(\d+)__/g, (_, indexStr) => {
    const idx = Number(indexStr);
    return Number.isInteger(idx) && links[idx] ? links[idx] : '';
  });
}

function protectUrls(text) {
  const urls = [];
  const protectedText = text.replace(/https?:\/\/[^\s<>"{}|\\^`[\]]+/gi, (match) => {
    const token = `__URL_TOKEN_${urls.length}__`;
    urls.push(match);
    return token;
  });
  return { protectedText, urls };
}

function restoreUrls(text, urls) {
  if (!urls.length) return text;
  return text.replace(/__URL_TOKEN_(\d+)__/g, (_, indexStr) => {
    const idx = Number(indexStr);
    return Number.isInteger(idx) && urls[idx] ? urls[idx] : '';
  });
}

function stripOuterWrappingQuotes(text) {
  const trimmed = String(text || '').trim();
  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
    const inner = trimmed.slice(1, -1);
    if (!inner.includes('"')) {
      return inner.trim();
    }
  }
  return trimmed;
}

function isOfficialEntityPhrase(capturedPhrase) {
  const normalized = String(capturedPhrase || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  if (!normalized) return false;
  if (normalized.includes('__url_token_')) return true;
  if (OFFICIAL_BRAND_WHITELIST.has(normalized)) return true;
  for (const allowed of OFFICIAL_BRAND_WHITELIST) {
    if (normalized.startsWith(`${allowed} `) || normalized === allowed) {
      return true;
    }
  }
  return false;
}

function matchesGenericShopPattern(segment) {
  for (const pattern of GENERIC_SHOP_HEADING_OR_SENTENCE_PATTERNS) {
    const match = segment.match(pattern);
    if (!match) continue;
    // Nếu regex bắt được tên thực thể ở group 1, kiểm tra xem đó có phải hãng chính hãng không
    if (match[1] && isOfficialEntityPhrase(match[1])) {
      continue;
    }
    return true;
  }
  return false;
}

function isDeviceFeatureZaloSentence(segment) {
  const lower = segment.toLowerCase();
  if (!lower.includes('zalo')) return false;
  // Các câu mô tả tính năng thiết bị (vd: "máy không hỗ trợ Zalo", "Facebook, Zalo, TikTok")
  if (
    /(?:không|ko|k)\s*hỗ\s*trợ\s*zalo|hỗ\s*trợ\s*(?:ứng\s*dụng|app|nghe\s*gọi|nhắn\s*tin|facebook|youtube)[^\n.!?]{0,35}zalo|(?:facebook|youtube|tiktok|messenger|lướt\s*web|xem\s*phim)[^\n.!?]{0,30}zalo|zalo[^\n.!?]{0,25}(?:facebook|youtube|tiktok|messenger)/i.test(
      segment,
    )
  ) {
    return true;
  }
  return false;
}

function shouldDropSegment(segment) {
  if (!segment || !segment.trim()) return true;

  if (MARKETPLACE_TERMS_PATTERN.test(segment)) return true;
  if (PLATFORM_INSTRUCTION_PATTERN.test(segment)) return true;
  if (NAMED_COMPETITOR_SHOPS_PATTERN.test(segment)) return true;
  if (MACHINE_TRANSLATION_JUNK_PATTERN.test(segment)) return true;
  if (matchesGenericShopPattern(segment)) return true;

  if (!isDeviceFeatureZaloSentence(segment) && SHOP_CONTACT_LINE_PATTERN.test(segment)) {
    return true;
  }

  return false;
}

/**
 * Tách 1 dòng văn bản thành các câu mà không cắt nhầm số thập phân (11.5", 3.00-10),
 * danh sách đánh số (1. Hoàn toàn...), viết tắt (TP.HCM, v.v.) hay URL token.
 */
function splitLineIntoSentences(line) {
  const sentences = [];
  let start = 0;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch !== '.' && ch !== '!' && ch !== '?') continue;

    // Gộp dấu chấm câu liên tiếp (vd: "...", "!!")
    let end = i;
    while (end + 1 < line.length && (line[end + 1] === '.' || line[end + 1] === '!' || line[end + 1] === '?')) {
      end++;
    }

    const prevChar = i > 0 ? line[i - 1] : '';
    const nextChar = end + 1 < line.length ? line[end + 1] : '';

    // Không tách số thập phân (vd: 11.5, 3.00)
    if (ch === '.' && /\d/.test(prevChar) && /\d/.test(nextChar)) {
      i = end;
      continue;
    }

    // Không tách viết tắt phổ biến: TP.HCM, v.v., Q.12, P.10
    if (ch === '.') {
      const beforeSlice = line.slice(Math.max(0, i - 6), i);
      const afterSlice = line.slice(end + 1, end + 6);
      if (/(?:^|\s)(?:tp|q|p|v)$/i.test(beforeSlice) && /^[A-Za-zÀ-ỹ0-9]/.test(afterSlice)) {
        i = end;
        continue;
      }
      // Không tách mục đánh số đầu dòng: "1. Hoàn toàn..." hoặc "10. Lưu ý..."
      const prefixFromStart = line.slice(start, i).trim();
      if (/^\d{1,2}$/.test(prefixFromStart)) {
        i = end;
        continue;
      }
    }

    // Tách câu nếu sau dấu chấm câu là khoảng trắng, cuối dòng, hoặc chữ hoa bắt đầu câu mới (vd: "Shopee.Khi hàng...")
    const isBoundary =
      end === line.length - 1 ||
      /\s/.test(nextChar) ||
      /\p{Lu}/u.test(nextChar);

    if (isBoundary) {
      const piece = line.slice(start, end + 1).trim();
      if (piece) sentences.push(piece);
      start = end + 1;
      while (start < line.length && /\s/.test(line[start])) {
        start++;
      }
      i = start - 1;
    } else {
      i = end;
    }
  }

  const remainder = line.slice(start).trim();
  if (remainder) sentences.push(remainder);
  return sentences;
}

function cleanLinePunctuationAndSpaces(line, isTitle = false) {
  let result = String(line || '')
    .replace(/[ \t]+/g, ' ')
    // Xóa cặp ngoặc rỗng còn sót lại sau khi loại bỏ chữ bên trong
    .replace(/\(\s*[,;:\-|–—/]*\s*\)/g, ' ')
    .replace(/\[\s*[,;:\-|–—/]*\s*\]/g, ' ')
    .replace(/【\s*[,;:\-|–—/]*\s*】/g, ' ')
    // Sửa cụm dấu câu dính liền bị treo (vd: ", .", ": -", "; .")
    .replace(/\s*,\s*\./g, '.')
    .replace(/\s*;\s*\./g, '.')
    .replace(/\s*:\s*[-–—]+\s*(?=$|[,.;!?])/g, '')
    .replace(/\s*:\s*[-–—]+\s+/g, ': ')
    .replace(/\s*,\s*,+/g, ',')
    .replace(/\s*\|\s*\|+/g, ' | ')
    .replace(/\s*[-–—]\s*[-–—]+\s*(?=[\p{L}\p{N}])/gu, ' - ')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();

  if (isTitle) {
    result = result
      .replace(/^[\s,.;:|/\\–—\-+•*]+/g, '')
      .replace(/[\s,.;:|/\\–—\-+•*]+$/g, '')
      .replace(/\s*[|–—-]\s*$/g, '')
      .replace(/^\s*[|–—-]\s*/g, '')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();
  } else {
    // Bỏ dấu câu treo ở đầu dòng nhưng giữ nguyên ký hiệu gạch đầu dòng (-, +, *, •) nếu sau đó có chữ thật
    result = result
      .replace(/^[,.;:|/\\]+\s*/g, '')
      .replace(/[,;:|/\\–—-]+\s*$/g, '')
      .replace(/^\s*[-–—+•*]+\s*$/g, '')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();
  }

  return result;
}

function sanitizeTitleText(rawText) {
  const { protectedText, urls } = protectUrls(String(rawText || ''));
  let text = cleanMojibake(protectedText)
    .replace(/[\r\n]+/g, ' ')
    .replace(HASHTAG_GLOBAL, ' ');

  // Loại bỏ các thẻ trong ngoặc [...] / (...) / 【...】 chứa tên sàn, tên shop hoặc CTA sàn
  text = text
    .replace(/\[[^\]]{1,120}\]/g, (seg) => (shouldDropSegment(seg) ? ' ' : seg))
    .replace(/\([^)]{1,120}\)/g, (seg) => (shouldDropSegment(seg) ? ' ' : seg))
    .replace(/【[^】]{1,120}】/g, (seg) => (shouldDropSegment(seg) ? ' ' : seg));

  // Xóa tên sàn, CTA sàn, tên shop cụ thể và câu rác dịch máy nếu xuất hiện trong tên sản phẩm
  text = text
    .replace(
      new RegExp(`(?:tại|của|by|từ)?\\s*${NAMED_COMPETITOR_SHOPS_PATTERN.source}`, 'giu'),
      ' ',
    )
    .replace(MARKETPLACE_TERMS_GLOBAL, ' ')
    .replace(PLATFORM_CTA_INLINE_GLOBAL, ' ')
    .replace(new RegExp(MACHINE_TRANSLATION_JUNK_PATTERN.source, 'giu'), ' ');

  const polished = cleanLinePunctuationAndSpaces(text, true);
  return restoreUrls(polished, urls);
}

function sanitizeDescriptionText(rawText, { useFallbackIfEmpty = true, minDescriptionLength = 20 } = {}) {
  const input = stripOuterWrappingQuotes(String(rawText || ''));
  if (!input.trim()) {
    return useFallbackIfEmpty ? DEFAULT_PRODUCT_DESCRIPTION_FALLBACK : '';
  }

  const normalizedInput = input.replace(/\r\n?/g, '\n');
  const { protectedText: imgProtected, images } = protectMarkdownImages(normalizedInput);
  const { protectedText: linkProtected, links } = protectMarkdownLinks(imgProtected);
  const { protectedText, urls } = protectUrls(linkProtected);
  const rawLines = cleanMojibake(protectedText).split('\n');
  const cleanedLines = [];
  let preservedImageCount = 0;

  for (const rawLine of rawLines) {
    // Giữ ranh giới đoạn văn (dòng trống sẽ được gom tối đa 1 dòng trống ở bước cuối)
    if (!rawLine.trim()) {
      cleanedLines.push('');
      continue;
    }

    const trimmedRawLine = rawLine.trim();
    // Giữ nguyên tuyệt đối token hình ảnh Markdown theo đúng thứ tự gốc
    if (/^__MD_IMG_TOKEN_\d+__$/.test(trimmedRawLine)) {
      cleanedLines.push(restoreMarkdownImages(trimmedRawLine, images));
      preservedImageCount += 1;
      continue;
    }

    // Xóa hashtag trên dòng trước khi kiểm tra
    const lineWithoutTags = rawLine.replace(HASHTAG_GLOBAL, ' ').trim();
    if (!lineWithoutTags) continue;

    // Bỏ qua các dòng kẻ trang trí thuần túy quá dài (vd: "----------", "==+++++==")
    if (/^[\s\-=_*~+#|•♻️✅⚡️🎁📌🔒🎥💬💖👉🔥🍒⛔🔹🔸]+$/u.test(lineWithoutTags)) {
      continue;
    }

    // Kiểm tra xem bản thân cả dòng có phải dòng tiêu đề chính sách/giới thiệu shop hoặc liên hệ shop không
    const isWholeLineHeadingOrContact =
      matchesGenericShopPattern(lineWithoutTags) ||
      (!isDeviceFeatureZaloSentence(lineWithoutTags) &&
        SHOP_CONTACT_LINE_PATTERN.test(lineWithoutTags) &&
        splitLineIntoSentences(lineWithoutTags).length <= 1);

    if (isWholeLineHeadingOrContact) {
      continue;
    }

    // Tách theo câu để nếu cụm tên shop / tên sàn nằm trong 1 câu dài thì xóa trọn câu đó
    const sentences = splitLineIntoSentences(lineWithoutTags);
    const keptSentences = [];

    for (const sentence of sentences) {
      if (shouldDropSegment(sentence)) {
        continue;
      }
      keptSentences.push(sentence);
    }

    if (keptSentences.length === 0) {
      continue;
    }

    const polished = cleanLinePunctuationAndSpaces(keptSentences.join(' '), false);
    const restoredUrls = restoreUrls(polished, urls);
    const restoredLinks = restoreMarkdownLinks(restoredUrls, links);
    const restored = restoreMarkdownImages(restoredLinks, images);

    // Chỉ giữ dòng có ít nhất 1 chữ cái hoặc chữ số
    if (restored && /[\p{L}\p{N}]/u.test(restored)) {
      cleanedLines.push(restored);
    }
  }

  // Gom các dòng trống liên tiếp (tối đa 1 dòng trống) và bỏ dòng trống đầu/cuối
  const collapsed = cleanedLines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  // Kiểm tra độ dài có nghĩa sau khi làm sạch (tính cả ảnh Markdown đã bảo toàn)
  const meaningfulChars = collapsed.replace(/[^\p{L}\p{N}]/gu, '').length;
  if ((!collapsed || meaningfulChars < minDescriptionLength) && preservedImageCount === 0) {
    return useFallbackIfEmpty ? DEFAULT_PRODUCT_DESCRIPTION_FALLBACK : '';
  }

  return collapsed;
}

/**
 * Làm sạch văn bản hiển thị cho "Tên Sản Phẩm" hoặc "Mô tả".
 *
 * @param {string | null | undefined} rawText
 * @param {{ field?: 'title' | 'description'; useFallbackIfEmpty?: boolean; minDescriptionLength?: number }} [options]
 * @returns {string}
 */
export function sanitizeProductText(rawText, options = {}) {
  const field = options.field === 'title' ? 'title' : 'description';

  if (field === 'title') {
    return sanitizeTitleText(rawText);
  }

  return sanitizeDescriptionText(rawText, {
    useFallbackIfEmpty:
      options.useFallbackIfEmpty !== undefined ? options.useFallbackIfEmpty : true,
    minDescriptionLength:
      typeof options.minDescriptionLength === 'number' ? options.minDescriptionLength : 20,
  });
}

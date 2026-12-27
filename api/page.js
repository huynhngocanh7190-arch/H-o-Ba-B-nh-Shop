import fs from 'node:fs/promises';
import path from 'node:path';
import {
  CONTACT_DETAILS,
  DEFAULT_OG_IMAGE_PATH,
  DEFAULT_ORIGIN,
  SITE_NAME,
  buildOrganizationJsonLd,
  escapeHtml,
  getOriginFromReq,
} from './_lib/catalog.js';

async function loadShellHtml(origin) {
  const candidates = [
    path.join(process.cwd(), 'dist', 'index.html'),
    path.resolve(import.meta.dirname, '..', '..', 'dist', 'index.html'),
  ];

  for (const filePath of candidates) {
    try {
      const html = await fs.readFile(filePath, 'utf8');
      if (html && html.includes('id="root"')) {
        return html;
      }
    } catch {
      // Try next candidate
    }
  }

  try {
    const resp = await fetch(`${origin}/index.html`, {
      signal: AbortSignal.timeout(4000),
    });
    if (resp.ok) {
      const html = await resp.text();
      if (html && html.includes('id="root"')) {
        return html;
      }
    }
  } catch {
    // Fallback below
  }

  return `<!doctype html>
<html lang="vi">
  <head>
    <!-- Google tag (gtag.js) -->
    <script async src="https://www.googletagmanager.com/gtag/js?id=GTM-PV64H63J"></script>
    <script>
      window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);}
      gtag('js', new Date());

      gtag('config', 'GTM-PV64H63J');
    </script>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(SITE_NAME)}</title>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;
}

function getPageDefinition(pageKey, origin) {
  const cleanOrigin = origin.replace(/\/$/, '');
  const orgSchema = buildOrganizationJsonLd(cleanOrigin);

  const footerNav = `<nav aria-label="Liên kết chính sách" style="margin-top:24px;padding-top:16px;border-top:1px solid #e4e4e7">
        <a href="/">Trang chủ</a> ·
        <a href="/gioi-thieu">Giới thiệu</a> ·
        <a href="/lien-he">Liên hệ</a> ·
        <a href="/chinh-sach-tra-hang-hoan-tien">Chính sách trả hàng &amp; hoàn tiền</a> ·
        <a href="/chinh-sach-bao-mat">Chính sách bảo mật</a>
      </nav>`;

  switch (pageKey) {
    case 'lien-he':
      return {
        path: '/lien-he',
        breadcrumbName: 'Liên hệ',
        title: `Liên hệ ${SITE_NAME} | SĐT & Zalo ${CONTACT_DETAILS.phoneDisplay}`,
        description: `Thông tin liên hệ ${SITE_NAME}: SĐT/Zalo ${CONTACT_DETAILS.phoneDisplay}, Email ${CONTACT_DETAILS.email}, Địa chỉ ${CONTACT_DETAILS.fullAddress}.`,
        ogType: 'website',
        schema: {
          '@context': 'https://schema.org',
          '@type': 'ContactPage',
          name: `Liên hệ ${SITE_NAME}`,
          url: `${cleanOrigin}/lien-he`,
          inLanguage: 'vi',
          mainEntity: orgSchema,
        },
        bodyHtml: `<main style="max-width:920px;margin:0 auto;padding:24px 16px;font-family:sans-serif;line-height:1.6">
      <nav aria-label="Breadcrumb"><a href="/">Trang chủ</a> / <span>Liên hệ</span></nav>
      <h1>Liên hệ ${escapeHtml(SITE_NAME)}</h1>
      <p>Hỗ trợ tư vấn sản phẩm, kiểm tra link mua hàng chính hãng và hướng dẫn chính sách trả hàng hoàn tiền 15 ngày.</p>
      <ul>
        <li><strong>Số điện thoại:</strong> <a href="tel:0932574379">${escapeHtml(CONTACT_DETAILS.phoneDisplay)}</a></li>
        <li><strong>Zalo:</strong> <a href="${escapeHtml(CONTACT_DETAILS.zaloUrl)}">${escapeHtml(CONTACT_DETAILS.zaloDisplay)}</a></li>
        <li><strong>Email:</strong> <a href="mailto:${escapeHtml(CONTACT_DETAILS.email)}">${escapeHtml(CONTACT_DETAILS.email)}</a></li>
        <li><strong>Địa chỉ:</strong> ${escapeHtml(CONTACT_DETAILS.fullAddress)}</li>
        <li><strong>Giờ làm việc:</strong> ${escapeHtml(CONTACT_DETAILS.workingHours)}</li>
      </ul>
      ${footerNav}
    </main>`,
      };

    case 'chinh-sach-tra-hang-hoan-tien':
      return {
        path: '/chinh-sach-tra-hang-hoan-tien',
        breadcrumbName: 'Chính sách trả hàng & hoàn tiền',
        title: `Chính sách Trả hàng & Hoàn tiền | ${SITE_NAME}`,
        description:
          'Cẩm nang Trả hàng và Hoàn tiền trong 15 ngày: điều kiện đổi ý, quy trình quay video mở hộp, miễn phí vận chuyển trả hàng và thời gian nhận lại tiền.',
        ogType: 'article',
        schema: {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: `Chính sách Trả hàng & Hoàn tiền | ${SITE_NAME}`,
          url: `${cleanOrigin}/chinh-sach-tra-hang-hoan-tien`,
          inLanguage: 'vi',
          publisher: orgSchema,
        },
        bodyHtml: `<main style="max-width:920px;margin:0 auto;padding:24px 16px;font-family:sans-serif;line-height:1.6">
      <nav aria-label="Breadcrumb"><a href="/">Trang chủ</a> / <span>Chính sách trả hàng &amp; hoàn tiền</span></nav>
      <h1>Chính sách Trả hàng &amp; Hoàn tiền</h1>
      <p>Mọi sản phẩm giới thiệu tại ${escapeHtml(SITE_NAME)} được đặt mua trực tiếp tại gian hàng chính hãng và áp dụng đầy đủ quyền lợi Trả hàng &amp; Hoàn tiền trong vòng 15 ngày (24 giờ với thực phẩm tươi sống/đông lạnh).</p>
      <h2>Điều kiện &amp; Quyền lợi nổi bật</h2>
      <ul>
        <li>Thời hạn yêu cầu: Trong vòng 15 ngày kể từ khi giao hàng thành công.</li>
        <li>Trường hợp hỗ trợ: Chưa nhận được hàng, thiếu hàng, bể vỡ/lỗi kỹ thuật, sai mẫu hoặc Đổi ý 15 ngày (nguyên hộp, chưa sử dụng).</li>
        <li>Cước phí trả hàng: Miễn phí 100% khi chọn đơn vị vận chuyển lấy tận nơi hoặc gửi tại bưu cục chỉ định.</li>
        <li>Thời gian hoàn tiền: 24 giờ với ví điện tử/hạn mức trả sau, 2–7 ngày làm việc với chuyển khoản ngân hàng/COD, 7–14 ngày làm việc với thẻ quốc tế.</li>
      </ul>
      <p>Cần hỗ trợ hướng dẫn gửi khiếu nại, liên hệ ${escapeHtml(SITE_NAME)} qua SĐT/Zalo ${escapeHtml(CONTACT_DETAILS.phoneDisplay)} hoặc Email ${escapeHtml(CONTACT_DETAILS.email)}.</p>
      ${footerNav}
    </main>`,
      };

    case 'chinh-sach-bao-mat':
      return {
        path: '/chinh-sach-bao-mat',
        breadcrumbName: 'Chính sách bảo mật',
        title: `Chính sách Bảo mật Thông tin | ${SITE_NAME}`,
        description: `Chính sách bảo mật dữ liệu người dùng tại ${SITE_NAME}: không yêu cầu đăng nhập, không thu thập thẻ thanh toán, minh bạch cookie đo lường và liên kết chính hãng.`,
        ogType: 'article',
        schema: {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: `Chính sách Bảo mật Thông tin | ${SITE_NAME}`,
          url: `${cleanOrigin}/chinh-sach-bao-mat`,
          inLanguage: 'vi',
          publisher: orgSchema,
        },
        bodyHtml: `<main style="max-width:920px;margin:0 auto;padding:24px 16px;font-family:sans-serif;line-height:1.6">
      <nav aria-label="Breadcrumb"><a href="/">Trang chủ</a> / <span>Chính sách bảo mật</span></nav>
      <h1>Chính sách Bảo mật Thông tin – ${escapeHtml(SITE_NAME)}</h1>
      <p>${escapeHtml(SITE_NAME)} tôn trọng tuyệt đối quyền riêng tư của khách truy cập. Website không yêu cầu tạo tài khoản, không thu thập thông tin thẻ ngân hàng hay mật khẩu thanh toán.</p>
      <h2>1. Dữ liệu chúng tôi không thu thập</h2>
      <p>Khách hàng duyệt sản phẩm và chuyển thẳng sang trang đặt hàng của nhà bán mà không cần đăng nhập trên website. Mọi thông tin giao nhận và thanh toán được bảo mật trực tiếp tại hệ thống đặt hàng chính thức.</p>
      <h2>2. Thông tin khi bạn chủ động liên hệ</h2>
      <p>Khi bạn gọi điện, nhắn Zalo (${escapeHtml(CONTACT_DETAILS.phoneDisplay)}) hoặc gửi email tới ${escapeHtml(CONTACT_DETAILS.email)}, thông tin chỉ dùng để tư vấn sản phẩm và hỗ trợ đơn hàng, không chia sẻ hay mua bán cho bên thứ ba.</p>
      <h2>3. Cookie đo lường &amp; Liên kết đối tác bán lẻ</h2>
      <p>Website sử dụng thẻ đo lường hiệu suất Google Ads (gtag.js) và liên kết đối tác chính hãng nhằm thống kê lượt nhấp sản phẩm ở dạng tổng hợp ẩn danh. Bạn có thể tắt cookie bất kỳ lúc nào trong cài đặt trình duyệt.</p>
      <h2>4. Đơn vị quản lý &amp; liên hệ bảo mật</h2>
      <p>${escapeHtml(SITE_NAME)} – Địa chỉ: ${escapeHtml(CONTACT_DETAILS.fullAddress)} – Email: ${escapeHtml(CONTACT_DETAILS.email)} – SĐT: ${escapeHtml(CONTACT_DETAILS.phoneDisplay)}.</p>
      ${footerNav}
    </main>`,
      };

    case 'gioi-thieu':
      return {
        path: '/gioi-thieu',
        breadcrumbName: 'Giới thiệu',
        title: `Giới thiệu ${SITE_NAME} & Điều khoản hoạt động`,
        description: `Tìm hiểu về ${SITE_NAME} tại Hóc Môn, TP.HCM: kênh tổng hợp xe điện ba bánh, xe đạp, mũ bảo hiểm, công nghệ và đồ ăn vặt chính hãng minh bạch giá bán.`,
        ogType: 'website',
        schema: {
          '@context': 'https://schema.org',
          '@type': 'AboutPage',
          name: `Giới thiệu ${SITE_NAME}`,
          url: `${cleanOrigin}/gioi-thieu`,
          inLanguage: 'vi',
          mainEntity: orgSchema,
        },
        bodyHtml: `<main style="max-width:920px;margin:0 auto;padding:24px 16px;font-family:sans-serif;line-height:1.6">
      <nav aria-label="Breadcrumb"><a href="/">Trang chủ</a> / <span>Giới thiệu</span></nav>
      <h1>Giới thiệu ${escapeHtml(SITE_NAME)}</h1>
      <p>${escapeHtml(SITE_NAME)} là kênh tổng hợp và giới thiệu các sản phẩm chính hãng, lượt bán cao thuộc các ngành hàng: xe điện ba bánh cho người lớn tuổi/người khuyết tật, xe đạp điện, mũ bảo hiểm, điện thoại, máy tính bàn và đồ ăn vặt.</p>
      <h2>Mô hình hoạt động minh bạch</h2>
      <p>Website chọn lọc sản phẩm từ các gian hàng chính hãng và nhà bán uy tín. Giá bán hiển thị được cập nhật theo giá niêm yết thực tế, không nâng giá và không thu thêm bất kỳ khoản phí trung gian nào từ người mua.</p>
      <h2>Thông tin vận chuyển &amp; Đổi trả</h2>
      <p>Khách hàng được áp dụng miễn phí vận chuyển toàn quốc theo chương trình ưu đãi hiện hành cùng chính sách bảo vệ trả hàng &amp; hoàn tiền trong 15 ngày.</p>
      <h2>Thông tin quản trị</h2>
      <p>Địa chỉ: ${escapeHtml(CONTACT_DETAILS.fullAddress)} | SĐT/Zalo: ${escapeHtml(CONTACT_DETAILS.phoneDisplay)} | Email: ${escapeHtml(CONTACT_DETAILS.email)}.</p>
      ${footerNav}
    </main>`,
      };

    default:
      return null;
  }
}

export default async function handler(req, res) {
  const origin = getOriginFromReq(req);
  const reqUrl = new URL(req.url || '/', origin);
  const rawPage =
    reqUrl.searchParams.get('page') ||
    reqUrl.pathname.replace(/^\/+|\/+$/g, '');

  const canonicalOrigin = DEFAULT_ORIGIN.replace(/\/$/, '');
  const pageDef = getPageDefinition(rawPage.trim().toLowerCase(), canonicalOrigin);
  const shellHtml = await loadShellHtml(origin);

  if (!pageDef) {
    let notFoundHtml = shellHtml
      .replace(/<link\s+rel="canonical"[^>]*>\s*/gi, '')
      .replace(/<title>[\s\S]*?<\/title>/i, `<title>Không tìm thấy trang | ${escapeHtml(SITE_NAME)}</title>`);
    if (/<meta\s+name="robots"[^>]*>/i.test(notFoundHtml)) {
      notFoundHtml = notFoundHtml.replace(
        /<meta\s+name="robots"[^>]*>/i,
        '<meta name="robots" content="noindex, follow" />',
      );
    } else {
      notFoundHtml = notFoundHtml.replace(
        /<\/head>/i,
        '    <meta name="robots" content="noindex, follow" />\n  </head>',
      );
    }
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.end(notFoundHtml);
    return;
  }

  const canonicalUrl = `${canonicalOrigin}${pageDef.path}`;
  const ogImageUrl = `${canonicalOrigin}${DEFAULT_OG_IMAGE_PATH}`;
  const pageJsonLd = JSON.stringify(pageDef.schema);
  const breadcrumbJsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Trang chủ',
        item: `${canonicalOrigin}/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: pageDef.breadcrumbName,
        item: canonicalUrl,
      },
    ],
  });

  const extraHeadTags = [
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:image" content="${escapeHtml(ogImageUrl)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(ogImageUrl)}" />`,
    `<script id="product-jsonld" type="application/ld+json">${pageJsonLd}</script>`,
    `<script id="breadcrumb-jsonld" type="application/ld+json">${breadcrumbJsonLd}</script>`,
  ].join('\n    ');

  let html = shellHtml
    .replace(/<link\s+rel="canonical"[^>]*>\s*/gi, '')
    .replace(/<meta\s+property="og:(?:image|url)"[^>]*>\s*/gi, '')
    .replace(/<meta\s+name="twitter:image"[^>]*>\s*/gi, '')
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(pageDef.title)}</title>`)
    .replace(
      /<meta\s+name="description"[^>]*>/i,
      `<meta name="description" content="${escapeHtml(pageDef.description)}" />`,
    )
    .replace(
      /<meta\s+property="og:type"[^>]*>/i,
      `<meta property="og:type" content="${pageDef.ogType}" />`,
    )
    .replace(
      /<meta\s+property="og:title"[^>]*>/i,
      `<meta property="og:title" content="${escapeHtml(pageDef.title)}" />`,
    )
    .replace(
      /<meta\s+property="og:description"[^>]*>/i,
      `<meta property="og:description" content="${escapeHtml(pageDef.description)}" />`,
    )
    .replace(
      /<meta\s+name="twitter:title"[^>]*>/i,
      `<meta name="twitter:title" content="${escapeHtml(pageDef.title)}" />`,
    )
    .replace(
      /<meta\s+name="twitter:description"[^>]*>/i,
      `<meta name="twitter:description" content="${escapeHtml(pageDef.description)}" />`,
    )
    .replace(/<script[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<\/head>/i, `    ${extraHeadTags}\n  </head>`);

  html = html.replace(
    /<div\s+id="root">[\s\S]*?(?:<!--ssr-root-end-->|<\/div>(?=\s*<script|\s*<\/body>))/i,
    `<div id="root">\n    ${pageDef.bodyHtml}\n  </div><!--ssr-root-end-->`,
  );

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.end(html);
}

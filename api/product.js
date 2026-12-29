import fs from 'node:fs/promises';
import path from 'node:path';
import {
  DEFAULT_ORIGIN,
  SITE_NAME,
  buildConciseProductTitle,
  buildProductDescription,
  buildProductJsonLd,
  buildProductMetaDescription,
  escapeHtml,
  findProductBySlug,
  getOriginFromReq,
  getProductSlug,
  loadCatalogProducts,
  normalizeSlugParam,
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

function buildSsrDescriptionHtml(rawDesc, fallbackDesc, productName) {
  const source = String(rawDesc || '').trim();
  if (!source) {
    return `<p>${escapeHtml(fallbackDesc)}</p>`;
  }

  const imageRegex = /!\[([^\]\r\n]*)\]\(\s*(https?:\/\/[^\s)<>"]+)\s*\)/gi;
  const parts = [];
  let lastIndex = 0;
  let match;

  while ((match = imageRegex.exec(source)) !== null) {
    const textChunk = source.slice(lastIndex, match.index);
    for (const para of textChunk.split(/\n+/)) {
      const trimmed = para.trim();
      if (trimmed) {
        parts.push(`<p>${escapeHtml(trimmed)}</p>`);
      }
    }

    const altText = String(match[1] || '').trim() || productName;
    const imgUrl = String(match[2] || '').trim();
    if (/^https?:\/\//i.test(imgUrl)) {
      parts.push(
        `<img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(altText)}" loading="lazy" style="max-width:100%;height:auto;border-radius:12px;margin:12px 0" />`,
      );
    }
    lastIndex = match.index + match[0].length;
  }

  const trailingText = source.slice(lastIndex);
  for (const para of trailingText.split(/\n+/)) {
    const trimmed = para.trim();
    if (trimmed) {
      parts.push(`<p>${escapeHtml(trimmed)}</p>`);
    }
  }

  return parts.length > 0 ? parts.join('\n        ') : `<p>${escapeHtml(fallbackDesc)}</p>`;
}

function buildSsrProductBody(product, relatedProducts, origin) {
  const desc = buildProductDescription(product);
  const descriptionHtml = buildSsrDescriptionHtml(product.description, desc, product.name);
  const rawImages =
    Array.isArray(product.images) && product.images.length > 0
      ? product.images
      : product.image
        ? [product.image]
        : [];
  const galleryHtml = rawImages
    .map((img, idx) => {
      const abs = img.startsWith('http') ? img : `${origin}${img}`;
      return `<img src="${escapeHtml(abs)}" alt="${escapeHtml(product.name)} (${idx + 1})" width="600" height="600" />`;
    })
    .join('\n        ');

  const relatedHtml =
    relatedProducts.length > 0
      ? `<section aria-label="Sản phẩm cùng danh mục">
        <h2>Sản phẩm cùng danh mục</h2>
        <ul>
          ${relatedProducts
            .map(
              (item) =>
                `<li><a href="/san-pham/${escapeHtml(item.slug)}">${escapeHtml(item.name)} — ${escapeHtml(item.priceText)}</a></li>`,
            )
            .join('\n          ')}
        </ul>
      </section>`
      : '';

  const comparisonHtml =
    Array.isArray(product.groupOffers) && product.groupOffers.length > 1
      ? `<section aria-label="Các lựa chọn / Nơi bán uy tín khác">
        <h2>Các lựa chọn / Nơi bán uy tín khác</h2>
        <table>
          <thead>
            <tr><th>Điểm khác biệt</th><th>Giá bán</th><th>Lượt đã bán</th><th>Nơi bán</th></tr>
          </thead>
          <tbody>
            ${product.groupOffers
              .map(
                (offer) =>
                  `<tr><td>${escapeHtml(offer.differenceLabel)}</td><td>${escapeHtml(offer.priceText)}</td><td>${escapeHtml(offer.soldCountLabel)}</td><td><a href="${escapeHtml(offer.affiliateUrl)}" target="_blank" rel="sponsored nofollow noopener noreferrer">Xem sản phẩm</a></td></tr>`,
              )
              .join('\n            ')}
          </tbody>
        </table>
      </section>`
      : '';

  return `<div id="root">
    <main style="max-width:1120px;margin:0 auto;padding:24px 16px;font-family:sans-serif">
      <nav aria-label="Breadcrumb">
        <a href="/">Trang chủ</a> / ${
          product.industrySlug &&
          product.industryName &&
          product.industrySlug !== product.categorySlug
            ? `<a href="/danh-muc/${escapeHtml(product.industrySlug)}">${escapeHtml(product.industryName)}</a> / `
            : ''
        }<a href="/danh-muc/${escapeHtml(product.categorySlug)}">${escapeHtml(product.categoryName)}</a> / <span>${escapeHtml(product.name)}</span>
      </nav>
      <article>
        <h1>${escapeHtml(product.name)}</h1>
        ${galleryHtml}
        <p><strong>Giá bán:</strong> ${escapeHtml(product.priceText)}</p>${
          product.priceUpdatedAt
            ? `\n        <p><small>${escapeHtml(`Giá tham khảo • Cập nhật: ${product.priceUpdatedAt}`)}</small></p>`
            : ''
        }
        <p><strong>Tình trạng:</strong> Còn hàng (${escapeHtml(product.soldCountLabel)})</p>
        ${descriptionHtml}
        <p><a href="${escapeHtml(product.affiliateUrl)}" target="_blank" rel="sponsored nofollow noopener noreferrer">Mua trên Shopee</a></p>
        ${comparisonHtml}
        <p><a href="/chinh-sach-tra-hang-hoan-tien">Chính sách trả hàng &amp; hoàn tiền (15 ngày)</a> · <a href="/lien-he">Liên hệ</a> · <a href="/gioi-thieu">Giới thiệu</a> · <a href="/chinh-sach-bao-mat">Chính sách bảo mật</a></p>
      </article>
      ${relatedHtml}
    </main>
  </div>`;
}

export default async function handler(req, res) {
  const origin = getOriginFromReq(req);
  const reqUrl = new URL(req.url || '/', origin);
  const rawSlug =
    reqUrl.searchParams.get('slug') ||
    reqUrl.pathname.replace(/^\/san-pham\//, '').replace(/\/+$/, '');

  let decodedSlug = rawSlug;
  try {
    decodedSlug = decodeURIComponent(rawSlug);
  } catch {
    decodedSlug = rawSlug;
  }

  const [{ products }, shellHtml] = await Promise.all([
    loadCatalogProducts({ timeoutMs: 8000 }),
    loadShellHtml(origin),
  ]);

  const product = findProductBySlug(products, decodedSlug);

  if (!product) {
    let notFoundHtml = shellHtml
      .replace(/<link\s+rel="canonical"[^>]*>\s*/gi, '')
      .replace(/<title>[\s\S]*?<\/title>/i, `<title>Không tìm thấy sản phẩm | ${escapeHtml(SITE_NAME)}</title>`);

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

  // Tự động chuyển hướng 301 về URL sản phẩm đại diện nếu truy cập vào slug cũ / mã phụ đã được gộp
  const canonicalSlug = getProductSlug(product);
  if (normalizeSlugParam(decodedSlug) !== canonicalSlug) {
    const redirectLocation = `/san-pham/${canonicalSlug}`;
    res.statusCode = 301;
    res.setHeader('Location', redirectLocation);
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    res.end();
    return;
  }

  const canonicalOrigin = DEFAULT_ORIGIN.replace(/\/$/, '');
  const canonicalUrl = `${canonicalOrigin}/san-pham/${canonicalSlug}`;
  const pageTitle = `${buildConciseProductTitle(product.name, 58)} | ${SITE_NAME}`;
  const metaDesc = buildProductMetaDescription(product);
  const imageUrl = product.image
    ? product.image.startsWith('http')
      ? product.image
      : `${canonicalOrigin}${product.image}`
    : '';

  const productJsonLd = JSON.stringify(buildProductJsonLd(product, canonicalOrigin));
  const hasParentIndustry =
    Boolean(product.industrySlug && product.industryName) &&
    product.industrySlug !== product.categorySlug;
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
      ...(hasParentIndustry
        ? [
            {
              '@type': 'ListItem',
              position: 2,
              name: product.industryName,
              item: `${canonicalOrigin}/danh-muc/${product.industrySlug}`,
            },
          ]
        : []),
      {
        '@type': 'ListItem',
        position: hasParentIndustry ? 3 : 2,
        name: product.categoryName,
        item: `${canonicalOrigin}/danh-muc/${product.categorySlug}`,
      },
      {
        '@type': 'ListItem',
        position: hasParentIndustry ? 4 : 3,
        name: product.name,
        item: canonicalUrl,
      },
    ],
  });

  const extraHeadTags = [
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    imageUrl ? `<meta property="og:image" content="${escapeHtml(imageUrl)}" />` : '',
    imageUrl ? `<meta name="twitter:image" content="${escapeHtml(imageUrl)}" />` : '',
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    product.salePrice > 0
      ? `<meta property="product:price:amount" content="${product.salePrice}" />\n    <meta property="product:price:currency" content="VND" />`
      : '',
    `<script id="product-jsonld" type="application/ld+json">${productJsonLd}</script>`,
    `<script id="breadcrumb-jsonld" type="application/ld+json">${breadcrumbJsonLd}</script>`,
  ]
    .filter(Boolean)
    .join('\n    ');

  let html = shellHtml
    .replace(/<link\s+rel="canonical"[^>]*>\s*/gi, '')
    .replace(/<meta\s+property="og:(?:image|url)"[^>]*>\s*/gi, '')
    .replace(/<meta\s+name="twitter:image"[^>]*>\s*/gi, '')
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(pageTitle)}</title>`)
    .replace(
      /<meta\s+name="description"[^>]*>/i,
      `<meta name="description" content="${escapeHtml(metaDesc)}" />`,
    )
    .replace(
      /<meta\s+property="og:type"[^>]*>/i,
      '<meta property="og:type" content="product" />',
    )
    .replace(
      /<meta\s+property="og:title"[^>]*>/i,
      `<meta property="og:title" content="${escapeHtml(pageTitle)}" />`,
    )
    .replace(
      /<meta\s+property="og:description"[^>]*>/i,
      `<meta property="og:description" content="${escapeHtml(metaDesc)}" />`,
    )
    .replace(
      /<meta\s+name="twitter:title"[^>]*>/i,
      `<meta name="twitter:title" content="${escapeHtml(pageTitle)}" />`,
    )
    .replace(
      /<meta\s+name="twitter:description"[^>]*>/i,
      `<meta name="twitter:description" content="${escapeHtml(metaDesc)}" />`,
    )
    .replace(/<script[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<\/head>/i, `    ${extraHeadTags}\n  </head>`);

  const relatedProducts = products
    .filter((item) => item.categorySlug === product.categorySlug && item.id !== product.id)
    .sort((a, b) => b.soldCountNumber - a.soldCountNumber)
    .slice(0, 6);

  html = html.replace(
    /<div\s+id="root">[\s\S]*?(?:<!--ssr-root-end-->|<\/div>(?=\s*<script|\s*<\/body>))/i,
    `${buildSsrProductBody(product, relatedProducts, origin)}<!--ssr-root-end-->`,
  );

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  res.end(html);
}

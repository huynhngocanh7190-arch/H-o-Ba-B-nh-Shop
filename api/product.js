import fs from 'node:fs/promises';
import path from 'node:path';
import {
  SITE_NAME,
  buildProductDescription,
  buildProductJsonLd,
  escapeHtml,
  getOriginFromReq,
  loadCatalogProducts,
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
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(SITE_NAME)}</title>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;
}

function buildSsrProductBody(product, relatedProducts, origin) {
  const desc = buildProductDescription(product);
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

  return `<div id="root">
    <main style="max-width:1120px;margin:0 auto;padding:24px 16px;font-family:sans-serif">
      <nav aria-label="Breadcrumb">
        <a href="/">Trang chủ</a> / <span>${escapeHtml(product.categoryName)}</span> / <span>${escapeHtml(product.name)}</span>
      </nav>
      <article>
        <h1>${escapeHtml(product.name)}</h1>
        ${galleryHtml}
        <p><strong>Giá bán:</strong> ${escapeHtml(product.priceText)}</p>
        <p><strong>Tình trạng:</strong> Còn hàng (${escapeHtml(product.soldCountLabel)})</p>
        <p><strong>Mã sản phẩm:</strong> ${escapeHtml(product.sku)}</p>
        <p>${escapeHtml(desc)}</p>
        <p><a href="${escapeHtml(product.affiliateUrl)}" rel="noopener noreferrer sponsored">Mua Ngay Giá Ưu Đãi</a></p>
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

  const normalized = decodedSlug.trim().toLowerCase();
  const product = products.find(
    (p) =>
      p.slug.toLowerCase() === normalized || p.sku.toLowerCase() === normalized,
  );

  if (!product) {
    const notFoundHtml = shellHtml
      .replace(/<link\s+rel="canonical"[^>]*>\s*/gi, '')
      .replace(/<title>[\s\S]*?<\/title>/i, `<title>Không tìm thấy sản phẩm | ${escapeHtml(SITE_NAME)}</title>`)
      .replace(/<meta\s+name="robots"[^>]*>/i, '<meta name="robots" content="noindex, follow" />');

    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.end(notFoundHtml);
    return;
  }

  const canonicalUrl = `${origin}/san-pham/${product.slug}`;
  const pageTitle = `${product.name} | ${SITE_NAME}`;
  const fullDesc = buildProductDescription(product);
  const metaDesc =
    fullDesc.length > 158 ? `${fullDesc.slice(0, 155).trimEnd()}...` : fullDesc;
  const imageUrl = product.image
    ? product.image.startsWith('http')
      ? product.image
      : `${origin}${product.image}`
    : '';

  const productJsonLd = JSON.stringify(buildProductJsonLd(product, origin));
  const breadcrumbJsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Trang chủ',
        item: `${origin}/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: product.categoryName,
        item: `${origin}/#catalog`,
      },
      {
        '@type': 'ListItem',
        position: 3,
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

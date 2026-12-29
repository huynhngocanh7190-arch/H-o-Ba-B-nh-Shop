import fs from 'node:fs/promises';
import path from 'node:path';
import {
  DEFAULT_OG_IMAGE_PATH,
  DEFAULT_ORIGIN,
  SITE_NAME,
  buildOrganizationJsonLd,
  escapeHtml,
  extractCategories,
  findCategoryBySlug,
  getOriginFromReq,
  loadCatalogProducts,
  sanitizeMerchantTitle,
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

export default async function handler(req, res) {
  const origin = getOriginFromReq(req).replace(/\/$/, '');
  const reqUrl = new URL(req.url || '/', origin);
  const rawSlug =
    reqUrl.searchParams.get('slug') ||
    reqUrl.pathname.replace(/^\/danh-muc\//, '').replace(/\/+$/, '');

  const [{ products }, shellHtml] = await Promise.all([
    loadCatalogProducts({ timeoutMs: 8000 }),
    loadShellHtml(origin),
  ]);

  const categories = extractCategories(products);
  const category = findCategoryBySlug(categories, rawSlug);

  if (!category) {
    let notFoundHtml = shellHtml
      .replace(/<link\s+rel="canonical"[^>]*>\s*/gi, '')
      .replace(/<title>[\s\S]*?<\/title>/i, `<title>Không tìm thấy danh mục | ${escapeHtml(SITE_NAME)}</title>`);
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

  const canonicalOrigin = DEFAULT_ORIGIN.replace(/\/$/, '');
  const categoryProducts = products.filter((item) =>
    category.level === 1
      ? item.industrySlug === category.slug || item.categorySlug === category.slug
      : item.categorySlug === category.slug,
  );
  const canonicalUrl = `${canonicalOrigin}/danh-muc/${category.slug}`;
  const pageTitle = `${category.name} Chính Hãng Giá Tốt | ${SITE_NAME}`;
  const metaDesc = `Mua ${category.name} chính hãng giá tốt (${category.count} sản phẩm chọn lọc) tại ${SITE_NAME}. Cập nhật giá bán thực tế, miễn phí vận chuyển, đổi trả 15 ngày.`;
  const firstImage = categoryProducts.find((item) => Boolean(item.image))?.image;
  const ogImageUrl = firstImage
    ? firstImage.startsWith('http')
      ? firstImage
      : `${canonicalOrigin}${firstImage}`
    : `${canonicalOrigin}${DEFAULT_OG_IMAGE_PATH}`;

  const orgJsonLd = JSON.stringify(buildOrganizationJsonLd(canonicalOrigin));
  const collectionJsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: category.name,
    description: metaDesc,
    url: canonicalUrl,
    inLanguage: 'vi',
    mainEntity: {
      '@type': 'ItemList',
      name: `${category.name} – ${SITE_NAME}`,
      numberOfItems: categoryProducts.length,
      itemListElement: categoryProducts.slice(0, 30).map((product, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: `${canonicalOrigin}/san-pham/${product.slug}`,
        name: sanitizeMerchantTitle(product.name),
      })),
    },
  });
  const breadcrumbItems = [
    {
      '@type': 'ListItem',
      position: 1,
      name: 'Trang chủ',
      item: `${canonicalOrigin}/`,
    },
  ];
  if (category.level === 2 && category.parentSlug && category.parentName) {
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: 2,
      name: category.parentName,
      item: `${canonicalOrigin}/danh-muc/${category.parentSlug}`,
    });
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: 3,
      name: category.name,
      item: canonicalUrl,
    });
  } else {
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: 2,
      name: category.name,
      item: canonicalUrl,
    });
  }
  const breadcrumbJsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbItems,
  });

  const extraHeadTags = [
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:image" content="${escapeHtml(ogImageUrl)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(ogImageUrl)}" />`,
    `<script id="org-jsonld" type="application/ld+json">${orgJsonLd}</script>`,
    `<script id="product-jsonld" type="application/ld+json">${collectionJsonLd}</script>`,
    `<script id="breadcrumb-jsonld" type="application/ld+json">${breadcrumbJsonLd}</script>`,
  ].join('\n    ');

  const categoryNavHtml = categories
    .map(
      (cat) =>
        `<a href="/danh-muc/${escapeHtml(cat.slug)}">${escapeHtml(cat.name)} (${cat.count})</a>`,
    )
    .join(' · ');

  const productListHtml = categoryProducts
    .slice(0, 100)
    .map(
      (p) =>
        `<li><a href="/san-pham/${escapeHtml(p.slug)}">${escapeHtml(p.name)} — ${escapeHtml(p.priceText)}</a></li>`,
    )
    .join('\n        ');

  const ssrBody = `<div id="root">
    <main style="max-width:1120px;margin:0 auto;padding:24px 16px;font-family:sans-serif;line-height:1.6">
      <nav aria-label="Breadcrumb"><a href="/">Trang chủ</a> / <span>${escapeHtml(category.name)}</span></nav>
      <h1>${escapeHtml(category.name)}</h1>
      <p>${escapeHtml(metaDesc)}</p>
      <p>${categoryNavHtml}</p>
      <ul>
        ${productListHtml}
      </ul>
    </main>
  </div><!--ssr-root-end-->`;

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
      '<meta property="og:type" content="website" />',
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

  html = html.replace(
    /<div\s+id="root">[\s\S]*?(?:<!--ssr-root-end-->|<\/div>(?=\s*<script|\s*<\/body>))/i,
    ssrBody,
  );

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  res.end(html);
}

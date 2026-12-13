import fs from 'node:fs/promises';
import path from 'node:path';
import {
  DEFAULT_OG_IMAGE_PATH,
  SITE_NAME,
  buildOrganizationJsonLd,
  escapeHtml,
  findProductBySlug,
  getOriginFromReq,
  loadCatalogProducts,
} from './_lib/catalog.js';
import { BLOG_POSTS, findBlogPostBySlug } from './_lib/blogData.js';

const BLOG_INDEX_TITLE = `Kinh nghiệm mua hàng & Đánh giá thực tế | ${SITE_NAME}`;
const BLOG_INDEX_DESC =
  'Chuyên mục kinh nghiệm chọn mua xe điện 3 bánh cho người già, phụ kiện an toàn và đánh giá sản phẩm chính hãng thực tế tại Hào Ba Bánh Shop.';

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
    // Fallback shell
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

function toAbsoluteUrl(origin, urlPath) {
  if (!urlPath) return `${origin}${DEFAULT_OG_IMAGE_PATH}`;
  return urlPath.startsWith('http') ? urlPath : `${origin}${urlPath}`;
}

function renderArticleBodyHtml(post, products) {
  const blocksHtml = post.blocks
    .map((block) => {
      if (block.type === 'heading') {
        return `<h2 id="${escapeHtml(block.id)}">${escapeHtml(block.text)}</h2>`;
      }
      if (block.type === 'paragraph') {
        return `<p>${escapeHtml(block.text)}</p>`;
      }
      if (block.type === 'bullets') {
        const items = block.items.map((item) => `<li>${escapeHtml(item)}</li>`).join('');
        return `<ul>${items}</ul>`;
      }
      if (block.type === 'callout') {
        return `<aside><h3>${escapeHtml(block.title)}</h3><p>${escapeHtml(block.text)}</p></aside>`;
      }
      if (block.type === 'product-embed') {
        const matched =
          products.find((p) => p.sku.toLowerCase() === String(block.sku || '').toLowerCase()) ||
          findProductBySlug(products, block.fallbackSlug);
        if (!matched) return '';
        return `<section style="border:1px solid #e4e4e7;padding:12px 16px;margin:16px 0">
          <h3><a href="/san-pham/${escapeHtml(matched.slug)}">${escapeHtml(matched.name)}</a></h3>
          <p>${escapeHtml(block.reason)}</p>
          <p><strong>${escapeHtml(matched.priceText)}</strong> · ${escapeHtml(matched.soldCountLabel)} · <a href="/san-pham/${escapeHtml(matched.slug)}">Xem chi tiết</a> · <a href="${escapeHtml(matched.affiliateUrl)}" target="_blank" rel="sponsored nofollow noopener noreferrer">Xem giá ưu đãi</a></p>
        </section>`;
      }
      return '';
    })
    .join('\n      ');

  return `<main style="max-width:920px;margin:0 auto;padding:24px 16px;font-family:sans-serif;line-height:1.65">
      <nav aria-label="Breadcrumb"><a href="/">Trang chủ</a> / <a href="/blog">Kinh nghiệm mua hàng</a> / <span>${escapeHtml(post.title)}</span></nav>
      <article>
        <h1>${escapeHtml(post.title)}</h1>
        <p>${escapeHtml(post.category)} · ${escapeHtml(post.publishedDateLabel)} · ${escapeHtml(post.readTimeLabel)} · ${escapeHtml(post.author)}</p>
        <p>${escapeHtml(post.excerpt)}</p>
        ${blocksHtml}
      </article>
      <p><a href="/danh-muc/${escapeHtml(post.relatedCategorySlug)}">Xem danh mục ${escapeHtml(post.relatedCategoryName)}</a> · <a href="/blog">Quay lại Kinh nghiệm mua hàng</a></p>
    </main>`;
}

function renderBlogListBodyHtml() {
  const itemsHtml = BLOG_POSTS.map(
    (post) => `<article style="margin-bottom:24px">
        <h2><a href="/blog/${escapeHtml(post.slug)}">${escapeHtml(post.title)}</a></h2>
        <p>${escapeHtml(post.category)} · ${escapeHtml(post.publishedDateLabel)} · ${escapeHtml(post.readTimeLabel)}</p>
        <p>${escapeHtml(post.excerpt)}</p>
      </article>`,
  ).join('\n      ');

  return `<main style="max-width:920px;margin:0 auto;padding:24px 16px;font-family:sans-serif;line-height:1.65">
      <nav aria-label="Breadcrumb"><a href="/">Trang chủ</a> / <span>Kinh nghiệm mua hàng</span></nav>
      <h1>Kinh nghiệm mua hàng &amp; Đánh giá thực tế</h1>
      <p>${escapeHtml(BLOG_INDEX_DESC)}</p>
      ${itemsHtml}
    </main>`;
}

function injectHeadAndBody(shellHtml, { title, description, canonicalUrl, ogType, ogImageUrl, schemas, bodyHtml }) {
  const extraHeadTags = [
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:image" content="${escapeHtml(ogImageUrl)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(ogImageUrl)}" />`,
    ...schemas.map(
      ({ id, payload }) =>
        `<script id="${escapeHtml(id)}" type="application/ld+json">${JSON.stringify(payload)}</script>`,
    ),
  ].join('\n    ');

  let html = shellHtml
    .replace(/<link\s+rel="canonical"[^>]*>\s*/gi, '')
    .replace(/<meta\s+property="og:(?:image|url)"[^>]*>\s*/gi, '')
    .replace(/<meta\s+name="twitter:image"[^>]*>\s*/gi, '')
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`)
    .replace(
      /<meta\s+name="description"[^>]*>/i,
      `<meta name="description" content="${escapeHtml(description)}" />`,
    )
    .replace(
      /<meta\s+property="og:type"[^>]*>/i,
      `<meta property="og:type" content="${ogType}" />`,
    )
    .replace(
      /<meta\s+property="og:title"[^>]*>/i,
      `<meta property="og:title" content="${escapeHtml(title)}" />`,
    )
    .replace(
      /<meta\s+property="og:description"[^>]*>/i,
      `<meta property="og:description" content="${escapeHtml(description)}" />`,
    )
    .replace(
      /<meta\s+name="twitter:title"[^>]*>/i,
      `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    )
    .replace(
      /<meta\s+name="twitter:description"[^>]*>/i,
      `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
    )
    .replace(/<script[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<\/head>/i, `    ${extraHeadTags}\n  </head>`);

  html = html.replace(
    /<div\s+id="root">[\s\S]*?(?:<!--ssr-root-end-->|<\/div>(?=\s*<script|\s*<\/body>))/i,
    `<div id="root">\n    ${bodyHtml}\n  </div><!--ssr-root-end-->`,
  );

  return html;
}

export default async function handler(req, res) {
  const origin = getOriginFromReq(req).replace(/\/$/, '');
  const reqUrl = new URL(req.url || '/blog', origin);
  const querySlug = (reqUrl.searchParams.get('slug') || '').trim();
  const pathMatch = reqUrl.pathname.match(/^\/blog\/([^/?#]+)\/?$/i);
  const slug = querySlug || (pathMatch ? decodeURIComponent(pathMatch[1]) : '');

  const shellHtml = await loadShellHtml(origin);
  const orgSchema = buildOrganizationJsonLd(origin);
  const defaultOgImage = `${origin}${DEFAULT_OG_IMAGE_PATH}`;

  if (!slug) {
    const blogListUrl = `${origin}/blog`;
    const firstCover = toAbsoluteUrl(origin, BLOG_POSTS[0]?.coverImage);
    const html = injectHeadAndBody(shellHtml, {
      title: BLOG_INDEX_TITLE,
      description: BLOG_INDEX_DESC,
      canonicalUrl: blogListUrl,
      ogType: 'website',
      ogImageUrl: firstCover,
      schemas: [
        { id: 'org-jsonld', payload: orgSchema },
        {
          id: 'product-jsonld',
          payload: {
            '@context': 'https://schema.org',
            '@type': 'Blog',
            name: `Kinh nghiệm mua hàng | ${SITE_NAME}`,
            description: BLOG_INDEX_DESC,
            url: blogListUrl,
            inLanguage: 'vi',
            blogPost: BLOG_POSTS.map((post) => ({
              '@type': 'BlogPosting',
              headline: post.title,
              url: `${origin}/blog/${post.slug}`,
              datePublished: post.publishedDate,
              image: toAbsoluteUrl(origin, post.coverImage),
            })),
          },
        },
        {
          id: 'breadcrumb-jsonld',
          payload: {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${origin}/` },
              { '@type': 'ListItem', position: 2, name: 'Kinh nghiệm mua hàng', item: blogListUrl },
            ],
          },
        },
      ],
      bodyHtml: renderBlogListBodyHtml(),
    });

    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    res.end(html);
    return;
  }

  const post = findBlogPostBySlug(slug);
  if (!post) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(shellHtml);
    return;
  }

  const { products } = await loadCatalogProducts({ timeoutMs: 6000 });
  const postUrl = `${origin}/blog/${post.slug}`;
  const blogListUrl = `${origin}/blog`;
  const postImage = toAbsoluteUrl(origin, post.coverImage);

  const html = injectHeadAndBody(shellHtml, {
    title: post.seoTitle,
    description: post.metaDescription,
    canonicalUrl: postUrl,
    ogType: 'article',
    ogImageUrl: postImage,
    schemas: [
      { id: 'org-jsonld', payload: orgSchema },
      {
        id: 'product-jsonld',
        payload: {
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: post.title,
          description: post.metaDescription,
          image: [postImage],
          datePublished: post.publishedDate,
          dateModified: post.publishedDate,
          inLanguage: 'vi',
          mainEntityOfPage: {
            '@type': 'WebPage',
            '@id': postUrl,
          },
          author: {
            '@type': 'Organization',
            name: post.author,
          },
          publisher: {
            '@type': 'Organization',
            name: SITE_NAME,
            logo: {
              '@type': 'ImageObject',
              url: defaultOgImage,
            },
          },
        },
      },
      {
        id: 'breadcrumb-jsonld',
        payload: {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${origin}/` },
            { '@type': 'ListItem', position: 2, name: 'Kinh nghiệm mua hàng', item: blogListUrl },
            { '@type': 'ListItem', position: 3, name: post.title, item: postUrl },
          ],
        },
      },
    ],
    bodyHtml: renderArticleBodyHtml(post, products),
  });

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.end(html);
}

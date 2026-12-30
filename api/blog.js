import fs from 'node:fs/promises';
import path from 'node:path';
import {
  DEFAULT_OG_IMAGE_PATH,
  DEFAULT_ORIGIN,
  SITE_NAME,
  buildOrganizationJsonLd,
  escapeHtml,
  findProductBySlug,
  getOriginFromReq,
  loadCatalogProducts,
} from './_lib/catalog.js';
import { findBlogPostBySlug, loadBlogPosts } from './_lib/blogData.js';
import {
  classifyBlogLinkHref,
  filterPublishedBlogPosts,
  getTodayInVietnam,
  isBlogPostPublished,
  resolvePrimaryBlogCoverUrl,
} from './_lib/blogParser.js';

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

function toAbsoluteUrl(origin, urlPath) {
  if (!urlPath) return `${origin}${DEFAULT_OG_IMAGE_PATH}`;
  return urlPath.startsWith('http') ? urlPath : `${origin}${urlPath}`;
}

function renderSafeLinkHtml(rawHref, labelHtml) {
  const classified = classifyBlogLinkHref(rawHref);
  if (classified.kind === 'unsafe') {
    return labelHtml;
  }
  if (classified.kind === 'internal' || classified.kind === 'anchor') {
    return `<a href="${escapeHtml(classified.href)}">${labelHtml}</a>`;
  }
  return `<a href="${escapeHtml(classified.href)}" target="_blank" rel="sponsored nofollow noopener noreferrer">${labelHtml}</a>`;
}

function renderInlineMarkdownHtml(text) {
  const tokens = [];
  const raw = String(text || '');

  // Trích xuất an toàn link Markdown [label](url) và thẻ <a href="url">label</a> trước khi escape phần còn lại
  const placeholderText = raw
    .replace(
      /<a\s+[^>]*href=(?:"([^"]+)"|'([^']+)')[^>]*>([\s\S]*?)<\/a>/gi,
      (_match, dblHref, sglHref, innerText) => {
        const cleanLabel = escapeHtml(String(innerText || '').replace(/<[^>]+>/g, '').trim());
        const html = renderSafeLinkHtml(dblHref || sglHref || '', cleanLabel);
        const tokenIndex = tokens.push(html) - 1;
        return `\u0000LINK_${tokenIndex}\u0000`;
      },
    )
    .replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g, (_match, label, href) => {
      const labelHtml = escapeHtml(label).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      const html = renderSafeLinkHtml(href, labelHtml);
      const tokenIndex = tokens.push(html) - 1;
      return `\u0000LINK_${tokenIndex}\u0000`;
    });

  let escaped = escapeHtml(placeholderText)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br />');

  escaped = escaped.replace(/\u0000LINK_(\d+)\u0000/g, (_m, idx) => tokens[Number(idx)] || '');
  return escaped;
}

function renderArticleBodyHtml(post, products, { previewDateLabel = '' } = {}) {
  const blocksHtml = post.blocks
    .map((block) => {
      if (block.type === 'heading') {
        return `<h2 id="${escapeHtml(block.id)}">${escapeHtml(block.text)}</h2>`;
      }
      if (block.type === 'subheading') {
        return `<h3>${escapeHtml(block.text)}</h3>`;
      }
      if (block.type === 'divider') {
        return '<hr />';
      }
      if (block.type === 'paragraph') {
        return `<p>${renderInlineMarkdownHtml(block.text)}</p>`;
      }
      if (block.type === 'bullets') {
        const items = block.items.map((item) => `<li>${renderInlineMarkdownHtml(item)}</li>`).join('');
        return `<ul>${items}</ul>`;
      }
      if (block.type === 'nested-bullets') {
        const items = block.items
          .map((item) => {
            const sub =
              Array.isArray(item.subitems) && item.subitems.length > 0
                ? `<ul>${item.subitems.map((s) => `<li>${renderInlineMarkdownHtml(s)}</li>`).join('')}</ul>`
                : '';
            return `<li>${renderInlineMarkdownHtml(item.text)}${sub}</li>`;
          })
          .join('');
        return `<ul>${items}</ul>`;
      }
      if (block.type === 'table') {
        const headCells = block.headers
          .map((h) => `<th>${renderInlineMarkdownHtml(h)}</th>`)
          .join('');
        const bodyRows = block.rows
          .map(
            (row) =>
              `<tr>${row.map((cell) => `<td>${renderInlineMarkdownHtml(cell)}</td>`).join('')}</tr>`,
          )
          .join('');
        return `<table><thead><tr>${headCells}</tr></thead><tbody>${bodyRows}</tbody></table>`;
      }
      if (block.type === 'callout') {
        const listHtml =
          Array.isArray(block.items) && block.items.length > 0
            ? `<ul>${block.items.map((item) => `<li>${renderInlineMarkdownHtml(item)}</li>`).join('')}</ul>`
            : '';
        const textHtml = block.text ? `<p>${renderInlineMarkdownHtml(block.text)}</p>` : '';
        return `<aside><h3>${escapeHtml(block.title)}</h3>${textHtml}${listHtml}</aside>`;
      }
      if (block.type === 'product-embed') {
        const matched =
          (block.sku &&
            products.find((p) => p.sku.toLowerCase() === String(block.sku || '').toLowerCase())) ||
          findProductBySlug(products, block.fallbackSlug);
        if (!matched) return '';
        return `<section style="border:1px solid #e4e4e7;padding:12px 16px;margin:16px 0">
          <h3><a href="/san-pham/${escapeHtml(matched.slug)}">${escapeHtml(matched.name)}</a></h3>
          <p>${escapeHtml(block.reason)}</p>
          <p><strong>${escapeHtml(matched.priceText)}</strong> · ${escapeHtml(matched.soldCountLabel)} · <a href="/san-pham/${escapeHtml(matched.slug)}">Xem chi tiết</a> · <a href="${escapeHtml(matched.affiliateUrl)}" target="_blank" rel="sponsored nofollow noopener noreferrer">Mua trên Shopee</a></p>
        </section>`;
      }
      return '';
    })
    .join('\n      ');

  const previewBannerHtml = previewDateLabel
    ? `<div role="status" style="margin-bottom:16px;padding:12px 16px;border-radius:12px;border:1px solid #fcd34d;background:#fffbeb;color:#78350f;font-weight:600">Chế độ xem trước — Dự kiến đăng ngày ${escapeHtml(previewDateLabel)}</div>`
    : '';
  const metaParts = [post.category, post.publishedDateLabel, post.readTimeLabel, post.author]
    .filter(Boolean)
    .map((part) => escapeHtml(part))
    .join(' · ');

  return `<main style="max-width:920px;margin:0 auto;padding:24px 16px;font-family:sans-serif;line-height:1.65">
      <nav aria-label="Breadcrumb"><a href="/">Trang chủ</a> / <a href="/blog">Kinh nghiệm mua hàng</a> / <span>${escapeHtml(post.title)}</span></nav>
      ${previewBannerHtml}
      <article>
        <h1>${escapeHtml(post.title)}</h1>
        <p>${metaParts}</p>
        <p>${escapeHtml(post.excerpt)}</p>
        ${blocksHtml}
      </article>
      <p><a href="/danh-muc/${escapeHtml(post.relatedCategorySlug)}">Xem danh mục ${escapeHtml(post.relatedCategoryName)}</a> · <a href="/blog">Quay lại Kinh nghiệm mua hàng</a></p>
    </main>`;
}

function renderBlogListBodyHtml(blogPosts) {
  const itemsHtml = blogPosts
    .map(
      (post) => `<article style="margin-bottom:24px">
        <h2><a href="/blog/${escapeHtml(post.slug)}">${escapeHtml(post.title)}</a></h2>
        <p>${escapeHtml(post.category)} · ${escapeHtml(post.publishedDateLabel)} · ${escapeHtml(post.readTimeLabel)}</p>
        <p>${escapeHtml(post.excerpt)}</p>
      </article>`,
    )
    .join('\n      ');

  return `<main style="max-width:920px;margin:0 auto;padding:24px 16px;font-family:sans-serif;line-height:1.65">
      <nav aria-label="Breadcrumb"><a href="/">Trang chủ</a> / <span>Kinh nghiệm mua hàng</span></nav>
      <h1>Kinh nghiệm mua hàng &amp; Đánh giá thực tế</h1>
      <p>${escapeHtml(BLOG_INDEX_DESC)}</p>
      ${itemsHtml}
    </main>`;
}

function injectHeadAndBody(
  shellHtml,
  { title, description, canonicalUrl, ogType, ogImageUrl, robotsContent, schemas, bodyHtml },
) {
  const extraHeadTags = [
    canonicalUrl ? `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />` : '',
    canonicalUrl ? `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />` : '',
    `<meta property="og:image" content="${escapeHtml(ogImageUrl)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(ogImageUrl)}" />`,
    ...schemas.map(
      ({ id, payload }) =>
        `<script id="${escapeHtml(id)}" type="application/ld+json">${JSON.stringify(payload)}</script>`,
    ),
  ]
    .filter(Boolean)
    .join('\n    ');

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

  if (robotsContent) {
    if (/<meta\s+name="robots"[^>]*>/i.test(html)) {
      html = html.replace(
        /<meta\s+name="robots"[^>]*>/i,
        `<meta name="robots" content="${escapeHtml(robotsContent)}" />`,
      );
    } else {
      html = html.replace(
        /<\/head>/i,
        `    <meta name="robots" content="${escapeHtml(robotsContent)}" />\n  </head>`,
      );
    }
  }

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

  const isPreview = reqUrl.searchParams.get('preview') === '1';
  const todayVn = getTodayInVietnam();

  const [shellHtml, allBlogPosts, { products }] = await Promise.all([
    loadShellHtml(origin),
    loadBlogPosts({ timeoutMs: 6000, includeScheduled: true }),
    loadCatalogProducts({ timeoutMs: 6000 }),
  ]);
  const publishedBlogPosts = filterPublishedBlogPosts(allBlogPosts, todayVn);
  const canonicalOrigin = DEFAULT_ORIGIN.replace(/\/$/, '');
  const orgSchema = buildOrganizationJsonLd(canonicalOrigin);
  const defaultOgImage = `${canonicalOrigin}${DEFAULT_OG_IMAGE_PATH}`;

  if (!slug) {
    const blogListUrl = `${canonicalOrigin}/blog`;
    const firstCover = toAbsoluteUrl(
      canonicalOrigin,
      publishedBlogPosts[0] ? resolvePrimaryBlogCoverUrl(publishedBlogPosts[0]) : '',
    );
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
            blogPost: publishedBlogPosts.map((post) => ({
              '@type': 'BlogPosting',
              headline: post.title,
              url: `${canonicalOrigin}/blog/${post.slug}`,
              datePublished: post.publishedDate || undefined,
              image: toAbsoluteUrl(canonicalOrigin, resolvePrimaryBlogCoverUrl(post)),
            })),
          },
        },
        {
          id: 'breadcrumb-jsonld',
          payload: {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${canonicalOrigin}/` },
              { '@type': 'ListItem', position: 2, name: 'Kinh nghiệm mua hàng', item: blogListUrl },
            ],
          },
        },
      ],
      bodyHtml: renderBlogListBodyHtml(publishedBlogPosts),
    });

    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    res.end(html);
    return;
  }

  const post = findBlogPostBySlug(slug, allBlogPosts);
  const isScheduledFuture = Boolean(post && !isBlogPostPublished(post, todayVn));

  if (!post || (isScheduledFuture && !isPreview)) {
    const unavailableTitle = 'Bài viết không tồn tại hoặc chưa đến lịch xuất bản';
    const unavailableBody = `<main style="max-width:680px;margin:0 auto;padding:64px 16px;text-align:center;font-family:sans-serif;line-height:1.6">
      <h1>${escapeHtml(unavailableTitle)}</h1>
      <p>Bài viết có thể đã được di chuyển, đổi đường dẫn hoặc chưa đến ngày đăng theo lịch. Bạn hãy xem các bài viết đã xuất bản mới nhất nhé.</p>
      <p><a href="/blog" style="display:inline-block;margin-top:16px;padding:10px 20px;border-radius:10px;background:#C93818;color:#fff;text-decoration:none;font-weight:600">Quay lại Kinh nghiệm mua hàng</a></p>
    </main>`;
    const notFoundHtml = injectHeadAndBody(shellHtml, {
      title: `${unavailableTitle} | ${SITE_NAME}`,
      description: BLOG_INDEX_DESC,
      canonicalUrl: '',
      ogType: 'website',
      ogImageUrl: defaultOgImage,
      robotsContent: 'noindex, nofollow',
      schemas: [],
      bodyHtml: unavailableBody,
    });
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.end(notFoundHtml);
    return;
  }

  const postUrl = `${canonicalOrigin}/blog/${post.slug}`;
  const blogListUrl = `${canonicalOrigin}/blog`;
  const postImage = toAbsoluteUrl(canonicalOrigin, resolvePrimaryBlogCoverUrl(post));
  const isScheduledPreview = isScheduledFuture && isPreview;
  const previewDateLabel = isScheduledPreview
    ? post.publishedDateLabel || post.publishedDate
    : '';

  const html = injectHeadAndBody(shellHtml, {
    title: post.seoTitle,
    description: post.metaDescription,
    canonicalUrl: isScheduledPreview ? '' : postUrl,
    ogType: 'article',
    ogImageUrl: postImage,
    robotsContent: isScheduledPreview ? 'noindex, nofollow' : 'index, follow',
    schemas: isScheduledPreview
      ? [{ id: 'org-jsonld', payload: orgSchema }]
      : [
          { id: 'org-jsonld', payload: orgSchema },
          {
            id: 'product-jsonld',
            payload: {
              '@context': 'https://schema.org',
              '@type': 'BlogPosting',
              headline: post.title,
              description: post.metaDescription,
              image: [postImage],
              ...(post.publishedDate
                ? {
                    datePublished: post.publishedDate,
                    dateModified: post.publishedDate,
                  }
                : {}),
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
                { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${canonicalOrigin}/` },
                { '@type': 'ListItem', position: 2, name: 'Kinh nghiệm mua hàng', item: blogListUrl },
                { '@type': 'ListItem', position: 3, name: post.title, item: postUrl },
              ],
            },
          },
        ],
    bodyHtml: renderArticleBodyHtml(post, products, { previewDateLabel }),
  });

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (isScheduledPreview) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('Cache-Control', 'no-store, max-age=0');
  } else {
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
  }
  res.end(html);
}

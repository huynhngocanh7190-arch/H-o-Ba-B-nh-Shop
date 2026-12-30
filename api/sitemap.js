import {
  DEFAULT_ORIGIN,
  escapeXml,
  extractCategories,
  loadCatalogProducts,
} from './_lib/catalog.js';
import { loadBlogPosts } from './_lib/blogData.js';
import {
  filterPublishedBlogPosts,
  getTodayInVietnam,
  resolvePrimaryBlogCoverUrl,
} from './_lib/blogParser.js';

export default async function handler(_req, res) {
  const origin = DEFAULT_ORIGIN.replace(/\/$/, '');
  const [{ products }, rawBlogPosts] = await Promise.all([
    loadCatalogProducts({ timeoutMs: 8000 }),
    loadBlogPosts({ timeoutMs: 6000 }),
  ]);
  const today = getTodayInVietnam();
  const blogPosts = filterPublishedBlogPosts(rawBlogPosts, today);
  const categories = extractCategories(products);
  const seenLocs = new Set();

  const urlEntries = [];
  const pushUrl = (loc, xmlBlock) => {
    if (!loc || seenLocs.has(loc)) return;
    seenLocs.add(loc);
    urlEntries.push(xmlBlock);
  };

  for (const page of [
    { path: '/', changefreq: 'daily', priority: '1.0' },
    { path: '/chinh-sach-tra-hang-hoan-tien', changefreq: 'monthly', priority: '0.7' },
    { path: '/lien-he', changefreq: 'monthly', priority: '0.7' },
    { path: '/chinh-sach-bao-mat', changefreq: 'monthly', priority: '0.6' },
    { path: '/gioi-thieu', changefreq: 'monthly', priority: '0.7' },
    { path: '/blog', changefreq: 'weekly', priority: '0.8' },
  ]) {
    const loc = page.path === '/' ? `${origin}/` : `${origin}${page.path}`;
    pushUrl(
      loc,
      [
        '  <url>',
        `    <loc>${escapeXml(loc)}</loc>`,
        `    <lastmod>${today}</lastmod>`,
        `    <changefreq>${page.changefreq}</changefreq>`,
        `    <priority>${page.priority}</priority>`,
        '  </url>',
      ].join('\n'),
    );
  }

  for (const post of blogPosts) {
    const postUrl = `${origin}/blog/${post.slug}`;
    const resolvedCover = resolvePrimaryBlogCoverUrl(post);
    const coverUrl = resolvedCover
      ? resolvedCover.startsWith('http')
        ? resolvedCover
        : `${origin}${resolvedCover}`
      : '';
    const parts = [
      '  <url>',
      `    <loc>${escapeXml(postUrl)}</loc>`,
      `    <lastmod>${post.publishedDate || today}</lastmod>`,
      '    <changefreq>monthly</changefreq>',
      '    <priority>0.8</priority>',
    ];
    if (coverUrl) {
      parts.push('    <image:image>');
      parts.push(`      <image:loc>${escapeXml(coverUrl)}</image:loc>`);
      parts.push(`      <image:title>${escapeXml(post.title.slice(0, 150))}</image:title>`);
      parts.push('    </image:image>');
    }
    parts.push('  </url>');
    pushUrl(postUrl, parts.join('\n'));
  }

  for (const category of categories) {
    const catUrl = `${origin}/danh-muc/${category.slug}`;
    pushUrl(
      catUrl,
      [
        '  <url>',
        `    <loc>${escapeXml(catUrl)}</loc>`,
        `    <lastmod>${today}</lastmod>`,
        '    <changefreq>daily</changefreq>',
        '    <priority>0.8</priority>',
        '  </url>',
      ].join('\n'),
    );
  }

  for (const product of products) {
    const productUrl = `${origin}/san-pham/${product.slug}`;
    const imageUrl = product.image
      ? product.image.startsWith('http')
        ? product.image
        : `${origin}${product.image}`
      : '';

    const parts = [
      '  <url>',
      `    <loc>${escapeXml(productUrl)}</loc>`,
      `    <lastmod>${today}</lastmod>`,
      '    <changefreq>daily</changefreq>',
      '    <priority>0.9</priority>',
    ];

    if (imageUrl) {
      parts.push('    <image:image>');
      parts.push(`      <image:loc>${escapeXml(imageUrl)}</image:loc>`);
      parts.push(`      <image:title>${escapeXml(product.name.slice(0, 150))}</image:title>`);
      parts.push('    </image:image>');
    }

    parts.push('  </url>');
    pushUrl(productUrl, parts.join('\n'));
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ...urlEntries,
    '</urlset>',
    '',
  ].join('\n');

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  res.end(xml);
}

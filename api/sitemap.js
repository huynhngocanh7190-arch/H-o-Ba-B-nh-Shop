import {
  escapeXml,
  extractCategories,
  findProductBySlug,
  getOriginFromReq,
  loadCatalogProducts,
} from './_lib/catalog.js';
import { loadBlogPosts } from './_lib/blogData.js';
import { resolvePrimaryBlogCoverUrl } from './_lib/blogParser.js';

export default async function handler(req, res) {
  const origin = getOriginFromReq(req);
  const [{ products }, blogPosts] = await Promise.all([
    loadCatalogProducts({ timeoutMs: 8000 }),
    loadBlogPosts({ timeoutMs: 6000 }),
  ]);
  const categories = extractCategories(products);
  const today = new Date().toISOString().slice(0, 10);

  const urlEntries = [
    [
      '  <url>',
      `    <loc>${escapeXml(origin)}/</loc>`,
      `    <lastmod>${today}</lastmod>`,
      '    <changefreq>daily</changefreq>',
      '    <priority>1.0</priority>',
      '  </url>',
    ].join('\n'),
    [
      '  <url>',
      `    <loc>${escapeXml(origin)}/chinh-sach-tra-hang-hoan-tien</loc>`,
      `    <lastmod>${today}</lastmod>`,
      '    <changefreq>monthly</changefreq>',
      '    <priority>0.7</priority>',
      '  </url>',
    ].join('\n'),
    [
      '  <url>',
      `    <loc>${escapeXml(origin)}/lien-he</loc>`,
      `    <lastmod>${today}</lastmod>`,
      '    <changefreq>monthly</changefreq>',
      '    <priority>0.7</priority>',
      '  </url>',
    ].join('\n'),
    [
      '  <url>',
      `    <loc>${escapeXml(origin)}/chinh-sach-bao-mat</loc>`,
      `    <lastmod>${today}</lastmod>`,
      '    <changefreq>monthly</changefreq>',
      '    <priority>0.6</priority>',
      '  </url>',
    ].join('\n'),
    [
      '  <url>',
      `    <loc>${escapeXml(origin)}/gioi-thieu</loc>`,
      `    <lastmod>${today}</lastmod>`,
      '    <changefreq>monthly</changefreq>',
      '    <priority>0.7</priority>',
      '  </url>',
    ].join('\n'),
    [
      '  <url>',
      `    <loc>${escapeXml(origin)}/blog</loc>`,
      `    <lastmod>${today}</lastmod>`,
      '    <changefreq>weekly</changefreq>',
      '    <priority>0.8</priority>',
      '  </url>',
    ].join('\n'),
  ];

  for (const post of blogPosts) {
    const postUrl = `${origin}/blog/${post.slug}`;
    const resolvedCover = resolvePrimaryBlogCoverUrl(post, products, findProductBySlug);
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
    urlEntries.push(parts.join('\n'));
  }

  for (const category of categories) {
    urlEntries.push(
      [
        '  <url>',
        `    <loc>${escapeXml(`${origin}/danh-muc/${category.slug}`)}</loc>`,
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
    urlEntries.push(parts.join('\n'));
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

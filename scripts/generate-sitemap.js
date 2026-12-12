import fs from 'node:fs/promises';
import path from 'node:path';
import {
  DEFAULT_ORIGIN,
  escapeXml,
  extractCategories,
  loadCatalogProducts,
} from '../api/_lib/catalog.js';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const OUTPUT_PATH = path.join(ROOT_DIR, 'public', 'sitemap.xml');

const STATIC_PAGES = [
  { path: '/', changefreq: 'daily', priority: '1.0' },
  { path: '/gioi-thieu', changefreq: 'monthly', priority: '0.7' },
  { path: '/lien-he', changefreq: 'monthly', priority: '0.7' },
  { path: '/chinh-sach-tra-hang-hoan-tien', changefreq: 'monthly', priority: '0.7' },
  { path: '/chinh-sach-bao-mat', changefreq: 'monthly', priority: '0.6' },
];

function buildSitemapXml(origin, categories, products) {
  const cleanOrigin = origin.replace(/\/$/, '');
  const today = new Date().toISOString().slice(0, 10);
  const urlEntries = [];

  for (const page of STATIC_PAGES) {
    const loc = page.path === '/' ? `${cleanOrigin}/` : `${cleanOrigin}${page.path}`;
    urlEntries.push(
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

  for (const category of categories) {
    urlEntries.push(
      [
        '  <url>',
        `    <loc>${escapeXml(`${cleanOrigin}/danh-muc/${category.slug}`)}</loc>`,
        `    <lastmod>${today}</lastmod>`,
        '    <changefreq>daily</changefreq>',
        '    <priority>0.8</priority>',
        '  </url>',
      ].join('\n'),
    );
  }

  for (const product of products) {
    const productUrl = `${cleanOrigin}/san-pham/${product.slug}`;
    const imageUrl = product.image
      ? product.image.startsWith('http')
        ? product.image
        : `${cleanOrigin}${product.image}`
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

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ...urlEntries,
    '</urlset>',
    '',
  ].join('\n');
}

async function main() {
  const origin = (
    process.env.SITE_URL ||
    process.env.VITE_SITE_URL ||
    DEFAULT_ORIGIN
  ).replace(/\/$/, '');

  const { products, source } = await loadCatalogProducts({ timeoutMs: 8000 });
  const categories = extractCategories(products);
  const xml = buildSitemapXml(origin, categories, products);

  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await fs.writeFile(OUTPUT_PATH, xml, 'utf8');

  const totalUrls = STATIC_PAGES.length + categories.length + products.length;
  console.log(
    `[generate-sitemap] Generated public/sitemap.xml (${totalUrls} URLs: ${STATIC_PAGES.length} static, ${categories.length} categories, ${products.length} products; source=${source})`,
  );
}

main().catch((error) => {
  console.error('[generate-sitemap] Failed to generate sitemap:', error);
  process.exitCode = 1;
});

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import {defineConfig} from 'vite';
import {
  DEFAULT_ORIGIN,
  SITE_NAME,
  buildOrganizationJsonLd,
  buildProductJsonLd,
  escapeHtml,
  extractCategories,
  loadCatalogProducts,
} from './api/_lib/catalog.js';
import {loadBlogPosts} from './api/_lib/blogData.js';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Enriches dist/index.html with initial crawlable product links & Schema.org ItemList + Organization
      // so Googlebot / Merchant Center discovers /san-pham/<slug> & policy pages on initial HTML load.
      {
        name: 'prerender-home-seo',
        apply: 'build',
        async closeBundle(error?: Error): Promise<void> {
          if (error) return;
          const distIndex = path.resolve(import.meta.dirname, 'dist', 'index.html');
          if (!fs.existsSync(distIndex)) return;

          try {
            const {products} = await loadCatalogProducts({timeoutMs: 3500});
            if (!products || products.length === 0) return;

            let html = fs.readFileSync(distIndex, 'utf8');
            const origin = (process.env.VITE_SITE_URL || DEFAULT_ORIGIN).replace(/\/$/, '');

            const orgJsonLd = JSON.stringify(buildOrganizationJsonLd(origin));
            const itemListJsonLd = JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'ItemList',
              name: `${SITE_NAME} – Deal Hot Chính Hãng`,
              numberOfItems: products.length,
              itemListElement: products.slice(0, 40).map((product, index) => ({
                '@type': 'ListItem',
                position: index + 1,
                item: buildProductJsonLd(product, origin),
              })),
            });

            const categories = extractCategories(products);
            const categoryLinksHtml = categories
              .map(
                (cat) =>
                  `<a href="/danh-muc/${escapeHtml(cat.slug)}">${escapeHtml(cat.name)} (${cat.count})</a>`,
              )
              .join(' · ');

            const productLinksHtml = products
              .slice(0, 120)
              .map(
                (p) =>
                  `<li><a href="/san-pham/${escapeHtml(p.slug)}">${escapeHtml(p.name)} — ${escapeHtml(p.priceText)}</a></li>`,
              )
              .join('\n          ');

            const blogPosts = await loadBlogPosts({timeoutMs: 3500});
            const blogLinksHtml = blogPosts.map(
              (post) => `<a href="/blog/${escapeHtml(post.slug)}">${escapeHtml(post.title)}</a>`,
            ).join(' · ');

            const prerenderRoot = `<div id="root">
    <main style="max-width:1120px;margin:0 auto;padding:24px 16px;font-family:sans-serif">
      <h1>${escapeHtml(SITE_NAME)} – Deal Hot Chính Hãng Mỗi Ngày</h1>
      <p>Tổng hợp sản phẩm chính hãng giá ưu đãi, cập nhật liên tục hằng ngày.</p>
      <p>${categoryLinksHtml}</p>
      <p><a href="/blog">Kinh nghiệm mua hàng</a> · <a href="/gioi-thieu">Giới thiệu Shop</a> · <a href="/lien-he">Liên hệ</a> · <a href="/chinh-sach-tra-hang-hoan-tien">Chính sách trả hàng &amp; hoàn tiền (15 ngày)</a> · <a href="/chinh-sach-bao-mat">Chính sách bảo mật</a></p>
      <p>${blogLinksHtml}</p>
      <ul>
        ${productLinksHtml}
      </ul>
    </main>
  </div><!--ssr-root-end-->`;

            html = html
              .replace(
                /<link\s+rel="canonical"[^>]*>\s*/gi,
                '',
              )
              .replace(
                /<\/head>/i,
                `    <link rel="canonical" href="${escapeHtml(origin)}/" />\n    <script id="org-jsonld" type="application/ld+json">${orgJsonLd}</script>\n    <script id="product-jsonld" type="application/ld+json">${itemListJsonLd}</script>\n  </head>`,
              )
              .replace(
                /<div\s+id="root"><\/div>(?:<!--ssr-root-end-->)?/i,
                prerenderRoot,
              );

            fs.writeFileSync(distIndex, html, 'utf8');
          } catch {
            // Do not fail Vite build if network is unavailable
          }
        },
      },
    ],
    build: {
      target: 'es2020',
      minify: true,
      cssMinify: true,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) {
              return 'vendor-react';
            }
            if (/[\\/]node_modules[\\/](react-router|react-router-dom|@remix-run)[\\/]/.test(id)) {
              return 'vendor-router';
            }
            if (/[\\/]node_modules[\\/]lucide-react[\\/]/.test(id)) {
              return 'vendor-icons';
            }
            if (/[\\/]node_modules[\\/]papaparse[\\/]/.test(id)) {
              return 'vendor-csv';
            }
            return undefined;
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

import { DEFAULT_ORIGIN } from './_lib/catalog.js';

export default function handler(_req, res) {
  const origin = DEFAULT_ORIGIN.replace(/\/$/, '');

  const lines = [
    'User-agent: *',
    'Allow: /',
    '',
    'User-agent: Googlebot',
    'Allow: /',
    '',
    'User-agent: Googlebot-Image',
    'Allow: /',
    '',
    'User-agent: Storebot-Google',
    'Allow: /',
    '',
    'User-agent: Google-InspectionTool',
    'Allow: /',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ];

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.end(lines.join('\n'));
}

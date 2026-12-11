import {
  SITE_NAME,
  buildProductDescription,
  escapeXml,
  getGoogleProductCategory,
  getOriginFromReq,
  inferBrand,
  loadCatalogProducts,
  sanitizeMerchantTitle,
} from './_lib/catalog.js';

function cleanXmlText(value) {
  return String(value ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ' ');
}

function wrapCdata(value) {
  return `<![CDATA[${cleanXmlText(value).replace(/\]\]>/g, ']]]]><![CDATA[>')}]]>`;
}

export default async function handler(req, res) {
  const origin = getOriginFromReq(req);
  const { products } = await loadCatalogProducts({ timeoutMs: 8000 });

  const validProducts = products.filter(
    (p) => p.name && p.salePrice > 0 && p.image && p.slug,
  );

  const itemsXml = validProducts.map((product) => {
    const link = `${origin}/san-pham/${product.slug}`;
    const imageLink = product.image.startsWith('http')
      ? product.image
      : `${origin}${product.image}`;
    const title = sanitizeMerchantTitle(product.name);
    const description = buildProductDescription(product).slice(0, 5000);
    const brand = inferBrand(product.name);
    const googleCategory = getGoogleProductCategory(product.categoryName, product.name);
    const hasDiscount =
      product.originalPrice && product.originalPrice > product.salePrice;

    const additionalImages = Array.from(
      new Set(
        (Array.isArray(product.images) ? product.images : [])
          .map((img) => (img.startsWith('http') ? img : `${origin}${img}`))
          .filter((img) => img && img !== imageLink),
      ),
    ).slice(0, 10);

    const lines = [
      '    <item>',
      `      <g:id>${escapeXml(product.sku)}</g:id>`,
      `      <g:title>${wrapCdata(title)}</g:title>`,
      `      <g:description>${wrapCdata(description)}</g:description>`,
      `      <g:link>${escapeXml(link)}</g:link>`,
      `      <g:image_link>${escapeXml(imageLink)}</g:image_link>`,
      ...additionalImages.map(
        (extraImg) => `      <g:additional_image_link>${escapeXml(extraImg)}</g:additional_image_link>`,
      ),
      '      <g:availability>in_stock</g:availability>',
      '      <g:condition>new</g:condition>',
    ];

    if (hasDiscount) {
      lines.push(`      <g:price>${product.originalPrice} VND</g:price>`);
      lines.push(`      <g:sale_price>${product.salePrice} VND</g:sale_price>`);
    } else {
      lines.push(`      <g:price>${product.salePrice} VND</g:price>`);
    }

    lines.push('      <g:shipping>');
    lines.push('        <g:country>VN</g:country>');
    lines.push('        <g:service>Miễn phí vận chuyển toàn quốc</g:service>');
    lines.push('        <g:price>0 VND</g:price>');
    lines.push('      </g:shipping>');
    lines.push(`      <g:brand>${wrapCdata(brand)}</g:brand>`);
    lines.push(`      <g:mpn>${escapeXml(product.sku)}</g:mpn>`);
    if (googleCategory) {
      lines.push(`      <g:google_product_category>${escapeXml(googleCategory)}</g:google_product_category>`);
    }
    lines.push(`      <g:product_type>${wrapCdata(product.categoryName)}</g:product_type>`);
    lines.push('    </item>');
    return lines.join('\n');
  });

  const rssXml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    '  <channel>',
    `    <title>${wrapCdata(SITE_NAME)}</title>`,
    `    <link>${escapeXml(origin)}/</link>`,
    `    <description>${wrapCdata('Nguồn cấp dữ liệu sản phẩm chính thức từ Hào Ba Bánh Shop cho Google Merchant Center.')}</description>`,
    ...itemsXml,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  res.end(rssXml);
}

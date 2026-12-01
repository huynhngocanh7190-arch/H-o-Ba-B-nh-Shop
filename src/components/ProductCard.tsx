import { useState } from 'react';
import { ExternalLink, ShoppingBag } from 'lucide-react';
import {
  ProductBadge,
  ProductItem,
  calcDiscountPercent,
  formatVnd,
} from '../data/affiliateCatalog';

interface ProductCardProps {
  product: ProductItem;
}

const BADGE_STYLES: Record<ProductBadge, string> = {
  'Deal hot': 'bg-[#EE4D2D] text-white',
  'Bán chạy': 'bg-zinc-900 text-white',
  'Giảm sâu': 'bg-[#B91C1C] text-white',
};

export function ProductCard({ product }: ProductCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const discountPercent = calcDiscountPercent(product.originalPrice, product.salePrice);

  return (
    <article className="group bg-white rounded-2xl border border-zinc-200/85 overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_32px_-12px_rgba(17,24,39,0.14)]">
      {/* Full uncropped 1:1 product image */}
      <div className="relative aspect-square w-full bg-white border-b border-zinc-100 overflow-hidden">
        {imgFailed || !product.image ? (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-6 text-center bg-gradient-to-br from-zinc-100 to-zinc-200/70">
            <ShoppingBag className="w-9 h-9 text-zinc-400" aria-hidden="true" />
            <span className="text-sm font-medium text-zinc-600 line-clamp-2">
              {product.name}
            </span>
          </div>
        ) : (
          <img
            src={product.image}
            alt={product.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-contain p-1 transition-transform duration-200 group-hover:scale-[1.02]"
          />
        )}

        {/* Single crisp tag */}
        <span
          className={`absolute top-3 left-3 text-xs font-semibold px-2.5 py-1 rounded-md shadow-xs ${BADGE_STYLES[product.badge]}`}
        >
          {product.badge}
        </span>
      </div>

      {/* Card Body */}
      <div className="p-5 flex flex-col flex-1">
        {/* Clean unboxed metadata */}
        <div className="flex items-center gap-2 text-xs text-zinc-500">
          <span className="truncate">{product.categoryName}</span>
          <span aria-hidden="true">·</span>
          <span className="shrink-0 font-medium text-zinc-700">{product.shopLabel}</span>
        </div>

        {/* Concise Product Name */}
        <h3 className="mt-2 font-display text-base font-semibold text-zinc-900 leading-snug line-clamp-2 min-h-[2.75rem]">
          {product.name}
        </h3>

        {/* Price + Sold Count Block */}
        <div className="mt-auto pt-4">
          <div className="pt-3.5 border-t border-zinc-100 flex flex-col gap-1 tabular-nums">
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-bold text-[#EE4D2D]">
                {product.priceText}
              </span>
              {discountPercent > 0 && (
                <span className="text-xs font-semibold text-[#EE4D2D]">
                  -{discountPercent}%
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              {product.originalPrice ? (
                <span className="text-zinc-400 line-through">
                  {formatVnd(product.originalPrice)}
                </span>
              ) : (
                <span className="text-zinc-400">{product.sku}</span>
              )}
              <span className="font-medium text-zinc-600">{product.soldCountLabel}</span>
            </div>
          </div>

          {/* High-contrast CTA Button opening affiliate link in new tab */}
          <a
            href={product.affiliateUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() => window.gtag_report_conversion?.()}
            aria-label={`Mua ngay ${product.name} trên Shopee (mở tab mới)`}
            className="mt-4 w-full min-h-[46px] px-5 py-3 bg-[#EE4D2D] hover:bg-[#D73211] active:scale-[0.99] text-white font-semibold text-sm sm:text-base rounded-xl flex items-center justify-center gap-2 transition-all duration-150 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EE4D2D]"
          >
            <span>Mua Ngay</span>
            <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
          </a>
        </div>
      </div>
    </article>
  );
}

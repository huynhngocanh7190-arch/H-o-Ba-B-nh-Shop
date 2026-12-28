import { memo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, ShoppingBag } from 'lucide-react';
import {
  ProductBadge,
  ProductItem,
  calcDiscountPercent,
  formatPriceReferenceNote,
  formatVnd,
  getProductSlug,
  getShopeeThumbnailUrl,
  sanitizeProductText,
} from '../data/affiliateCatalog';
import { getBuyLink, handleBuyLinkClick } from '../utils/tracking';

interface ProductCardProps {
  product: ProductItem;
  onSelectProduct?: (product: ProductItem) => void;
  hideBuyButton?: boolean;
  priority?: boolean;
}

const BADGE_STYLES: Record<ProductBadge, string> = {
  'Deal hot': 'bg-[#C93818] text-white',
  'Bán chạy': 'bg-zinc-900 text-white',
  'Giảm sâu': 'bg-[#B91C1C] text-white',
};

export const ProductCard = memo(function ProductCard({
  product,
  onSelectProduct,
  hideBuyButton = false,
  priority = false,
}: ProductCardProps) {
  const [imgStage, setImgStage] = useState<'thumb' | 'orig' | 'failed'>('thumb');
  const thumbUrl = product.image ? getShopeeThumbnailUrl(product.image, 320) : '';
  const activeImgSrc =
    imgStage === 'thumb' && thumbUrl ? thumbUrl : product.image;
  const imgFailed = imgStage === 'failed' || !product.image;
  const discountPercent = calcDiscountPercent(product.originalPrice, product.salePrice);
  const productSlug = getProductSlug(product);
  const detailHref = `/san-pham/${productSlug}`;
  const displayName = /[<>\\"\n\r]|&[a-z]+;/i.test(product.name)
    ? sanitizeProductText(product.name, { field: 'title' }) || product.name
    : product.name;
  const buyMeta = {
    productId: product.sku || productSlug,
    productName: displayName,
    category: product.categoryName,
    price: product.salePrice > 0 ? product.salePrice : undefined,
    clickLocation: 'product_card' as const,
  };
  const { finalUrl: trackedAffiliateHref, subId } = getBuyLink(product.affiliateUrl, buyMeta);

  const handleOpenDetail = () => {
    onSelectProduct?.(product);
  };

  return (
    <article className="group bg-white rounded-2xl border border-zinc-200/85 overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-12px_rgba(17,24,39,0.14)]">
      {/* Full uncropped 1:1 product image — opens Product Detail Page */}
      <Link
        to={detailHref}
        state={{ product }}
        onClick={handleOpenDetail}
        aria-label={`Xem chi tiết sản phẩm ${displayName}`}
        className="relative aspect-square w-full bg-white border-b border-zinc-100 overflow-hidden block"
      >
        {imgFailed ? (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-4 text-center bg-gradient-to-br from-zinc-100 to-zinc-200/70">
            <ShoppingBag className="w-8 h-8 text-zinc-600" aria-hidden="true" />
            <span className="text-xs sm:text-sm font-medium text-zinc-600 line-clamp-2">
              {displayName}
            </span>
          </div>
        ) : (
          <img
            src={activeImgSrc}
            alt={displayName}
            width={320}
            height={320}
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            fetchPriority={priority ? 'high' : undefined}
            referrerPolicy="no-referrer"
            onError={() => {
              if (imgStage === 'thumb' && thumbUrl && thumbUrl !== product.image) {
                setImgStage('orig');
              } else {
                setImgStage('failed');
              }
            }}
            className="w-full h-full object-contain p-1.5 transition-transform duration-200 group-hover:scale-[1.02]"
          />
        )}

        {/* Single crisp corner tag (only when Nhãn is explicitly set in Sheet) */}
        {product.badge && (
          <span
            className={`absolute top-2.5 left-2.5 text-[11px] sm:text-xs font-semibold px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md shadow-xs ${BADGE_STYLES[product.badge]}`}
          >
            {product.badge}
          </span>
        )}
      </Link>

      {/* Card Body */}
      <div className="p-3.5 sm:p-4 flex flex-col flex-1">
        {/* Clean unboxed metadata */}
        <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-zinc-600">
          <Link
            to={`/danh-muc/${product.categorySlug}`}
            className="truncate hover:text-[#C63012] transition-colors"
          >
            {product.categoryName}
          </Link>
          <span aria-hidden="true">·</span>
          <span className="shrink-0 font-medium text-zinc-700">{product.shopLabel}</span>
        </div>

        {/* Concise Product Name — opens Product Detail Page */}
        <h3 className="mt-1.5 font-display text-sm sm:text-[15px] font-semibold text-zinc-900 leading-snug line-clamp-2 min-h-[2.5rem]">
          <Link
            to={detailHref}
            state={{ product }}
            onClick={handleOpenDetail}
            className="hover:text-[#C63012] transition-colors"
          >
            {displayName}
          </Link>
        </h3>

        {/* Price + Sold Count Block */}
        <div className="mt-auto pt-3">
          <div className="pt-2.5 border-t border-zinc-100 flex flex-col gap-0.5 tabular-nums">
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
              <span className="text-base sm:text-lg font-bold text-[#C63012] leading-tight">
                {product.priceText}
              </span>
              {discountPercent > 0 && (
                <span className="text-[11px] sm:text-xs font-semibold text-[#C63012]">
                  -{discountPercent}%
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs">
              {product.originalPrice && (
                <span className="text-zinc-600 line-through">
                  {formatVnd(product.originalPrice)}
                </span>
              )}
              <span className="font-medium text-zinc-600 truncate">
                {product.soldCountLabel}
              </span>
            </div>

            {formatPriceReferenceNote(product.priceUpdatedAt) && (
              <p className="mt-1 text-[11px] text-zinc-600 leading-snug">
                {formatPriceReferenceNote(product.priceUpdatedAt)}
              </p>
            )}
          </div>

          {!hideBuyButton && (
            <a
              href={trackedAffiliateHref}
              data-affiliate="true"
              data-product-id={productSlug}
              data-product-name={displayName}
              data-category={product.categoryName}
              data-price={product.salePrice > 0 ? String(product.salePrice) : undefined}
              data-sku={product.sku}
              data-click-location="product_card"
              data-sub-id={subId}
              target="_blank"
              rel="nofollow sponsored noopener noreferrer"
              onClick={(e) => handleBuyLinkClick(e, product.affiliateUrl, buyMeta)}
              aria-label={`Mua trên Shopee ${displayName} (mở tab mới)`}
              className="affiliate-cta mt-3 w-full min-h-[42px] sm:min-h-[44px] px-4 py-2.5 bg-[#C93818] hover:bg-[#A82D12] active:scale-[0.99] text-white font-semibold text-xs sm:text-sm rounded-xl flex items-center justify-center gap-1.5 transition-all duration-150 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C93818]"
            >
              <span>Mua trên Shopee</span>
              <ExternalLink className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
});

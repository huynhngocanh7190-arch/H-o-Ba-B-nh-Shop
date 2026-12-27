import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUpRight, ShieldCheck, ShoppingBag } from 'lucide-react';
import {
  ProductItem,
  SITE_CONFIG,
  formatPriceReferenceNote,
  getProductSlug,
  sanitizeProductText,
} from '../data/affiliateCatalog';
import { getBuyLink, handleBuyLinkClick } from '../utils/tracking';

interface HeroSectionProps {
  products: ProductItem[];
  loading: boolean;
  onSelectProduct?: (product: ProductItem) => void;
}

export function HeroSection({
  products,
  loading,
  onSelectProduct,
}: HeroSectionProps) {
  const [imageErrors, setImageErrors] = useState<Record<string, boolean>>({});

  const featuredProducts = useMemo(() => {
    if (products.length === 0) return [];

    const withImages = products.filter((p) => Boolean(p.image) && p.salePrice > 0);
    const pool = withImages.length >= 3 ? withImages : products;

    const picks: ProductItem[] = [];
    const usedCategories = new Set<string>();

    // Ưu tiên 1 sản phẩm Xe điện ba bánh bán chạy nhất làm tiêu điểm chính
    const threeWheelTop = [...pool]
      .filter((p) => p.categorySlug.includes('ba-banh'))
      .sort((a, b) => b.soldCountNumber - a.soldCountNumber)[0];

    if (threeWheelTop) {
      picks.push(threeWheelTop);
      usedCategories.add(threeWheelTop.categorySlug);
    }

    // Bổ sung 2 deal bán chạy từ các ngành hàng khác nhau
    const bySold = [...pool].sort((a, b) => b.soldCountNumber - a.soldCountNumber);
    for (const item of bySold) {
      if (picks.length >= 3) break;
      if (!usedCategories.has(item.categorySlug)) {
        picks.push(item);
        usedCategories.add(item.categorySlug);
      }
    }

    for (const item of pool) {
      if (picks.length >= 3) break;
      if (!picks.some((p) => p.id === item.id)) {
        picks.push(item);
      }
    }

    return picks;
  }, [products]);

  const primaryDeal = featuredProducts[0];
  const secondaryDeals = featuredProducts.slice(1, 3);

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const renderThumb = (item: ProductItem, sizesClass: string) => {
    const failed = Boolean(imageErrors[item.id]) || !item.image;
    if (failed) {
      return (
        <div
          className={`${sizesClass} bg-zinc-100 flex items-center justify-center p-3 text-center`}
        >
          <ShoppingBag className="w-7 h-7 text-zinc-400" aria-hidden="true" />
        </div>
      );
    }
    return (
      <img
        src={item.image}
        alt={item.name}
        referrerPolicy="no-referrer"
        onError={() => setImageErrors((prev) => ({ ...prev, [item.id]: true }))}
        className={`${sizesClass} object-contain bg-white p-1`}
      />
    );
  };

  return (
    <section
      id="top"
      className="bg-[#F8F8FA] border-b border-zinc-200/80 py-8 sm:py-12 lg:py-14"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-8 items-stretch">
          {/* Left Column: Storefront Brand Proposition */}
          <div className="lg:col-span-5 flex flex-col justify-center">
            <div className="inline-flex items-center gap-2 self-start bg-white border border-zinc-200/90 px-3 py-1.5 rounded-lg text-xs font-semibold text-zinc-800">
              <ShieldCheck className="w-4 h-4 text-[#EE4D2D] shrink-0" aria-hidden="true" />
              <span>{SITE_CONFIG.heroBadge}</span>
            </div>

            <h1 className="mt-4 font-display text-[1.9rem] sm:text-[2.4rem] lg:text-[2.75rem] font-bold tracking-tight leading-[1.14] text-zinc-900 [text-wrap:balance]">
              {SITE_CONFIG.heroTitle}
            </h1>

            <p className="mt-3.5 text-sm sm:text-base text-zinc-600 leading-relaxed max-w-lg">
              {SITE_CONFIG.heroSubtitle}
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => scrollToSection('catalog')}
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-3 bg-[#EE4D2D] hover:bg-[#D73211] active:scale-[0.99] text-white font-semibold text-sm sm:text-base rounded-xl shadow-[0_6px_20px_-6px_rgba(238,77,45,0.5)] transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EE4D2D] cursor-pointer"
              >
                <span>{SITE_CONFIG.heroCtaText}</span>
                <ArrowDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('categories')}
                className="inline-flex items-center justify-center min-h-[46px] px-5 py-3 bg-white hover:bg-zinc-100 text-zinc-800 border border-zinc-200 font-medium text-sm rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Khám phá danh mục
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
              <span>Không cần đăng nhập</span>
              <span aria-hidden="true">·</span>
              <span>Không thu thập dữ liệu</span>
              <span aria-hidden="true">·</span>
              <span>{SITE_CONFIG.lastUpdatedLabel}</span>
            </div>
          </div>

          {/* Right Column: Memories-style 1+2 Curated Showcase Bento */}
          <div className="lg:col-span-7 flex">
            {loading && featuredProducts.length === 0 ? (
              <div className="w-full grid grid-cols-1 sm:grid-cols-12 gap-4 animate-pulse">
                <div className="sm:col-span-7 bg-white rounded-2xl border border-zinc-200/80 p-4 h-[340px]" />
                <div className="sm:col-span-5 grid grid-rows-2 gap-4 h-[340px]">
                  <div className="bg-white rounded-2xl border border-zinc-200/80 p-4" />
                  <div className="bg-white rounded-2xl border border-zinc-200/80 p-4" />
                </div>
              </div>
            ) : primaryDeal ? (
              <div className="w-full grid grid-cols-1 sm:grid-cols-12 gap-4">
                {/* Main Flagship Deal */}
                <article className="sm:col-span-7 bg-white rounded-2xl border border-zinc-200/85 p-4 flex flex-col justify-between transition-shadow duration-200 hover:shadow-[0_12px_28px_-14px_rgba(17,24,39,0.14)]">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                        Tiêu điểm hôm nay
                      </span>
                      <span className="text-xs font-semibold text-[#EE4D2D]">
                        {primaryDeal.badge}
                      </span>
                    </div>

                    <Link
                      to={`/san-pham/${getProductSlug(primaryDeal)}`}
                      state={{ product: primaryDeal }}
                      onClick={() => onSelectProduct?.(primaryDeal)}
                      className="block relative aspect-square max-h-[250px] mx-auto w-full rounded-xl overflow-hidden bg-white border border-zinc-100"
                    >
                      {renderThumb(primaryDeal, 'w-full h-full')}
                    </Link>
                  </div>

                  <div className="mt-3 pt-3 border-t border-zinc-100">
                    <p className="text-xs text-zinc-500 truncate">
                      {primaryDeal.categoryName} · {primaryDeal.soldCountLabel}
                    </p>
                    <h2 className="mt-1 font-display text-sm sm:text-base font-semibold text-zinc-900 line-clamp-2">
                      <Link
                        to={`/san-pham/${getProductSlug(primaryDeal)}`}
                        state={{ product: primaryDeal }}
                        onClick={() => onSelectProduct?.(primaryDeal)}
                        className="hover:text-[#EE4D2D] transition-colors"
                      >
                        {primaryDeal.name}
                      </Link>
                    </h2>
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2.5">
                      <span className="text-lg font-bold text-[#EE4D2D] tabular-nums leading-tight">
                        {primaryDeal.priceText}
                      </span>
                      {(() => {
                        const primaryName =
                          sanitizeProductText(primaryDeal.name, { field: 'title' }) ||
                          primaryDeal.name;
                        const primarySlug = getProductSlug(primaryDeal);
                        const primaryMeta = {
                          productId: primaryDeal.sku || primarySlug,
                          productName: primaryName,
                          category: primaryDeal.categoryName,
                          price: primaryDeal.salePrice > 0 ? primaryDeal.salePrice : undefined,
                          clickLocation: 'product_card' as const,
                        };
                        const { finalUrl, subId } = getBuyLink(
                          primaryDeal.affiliateUrl,
                          primaryMeta,
                        );
                        return (
                          <a
                            href={finalUrl}
                            data-affiliate="true"
                            data-product-id={primarySlug}
                            data-product-name={primaryName}
                            data-category={primaryDeal.categoryName}
                            data-price={
                              primaryDeal.salePrice > 0 ? String(primaryDeal.salePrice) : undefined
                            }
                            data-sku={primaryDeal.sku}
                            data-click-location="product_card"
                            data-sub-id={subId}
                            target="_blank"
                            rel="nofollow sponsored noopener noreferrer"
                            onClick={(e) =>
                              handleBuyLinkClick(e, primaryDeal.affiliateUrl, primaryMeta)
                            }
                            className="affiliate-cta inline-flex items-center justify-center gap-1 min-h-[40px] px-4 py-2 bg-zinc-900 hover:bg-[#EE4D2D] text-white text-xs sm:text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0"
                          >
                            <span>Mua ngay</span>
                            <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          </a>
                        );
                      })()}
                    </div>
                    {formatPriceReferenceNote(primaryDeal.priceUpdatedAt) && (
                      <p className="mt-1.5 text-[11px] text-zinc-500 leading-snug">
                        {formatPriceReferenceNote(primaryDeal.priceUpdatedAt)}
                      </p>
                    )}
                  </div>
                </article>

                {/* Two Compact Stacked Trending Picks */}
                <div className="sm:col-span-5 grid grid-cols-1 gap-4">
                  {secondaryDeals.map((item) => (
                    <article
                      key={item.id}
                      className="bg-white rounded-2xl border border-zinc-200/85 p-3.5 flex flex-col justify-between transition-shadow duration-200 hover:shadow-[0_10px_24px_-14px_rgba(17,24,39,0.14)]"
                    >
                      <div className="flex items-start gap-3">
                        <Link
                          to={`/san-pham/${getProductSlug(item)}`}
                          state={{ product: item }}
                          onClick={() => onSelectProduct?.(item)}
                          className="w-20 h-20 rounded-xl overflow-hidden border border-zinc-100 bg-white shrink-0 block"
                        >
                          {renderThumb(item, 'w-full h-full')}
                        </Link>
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-medium text-zinc-500 truncate">
                            {item.categoryName}
                          </p>
                          <h3 className="mt-0.5 text-xs sm:text-sm font-semibold text-zinc-900 line-clamp-2 leading-snug">
                            <Link
                              to={`/san-pham/${getProductSlug(item)}`}
                              state={{ product: item }}
                              onClick={() => onSelectProduct?.(item)}
                              className="hover:text-[#EE4D2D] transition-colors"
                            >
                              {item.name}
                            </Link>
                          </h3>
                          <p className="mt-1 text-[11px] text-zinc-500 tabular-nums">
                            {item.soldCountLabel}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-zinc-100">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm sm:text-base font-bold text-[#EE4D2D] tabular-nums leading-tight">
                            {item.priceText}
                          </span>
                          {(() => {
                            const itemName =
                              sanitizeProductText(item.name, { field: 'title' }) || item.name;
                            const itemSlug = getProductSlug(item);
                            const itemMeta = {
                              productId: item.sku || itemSlug,
                              productName: itemName,
                              category: item.categoryName,
                              price: item.salePrice > 0 ? item.salePrice : undefined,
                              clickLocation: 'product_card' as const,
                            };
                            const { finalUrl, subId } = getBuyLink(item.affiliateUrl, itemMeta);
                            return (
                              <a
                                href={finalUrl}
                                data-affiliate="true"
                                data-product-id={itemSlug}
                                data-product-name={itemName}
                                data-category={item.categoryName}
                                data-price={item.salePrice > 0 ? String(item.salePrice) : undefined}
                                data-sku={item.sku}
                                data-click-location="product_card"
                                data-sub-id={subId}
                                target="_blank"
                                rel="nofollow sponsored noopener noreferrer"
                                onClick={(e) => handleBuyLinkClick(e, item.affiliateUrl, itemMeta)}
                                className="affiliate-cta inline-flex items-center justify-center gap-1 min-h-[36px] px-3.5 py-1.5 bg-[#EE4D2D] hover:bg-[#D73211] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
                              >
                                <span>Mua ngay</span>
                                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              </a>
                            );
                          })()}
                        </div>
                        {formatPriceReferenceNote(item.priceUpdatedAt) && (
                          <p className="mt-1.5 text-[11px] text-zinc-500 leading-snug">
                            {formatPriceReferenceNote(item.priceUpdatedAt)}
                          </p>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            ) : (
              <div className="w-full bg-white rounded-2xl border border-zinc-200/85 min-h-[300px] flex flex-col items-center justify-center text-center p-6 text-zinc-500">
                <ShoppingBag className="w-8 h-8 text-zinc-400 mb-2" aria-hidden="true" />
                <p className="text-sm font-medium">Hiện chưa có sản phẩm nổi bật.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

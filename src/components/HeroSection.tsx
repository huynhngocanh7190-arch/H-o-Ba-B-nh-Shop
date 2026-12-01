import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUpRight, ShieldCheck, ShoppingBag } from 'lucide-react';
import {
  ProductItem,
  SITE_CONFIG,
  calcDiscountPercent,
  formatVnd,
} from '../data/affiliateCatalog';

interface HeroSectionProps {
  products: ProductItem[];
  loading: boolean;
}

export function HeroSection({ products, loading }: HeroSectionProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [imageErrors, setImageErrors] = useState<Record<string, boolean>>({});

  const featuredProducts = useMemo(() => {
    if (products.length === 0) return [];

    const withImages = products.filter((p) => Boolean(p.image) && p.salePrice > 0);
    const pool = withImages.length >= 3 ? withImages : products;

    const picks: ProductItem[] = [];
    const usedCategories = new Set<string>();

    // Ưu tiên 1 sản phẩm Xe điện ba bánh bán chạy nhất (đặc trưng thương hiệu Hào Ba Bánh)
    const threeWheelTop = [...pool]
      .filter((p) => p.categorySlug.includes('ba-banh'))
      .sort((a, b) => b.soldCountNumber - a.soldCountNumber)[0];

    if (threeWheelTop) {
      picks.push(threeWheelTop);
      usedCategories.add(threeWheelTop.categorySlug);
    }

    // Bổ sung các sản phẩm bán chạy nhất từ các danh mục khác nhau
    const bySold = [...pool].sort((a, b) => b.soldCountNumber - a.soldCountNumber);
    for (const item of bySold) {
      if (picks.length >= 3) break;
      if (!usedCategories.has(item.categorySlug)) {
        picks.push(item);
        usedCategories.add(item.categorySlug);
      }
    }

    // Nếu danh mục ít hơn 3, lấy thêm sản phẩm bất kỳ chưa trùng ID
    for (const item of pool) {
      if (picks.length >= 3) break;
      if (!picks.some((p) => p.id === item.id)) {
        picks.push(item);
      }
    }

    return picks;
  }, [products]);

  const safeIndex = activeIndex < featuredProducts.length ? activeIndex : 0;
  const activeProduct = featuredProducts[safeIndex];
  const discount = activeProduct
    ? calcDiscountPercent(activeProduct.originalPrice, activeProduct.salePrice)
    : 0;
  const hasImageError = activeProduct
    ? Boolean(imageErrors[activeProduct.id]) || !activeProduct.image
    : false;

  return (
    <section
      id="top"
      className="bg-[#F7F7F8] border-b border-zinc-200/70 py-10 sm:py-14 lg:py-16"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left Column: Value Proposition & Primary CTA */}
          <div className="lg:col-span-6 flex flex-col justify-center">
            <div className="inline-flex items-center gap-2 self-start bg-white border border-zinc-200/90 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold text-zinc-800 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <ShieldCheck className="w-4 h-4 text-[#EE4D2D] shrink-0" aria-hidden="true" />
              <span>{SITE_CONFIG.heroBadge}</span>
            </div>

            <h1 className="mt-5 font-display text-[2rem] sm:text-[2.625rem] lg:text-[3.125rem] font-bold tracking-tight leading-[1.12] text-zinc-900 [text-wrap:balance]">
              {SITE_CONFIG.heroTitle}
            </h1>

            <p className="mt-4 text-base sm:text-lg text-zinc-600 leading-relaxed max-w-xl">
              {SITE_CONFIG.heroSubtitle}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-4">
              <a
                href="#catalog"
                className="inline-flex items-center justify-center gap-2.5 min-h-[48px] px-7 py-3.5 bg-[#EE4D2D] hover:bg-[#D73211] active:scale-[0.99] text-white font-semibold text-base rounded-xl shadow-[0_6px_20px_-6px_rgba(238,77,45,0.55)] transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EE4D2D]"
              >
                <span>{SITE_CONFIG.heroCtaText}</span>
                <ArrowDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-zinc-500">
              <span>Không cần đăng nhập</span>
              <span aria-hidden="true">·</span>
              <span>Không thu thập dữ liệu</span>
              <span aria-hidden="true">·</span>
              <span>{SITE_CONFIG.lastUpdatedLabel}</span>
            </div>
          </div>

          {/* Right Column: Featured Deal Spotlight */}
          <div className="lg:col-span-6 flex">
            <div className="w-full bg-white rounded-2xl border border-zinc-200/80 shadow-[0_10px_30px_-14px_rgba(17,24,39,0.1)] p-4 sm:p-5 flex flex-col justify-between">
              {loading && !activeProduct ? (
                <div className="animate-pulse flex flex-col justify-between h-full min-h-[380px]">
                  <div>
                    <div className="h-5 w-40 bg-zinc-200 rounded mb-3" />
                    <div className="aspect-square lg:max-h-[380px] w-full rounded-xl bg-zinc-200" />
                  </div>
                  <div className="mt-4 pt-3 border-t border-zinc-100 flex items-center justify-between gap-4">
                    <div className="space-y-2 flex-1">
                      <div className="h-3 w-32 bg-zinc-200 rounded" />
                      <div className="h-5 w-3/4 bg-zinc-200 rounded" />
                      <div className="h-6 w-28 bg-zinc-200 rounded" />
                    </div>
                    <div className="h-11 w-28 bg-zinc-200 rounded-xl" />
                  </div>
                </div>
              ) : activeProduct ? (
                <>
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                        Deal tiêu biểu hôm nay
                      </span>
                      <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-lg">
                        {featuredProducts.map((item, idx) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setActiveIndex(idx)}
                            aria-label={`Xem deal nổi bật ${idx + 1}: ${item.name}`}
                            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                              idx === safeIndex
                                ? 'bg-white text-zinc-900 shadow-xs'
                                : 'text-zinc-500 hover:text-zinc-900'
                            }`}
                          >
                            0{idx + 1}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="relative aspect-square lg:max-h-[380px] w-full rounded-xl overflow-hidden bg-white border border-zinc-100">
                      {hasImageError ? (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-6 text-center bg-gradient-to-br from-zinc-100 to-zinc-200/70">
                          <ShoppingBag className="w-8 h-8 text-zinc-400" aria-hidden="true" />
                          <span className="text-sm font-medium text-zinc-600 line-clamp-2">
                            {activeProduct.name}
                          </span>
                        </div>
                      ) : (
                        <img
                          src={activeProduct.image}
                          alt={activeProduct.name}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setImageErrors((prev) => ({
                              ...prev,
                              [activeProduct.id]: true,
                            }))
                          }
                          className="w-full h-full object-contain p-1"
                        />
                      )}
                      <span className="absolute top-3 left-3 bg-[#EE4D2D] text-white text-xs font-semibold px-2.5 py-1 rounded-md">
                        {activeProduct.badge}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-zinc-100">
                    <div className="min-w-0">
                      <p className="text-xs text-zinc-500 truncate">
                        {activeProduct.categoryName} · {activeProduct.soldCountLabel}
                      </p>
                      <p className="mt-0.5 text-sm sm:text-base font-semibold text-zinc-900 truncate">
                        {activeProduct.name}
                      </p>
                      <div className="mt-1 flex items-baseline gap-2.5 tabular-nums">
                        <span className="text-lg font-bold text-[#EE4D2D]">
                          {activeProduct.priceText}
                        </span>
                        {activeProduct.originalPrice && (
                          <span className="text-xs text-zinc-400 line-through">
                            {formatVnd(activeProduct.originalPrice)}
                          </span>
                        )}
                        {discount > 0 && (
                          <span className="text-xs font-semibold text-[#EE4D2D]">
                            -{discount}%
                          </span>
                        )}
                      </div>
                    </div>

                    <a
                      href={activeProduct.affiliateUrl}
                      target="_blank"
                      rel="noopener noreferrer sponsored"
                      onClick={() => window.gtag_report_conversion?.()}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-5 py-2.5 bg-zinc-900 hover:bg-[#EE4D2D] text-white text-sm font-semibold rounded-xl transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
                    >
                      <span>Mua Ngay</span>
                      <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </a>
                  </div>
                </>
              ) : (
                <div className="min-h-[320px] flex flex-col items-center justify-center text-center p-6 text-zinc-500">
                  <ShoppingBag className="w-8 h-8 text-zinc-400 mb-2" aria-hidden="true" />
                  <p className="text-sm font-medium">Hiện chưa có sản phẩm nổi bật.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

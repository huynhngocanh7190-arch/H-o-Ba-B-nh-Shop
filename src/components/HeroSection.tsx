import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ShieldCheck, ShoppingBag } from 'lucide-react';
import {
  ProductItem,
  SITE_CONFIG,
  formatPriceReferenceNote,
  getProductSlug,
  getShopeeThumbnailUrl,
} from '../data/affiliateCatalog';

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
  const [imageStages, setImageStages] = useState<
    Record<string, 'thumb' | 'orig' | 'failed'>
  >({});

  const featuredProducts = useMemo(() => {
    if (products.length === 0) return [];

    const withImages = products.filter((p) => Boolean(p.image) && p.salePrice > 0);
    const pool = withImages.length >= 3 ? withImages : products;

    const picks: ProductItem[] = [];
    const usedCategories = new Set<string>();

    // 1. Ưu tiên tuyệt đối các sản phẩm được ghim thủ công qua cột "Tiêu điểm" (1, 2, 3 hoặc x/có)
    const pinned = products
      .filter((p) => typeof p.featuredOrder === 'number' && p.featuredOrder > 0)
      .sort((a, b) => {
        const orderDiff = (a.featuredOrder ?? 999) - (b.featuredOrder ?? 999);
        if (orderDiff !== 0) return orderDiff;
        return b.soldCountNumber - a.soldCountNumber;
      });

    for (const item of pinned) {
      if (picks.length >= 3) break;
      if (!picks.some((p) => p.id === item.id)) {
        picks.push(item);
        usedCategories.add(item.categorySlug);
      }
    }

    // 2. Nếu chưa đủ 3 sản phẩm ghim, tự động lấp chỗ trống theo quy tắc cũ
    if (picks.length < 3 && !picks.some((p) => p.categorySlug.includes('ba-banh'))) {
      const threeWheelTop = [...pool]
        .filter((p) => p.categorySlug.includes('ba-banh') && !picks.some((x) => x.id === p.id))
        .sort((a, b) => b.soldCountNumber - a.soldCountNumber)[0];

      if (threeWheelTop) {
        picks.push(threeWheelTop);
        usedCategories.add(threeWheelTop.categorySlug);
      }
    }

    const bySold = [...pool].sort((a, b) => b.soldCountNumber - a.soldCountNumber);
    for (const item of bySold) {
      if (picks.length >= 3) break;
      if (!usedCategories.has(item.categorySlug) && !picks.some((p) => p.id === item.id)) {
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

  const renderThumb = (
    item: ProductItem,
    sizesClass: string,
    width: number,
    height: number,
    isLcp = false,
  ) => {
    const stage = imageStages[item.id] ?? 'thumb';
    const targetThumbWidth = isLcp ? 320 : Math.min(320, Math.max(160, width * 2));
    const thumbUrl = item.image ? getShopeeThumbnailUrl(item.image, targetThumbWidth) : '';
    const activeSrc = stage === 'thumb' && thumbUrl ? thumbUrl : item.image;
    const failed = stage === 'failed' || !item.image;
    if (failed) {
      return (
        <div
          className={`${sizesClass} bg-zinc-100 flex items-center justify-center p-3 text-center`}
        >
          <ShoppingBag className="w-7 h-7 text-zinc-600" aria-hidden="true" />
        </div>
      );
    }
    return (
      <img
        src={activeSrc}
        alt={item.name}
        width={width}
        height={height}
        loading="eager"
        decoding="async"
        fetchPriority={isLcp ? 'high' : undefined}
        referrerPolicy="no-referrer"
        onError={() =>
          setImageStages((prev) => {
            const current = prev[item.id] ?? 'thumb';
            if (current === 'thumb' && thumbUrl && thumbUrl !== item.image) {
              return { ...prev, [item.id]: 'orig' };
            }
            return { ...prev, [item.id]: 'failed' };
          })
        }
        className={`${sizesClass} object-contain bg-white p-1`}
      />
    );
  };

  return (
    <section
      id="top"
      className="bg-[#F8F8FA] border-b border-zinc-200/80 lg:py-14"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-8 items-stretch">
          {/* Left Column: Storefront Brand Proposition — dominates mobile above-the-fold so LCP locks onto h1 */}
          <div className="lg:col-span-5 min-h-[calc(100svh-3.5rem)] lg:min-h-0 py-10 sm:py-12 lg:py-0 flex flex-col justify-center">
            <div className="inline-flex items-center gap-2 self-start bg-white border border-zinc-200/90 px-3 py-1.5 rounded-lg text-xs font-semibold text-zinc-800">
              <ShieldCheck className="w-4 h-4 text-[#C63012] shrink-0" aria-hidden="true" />
              <span>{SITE_CONFIG.heroBadge}</span>
            </div>

            <h1 className="mt-5 font-display text-[2.5rem] sm:text-[2.65rem] lg:text-[2.75rem] font-bold tracking-tight leading-[1.1] text-zinc-900 [text-wrap:balance]">
              {SITE_CONFIG.heroTitle}
            </h1>

            <p className="mt-4 text-base text-zinc-600 leading-relaxed max-w-lg">
              {SITE_CONFIG.heroSubtitle}
            </p>

            <div className="mt-7 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
              <button
                type="button"
                onClick={() => scrollToSection('catalog')}
                className="inline-flex items-center justify-center gap-2 min-h-[50px] sm:min-h-[46px] px-6 py-3 bg-[#C93818] hover:bg-[#A82D12] active:scale-[0.99] text-white font-semibold text-base sm:text-sm rounded-xl shadow-[0_6px_20px_-6px_rgba(201,56,24,0.45)] transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C93818] cursor-pointer"
              >
                <span>{SITE_CONFIG.heroCtaText}</span>
                <ArrowDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('categories')}
                className="inline-flex items-center justify-center min-h-[48px] sm:min-h-[46px] px-5 py-3 bg-white hover:bg-zinc-100 text-zinc-800 border border-zinc-200 font-semibold sm:font-medium text-sm rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Khám phá danh mục
              </button>
            </div>

            {/* Static quick-jump hints on mobile — zero network wait, balances above-the-fold layout */}
            <div className="lg:hidden mt-8 pt-6 border-t border-zinc-200/80">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-600 mb-3">
                Ngành hàng nổi bật
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => scrollToSection('featured-picks')}
                  className="px-3.5 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-semibold text-zinc-800 hover:border-[#C93818] hover:text-[#C63012] transition-colors cursor-pointer"
                >
                  Tiêu điểm hôm nay
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('catalog')}
                  className="px-3.5 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-semibold text-zinc-800 hover:border-[#C93818] hover:text-[#C63012] transition-colors cursor-pointer"
                >
                  Xe điện 3 bánh
                </button>
                <Link
                  to="/blog"
                  className="px-3.5 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-semibold text-zinc-800 hover:border-[#C93818] hover:text-[#C63012] transition-colors"
                >
                  Kinh nghiệm mua hàng
                </Link>
              </div>
            </div>
          </div>

          {/* Right Column: Memories-style 1+2 Curated Showcase Bento (below fold on mobile) */}
          <div id="featured-picks" className="lg:col-span-7 flex pb-10 lg:pb-0 scroll-mt-16">
            {loading && featuredProducts.length === 0 ? (
              <div className="w-full grid grid-cols-1 sm:grid-cols-12 gap-4 animate-pulse">
                <div className="sm:col-span-7 bg-white rounded-2xl border border-zinc-200/85 p-4 flex flex-col justify-between min-h-[420px]">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <div className="h-4 w-32 bg-zinc-200 rounded" />
                      <div className="h-4 w-16 bg-zinc-200 rounded" />
                    </div>
                    <div className="aspect-square max-h-[250px] mx-auto w-full rounded-xl bg-zinc-200/80" />
                  </div>
                  <div className="mt-3 pt-3 border-t border-zinc-100 space-y-2">
                    <div className="h-3.5 w-2/5 bg-zinc-200 rounded" />
                    <div className="h-4 w-full bg-zinc-200 rounded" />
                    <div className="h-4 w-3/4 bg-zinc-200 rounded" />
                    <div className="h-6 w-28 bg-zinc-200 rounded mt-1" />
                  </div>
                </div>
                <div className="sm:col-span-5 grid grid-cols-1 gap-4">
                  {[0, 1].map((idx) => (
                    <div
                      key={idx}
                      className="bg-white rounded-2xl border border-zinc-200/85 p-3.5 flex flex-col justify-between min-h-[196px]"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-20 h-20 rounded-xl bg-zinc-200/80 shrink-0" />
                        <div className="min-w-0 flex-1 space-y-2 pt-1">
                          <div className="h-3 w-2/3 bg-zinc-200 rounded" />
                          <div className="h-3.5 w-full bg-zinc-200 rounded" />
                          <div className="h-3.5 w-4/5 bg-zinc-200 rounded" />
                          <div className="h-3 w-1/2 bg-zinc-200 rounded" />
                        </div>
                      </div>
                      <div className="mt-3 pt-2.5 border-t border-zinc-100">
                        <div className="h-5 w-24 bg-zinc-200 rounded" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : primaryDeal ? (
              <div className="w-full grid grid-cols-1 sm:grid-cols-12 gap-4">
                {/* Main Flagship Deal */}
                <article className="sm:col-span-7 bg-white rounded-2xl border border-zinc-200/85 p-4 flex flex-col justify-between transition-shadow duration-200 hover:shadow-[0_12px_28px_-14px_rgba(17,24,39,0.14)]">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className="text-xs font-semibold uppercase tracking-wide text-zinc-600">
                        Tiêu điểm hôm nay
                      </span>
                      {primaryDeal.badge && (
                        <span className="text-xs font-semibold text-[#C63012]">
                          {primaryDeal.badge}
                        </span>
                      )}
                    </div>

                    <Link
                      to={`/san-pham/${getProductSlug(primaryDeal)}`}
                      state={{ product: primaryDeal }}
                      onClick={() => onSelectProduct?.(primaryDeal)}
                      className="block relative aspect-square max-h-[250px] mx-auto w-full rounded-xl overflow-hidden bg-white border border-zinc-100"
                    >
                      {renderThumb(primaryDeal, 'w-full h-full', 320, 320, true)}
                    </Link>
                  </div>

                  <div className="mt-3 pt-3 border-t border-zinc-100">
                    <p className="text-xs text-zinc-600 truncate">
                      {primaryDeal.categoryName} · {primaryDeal.soldCountLabel}
                    </p>
                    <h2 className="mt-1 font-display text-sm sm:text-base font-semibold text-zinc-900 line-clamp-2 min-h-[2.5rem]">
                      <Link
                        to={`/san-pham/${getProductSlug(primaryDeal)}`}
                        state={{ product: primaryDeal }}
                        onClick={() => onSelectProduct?.(primaryDeal)}
                        className="hover:text-[#C63012] transition-colors"
                      >
                        {primaryDeal.name}
                      </Link>
                    </h2>
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2.5">
                      <span className="text-lg font-bold text-[#C63012] tabular-nums leading-tight">
                        {primaryDeal.priceText}
                      </span>
                    </div>
                    {formatPriceReferenceNote(primaryDeal.priceUpdatedAt) && (
                      <p className="mt-1.5 text-[11px] text-zinc-600 leading-snug">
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
                          {renderThumb(item, 'w-full h-full', 80, 80, false)}
                        </Link>
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-medium text-zinc-600 truncate">
                            {item.categoryName}
                          </p>
                          <h3 className="mt-0.5 text-xs sm:text-sm font-semibold text-zinc-900 line-clamp-2 leading-snug">
                            <Link
                              to={`/san-pham/${getProductSlug(item)}`}
                              state={{ product: item }}
                              onClick={() => onSelectProduct?.(item)}
                              className="hover:text-[#C63012] transition-colors"
                            >
                              {item.name}
                            </Link>
                          </h3>
                          <p className="mt-1 text-[11px] text-zinc-600 tabular-nums">
                            {item.soldCountLabel}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-zinc-100">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm sm:text-base font-bold text-[#C63012] tabular-nums leading-tight">
                            {item.priceText}
                          </span>
                        </div>
                        {formatPriceReferenceNote(item.priceUpdatedAt) && (
                          <p className="mt-1.5 text-[11px] text-zinc-600 leading-snug">
                            {formatPriceReferenceNote(item.priceUpdatedAt)}
                          </p>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            ) : (
              <div className="w-full bg-white rounded-2xl border border-zinc-200/85 min-h-[300px] flex flex-col items-center justify-center text-center p-6 text-zinc-600">
                <ShoppingBag className="w-8 h-8 text-zinc-600 mb-2" aria-hidden="true" />
                <p className="text-sm font-medium">Hiện chưa có sản phẩm nổi bật.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

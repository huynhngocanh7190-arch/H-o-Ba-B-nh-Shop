import { Suspense, type TouchEvent, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Expand,
  ExternalLink,
  ShieldCheck,
  ShoppingBag,
  X,
} from 'lucide-react';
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
import { ProductCard } from './ProductCard';

const BlogMarkdownContent = lazy(() =>
  import('./BlogMarkdownContent').then((m) => ({ default: m.BlogMarkdownContent })),
);

function formatProductMarkdown(raw: string): string {
  const lines = String(raw || '').replace(/\r\n?/g, '\n').split('\n');
  const out: string[] = [];
  const isStructuredLine = (line: string): boolean =>
    /^(?:#{1,6}\s|[-*+]\s|\d+\.\s|>\s|\|)/.test(line.trim());

  for (let i = 0; i < lines.length; i++) {
    const current = lines[i].trim();
    if (!current) {
      if (out.length > 0 && out[out.length - 1] !== '') {
        out.push('');
      }
      continue;
    }

    const prev = out.length > 0 ? out[out.length - 1] : '';
    const prevIsStructured = Boolean(prev) && isStructuredLine(prev);
    const currIsStructured = isStructuredLine(current);
    const isImageLine = /^!\[[^\]]*\]\(https?:\/\/[^)]+\)$/i.test(current);
    const prevIsImageLine = /^!\[[^\]]*\]\(https?:\/\/[^)]+\)$/i.test(prev);

    if (
      prev !== '' &&
      (isImageLine || prevIsImageLine || !(prevIsStructured && currIsStructured))
    ) {
      out.push('');
    }
    out.push(current);
  }

  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

interface ProductDetailPageProps {
  product: ProductItem;
  allProducts: ProductItem[];
  onSelectProduct?: (product: ProductItem) => void;
}

const BADGE_STYLES: Record<ProductBadge, string> = {
  'Deal hot': 'bg-[#C93818] text-white',
  'Bán chạy': 'bg-zinc-900 text-white',
  'Giảm sâu': 'bg-[#B91C1C] text-white',
};

function extractTitleHighlights(name: string): string[] {
  const parts = name
    .split(/[,|]+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 3);
  return parts.length > 1 ? parts : [];
}

export function ProductDetailPage({
  product,
  allProducts,
  onSelectProduct,
}: ProductDetailPageProps) {
  const galleryImages = useMemo(() => {
    if (product.images && product.images.length > 0) {
      return product.images;
    }
    return product.image ? [product.image] : [];
  }, [product.images, product.image]);

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [failedIndices, setFailedIndices] = useState<Record<number, boolean>>({});
  const [thumbUseOrig, setThumbUseOrig] = useState<Record<number, boolean>>({});
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const sliderRef = useRef<HTMLDivElement | null>(null);
  const programmaticScrollTimerRef = useRef<number | null>(null);
  const lightboxTouchStartXRef = useRef<number | null>(null);

  const scrollToImage = useCallback(
    (index: number, behavior: ScrollBehavior = 'smooth') => {
      if (galleryImages.length === 0) return;
      const clamped = Math.max(0, Math.min(index, galleryImages.length - 1));
      setActiveImageIndex(clamped);

      const el = sliderRef.current;
      if (el && el.clientWidth > 0) {
        if (programmaticScrollTimerRef.current !== null) {
          window.clearTimeout(programmaticScrollTimerRef.current);
        }
        programmaticScrollTimerRef.current = window.setTimeout(() => {
          programmaticScrollTimerRef.current = null;
        }, behavior === 'smooth' ? 400 : 80);

        el.scrollTo({ left: clamped * el.clientWidth, behavior });
      }
    },
    [galleryImages.length],
  );

  const handleSliderScroll = useCallback(() => {
    if (programmaticScrollTimerRef.current !== null) return;
    const el = sliderRef.current;
    if (!el || el.clientWidth <= 0) return;
    const nextIndex = Math.round(el.scrollLeft / el.clientWidth);
    const clamped = Math.max(0, Math.min(nextIndex, galleryImages.length - 1));
    if (clamped !== activeImageIndex) {
      setActiveImageIndex(clamped);
    }
  }, [activeImageIndex, galleryImages.length]);

  useEffect(() => {
    return () => {
      if (programmaticScrollTimerRef.current !== null) {
        window.clearTimeout(programmaticScrollTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setActiveImageIndex(0);
    setFailedIndices({});
    setThumbUseOrig({});
    setLightboxOpen(false);
    if (sliderRef.current) {
      sliderRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
  }, [product.id]);

  const handlePrevImage = useCallback(() => {
    if (galleryImages.length <= 1) return;
    const prevIdx = (activeImageIndex - 1 + galleryImages.length) % galleryImages.length;
    scrollToImage(prevIdx, lightboxOpen ? 'auto' : 'smooth');
  }, [activeImageIndex, galleryImages.length, lightboxOpen, scrollToImage]);

  const handleNextImage = useCallback(() => {
    if (galleryImages.length <= 1) return;
    const nextIdx = (activeImageIndex + 1) % galleryImages.length;
    scrollToImage(nextIdx, lightboxOpen ? 'auto' : 'smooth');
  }, [activeImageIndex, galleryImages.length, lightboxOpen, scrollToImage]);

  const handleLightboxTouchStart = useCallback((e: TouchEvent<HTMLDivElement>) => {
    lightboxTouchStartXRef.current = e.touches[0]?.clientX ?? null;
  }, []);

  const handleLightboxTouchEnd = useCallback(
    (e: TouchEvent<HTMLDivElement>) => {
      if (lightboxTouchStartXRef.current === null || galleryImages.length <= 1) return;
      const endX = e.changedTouches[0]?.clientX ?? lightboxTouchStartXRef.current;
      const deltaX = endX - lightboxTouchStartXRef.current;
      lightboxTouchStartXRef.current = null;
      if (Math.abs(deltaX) >= 45) {
        if (deltaX < 0) handleNextImage();
        else handlePrevImage();
      }
    },
    [galleryImages.length, handleNextImage, handlePrevImage],
  );

  useEffect(() => {
    if (!lightboxOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      if (e.key === 'ArrowLeft') handlePrevImage();
      if (e.key === 'ArrowRight') handleNextImage();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxOpen, handlePrevImage, handleNextImage]);

  const activeImageUrl = galleryImages[activeImageIndex] || '';
  const activeImgFailed = Boolean(failedIndices[activeImageIndex]) || !activeImageUrl;

  const displayName = useMemo(
    () => sanitizeProductText(product.name, { field: 'title' }) || product.name,
    [product.name],
  );
  const displayDescription = useMemo(
    () =>
      product.description
        ? sanitizeProductText(product.description, { field: 'description' })
        : '',
    [product.description],
  );
  const productSlug = getProductSlug(product);
  const primaryBuyMeta = {
    productId: product.sku || productSlug,
    productName: displayName,
    category: product.categoryName,
    price: product.salePrice > 0 ? product.salePrice : undefined,
    clickLocation: 'product_detail' as const,
  };
  const stickyBuyMeta = {
    ...primaryBuyMeta,
    clickLocation: 'sticky_mobile' as const,
  };
  const primaryBuyLink = getBuyLink(product.affiliateUrl, primaryBuyMeta);
  const stickyBuyLink = getBuyLink(product.affiliateUrl, stickyBuyMeta);
  const discountPercent = calcDiscountPercent(product.originalPrice, product.salePrice);
  const titleHighlights = useMemo(() => extractTitleHighlights(displayName), [displayName]);

  const relatedProducts = useMemo(() => {
    return allProducts
      .filter((item) => item.categorySlug === product.categorySlug && item.id !== product.id)
      .sort((a, b) => b.soldCountNumber - a.soldCountNumber)
      .slice(0, 6);
  }, [allProducts, product.categorySlug, product.id]);

  return (
    <div className="bg-[#F8F8FA] min-h-[70vh] pb-24 lg:pb-14">
      {/* Breadcrumb Bar */}
      <div className="bg-white border-b border-zinc-200/80">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-3 flex items-center gap-1.5 text-xs sm:text-sm text-zinc-600 overflow-x-auto">
          <Link
            to="/"
            className="hover:text-[#C63012] transition-colors whitespace-nowrap shrink-0 font-medium text-zinc-700"
          >
            Trang chủ
          </Link>
          <ChevronRight className="w-3.5 h-3.5 shrink-0 text-zinc-600" aria-hidden="true" />
          {product.industrySlug &&
            product.industryName &&
            product.industrySlug !== product.categorySlug && (
              <>
                <Link
                  to={`/danh-muc/${product.industrySlug}`}
                  className="hover:text-[#C63012] transition-colors whitespace-nowrap shrink-0"
                >
                  {product.industryName}
                </Link>
                <ChevronRight className="w-3.5 h-3.5 shrink-0 text-zinc-600" aria-hidden="true" />
              </>
            )}
          <Link
            to={`/danh-muc/${product.categorySlug}`}
            className="hover:text-[#C63012] transition-colors whitespace-nowrap shrink-0"
          >
            {product.categoryName}
          </Link>
          <ChevronRight className="w-3.5 h-3.5 shrink-0 text-zinc-600" aria-hidden="true" />
          <span className="text-zinc-900 font-medium truncate">{displayName}</span>
        </div>
      </div>

      {/* Main Product Container */}
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
        <Link
          to={`/danh-muc/${product.categorySlug}`}
          className="mb-5 inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-zinc-600 hover:text-[#C63012] transition-colors whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Quay lại danh sách sản phẩm</span>
        </Link>

        {/* Contiguous Purchase Module: Sticky 4-Image Gallery Left + Purchase Info Right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left: Product Gallery */}
          <div className="lg:col-span-6 lg:sticky lg:top-20">
            <div className="group relative aspect-square w-full bg-white rounded-2xl border border-zinc-200/85 overflow-hidden">
              {galleryImages.length === 0 ? (
                <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-8 text-center bg-gradient-to-br from-zinc-100 to-zinc-200/70">
                  <ShoppingBag className="w-12 h-12 text-zinc-600" aria-hidden="true" />
                  <span className="text-sm sm:text-base font-medium text-zinc-600 max-w-sm">
                    {displayName}
                  </span>
                </div>
              ) : (
                <div
                  ref={sliderRef}
                  onScroll={handleSliderScroll}
                  className="flex w-full h-full overflow-x-auto snap-x snap-mandatory overscroll-x-contain no-scrollbar lg:overflow-hidden"
                  aria-label="Vuốt ngang để xem thêm ảnh sản phẩm"
                >
                  {galleryImages.map((imgUrl, idx) => {
                    const slideFailed = Boolean(failedIndices[idx]) || !imgUrl;
                    return (
                      <div
                        key={`${product.id}-slide-${idx}`}
                        className="w-full h-full shrink-0 snap-center snap-always"
                      >
                        {slideFailed ? (
                          <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-8 text-center bg-gradient-to-br from-zinc-100 to-zinc-200/70">
                            <ShoppingBag className="w-12 h-12 text-zinc-600" aria-hidden="true" />
                            <span className="text-sm sm:text-base font-medium text-zinc-600 max-w-sm">
                              {displayName}
                            </span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveImageIndex(idx);
                              setLightboxOpen(true);
                            }}
                            aria-label={`Phóng to hình ảnh ${idx + 1} của sản phẩm`}
                            className="w-full h-full block cursor-zoom-in focus-visible:outline-2 focus-visible:outline-[#EE4D2D]"
                          >
                            <img
                              src={imgUrl}
                              alt={`${displayName} - Hình ${idx + 1}`}
                              width={600}
                              height={600}
                              loading={idx === 0 ? 'eager' : 'lazy'}
                              decoding="async"
                              fetchPriority={idx === 0 ? 'high' : undefined}
                              draggable={false}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setFailedIndices((prev) => ({ ...prev, [idx]: true }))
                              }
                              className="w-full h-full object-contain p-3 sm:p-4 select-none"
                            />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {product.badge && (
                <span
                  className={`absolute top-4 left-4 text-xs font-semibold px-3 py-1 rounded-md shadow-xs pointer-events-none ${BADGE_STYLES[product.badge]}`}
                >
                  {product.badge}
                </span>
              )}

              {!activeImgFailed && (
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label="Phóng to ảnh"
                  className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-white/90 hover:bg-white border border-zinc-200/80 text-zinc-700 flex items-center justify-center shadow-xs transition-colors"
                >
                  <Expand className="w-4 h-4" aria-hidden="true" />
                </button>
              )}

              {galleryImages.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={handlePrevImage}
                    aria-label="Ảnh trước"
                    className="hidden lg:flex absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white border border-zinc-200/85 text-zinc-800 items-center justify-center shadow-sm transition-all opacity-0 group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextImage}
                    aria-label="Ảnh tiếp theo"
                    className="hidden lg:flex absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white border border-zinc-200/85 text-zinc-800 items-center justify-center shadow-sm transition-all opacity-0 group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" aria-hidden="true" />
                  </button>
                  <span className="absolute bottom-3.5 right-3.5 px-2.5 py-1 rounded-full bg-zinc-900/70 text-white text-xs font-medium tabular-nums pointer-events-none">
                    {activeImageIndex + 1}/{galleryImages.length}
                  </span>
                </>
              )}
            </div>

            {/* Mobile Swipe Pagination Dots */}
            {galleryImages.length > 1 && (
              <div
                className="mt-3 flex lg:hidden items-center justify-center gap-2"
                aria-label="Chọn nhanh vị trí ảnh"
              >
                {galleryImages.map((_, idx) => {
                  const isActive = idx === activeImageIndex;
                  return (
                    <button
                      key={`${product.id}-dot-${idx}`}
                      type="button"
                      aria-label={`Chuyển tới hình ${idx + 1}`}
                      aria-current={isActive ? 'true' : undefined}
                      onClick={() => scrollToImage(idx)}
                      className={`h-2 rounded-full transition-all duration-200 cursor-pointer ${
                        isActive ? 'w-6 bg-[#C93818]' : 'w-2 bg-zinc-300 hover:bg-zinc-400'
                      }`}
                    />
                  );
                })}
              </div>
            )}

            {/* Desktop Thumbnail Strip (hidden on mobile in favor of swipe) */}
            {galleryImages.length > 1 && (
              <div
                className="mt-3 hidden lg:grid grid-cols-4 gap-3"
                role="tablist"
                aria-label="Thư viện ảnh sản phẩm"
              >
                {galleryImages.map((imgUrl, idx) => {
                  const isActive = idx === activeImageIndex;
                  const thumbFailed = Boolean(failedIndices[idx]);
                  const thumbUrl = imgUrl ? getShopeeThumbnailUrl(imgUrl, 160) : '';
                  const activeThumbSrc =
                    !thumbUseOrig[idx] && thumbUrl ? thumbUrl : imgUrl;
                  return (
                    <button
                      key={`${product.id}-thumb-${idx}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-label={`Xem hình ${idx + 1}`}
                      onClick={() => scrollToImage(idx, 'auto')}
                      className={`relative aspect-square rounded-xl bg-white overflow-hidden border transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C93818] cursor-pointer ${
                        isActive
                          ? 'border-[#C93818] ring-2 ring-[#C93818]/25'
                          : 'border-zinc-200/85 hover:border-zinc-400 opacity-85 hover:opacity-100'
                      }`}
                    >
                      {thumbFailed ? (
                        <div className="w-full h-full flex items-center justify-center bg-zinc-100 text-zinc-600">
                          <ShoppingBag className="w-5 h-5" aria-hidden="true" />
                        </div>
                      ) : (
                        <img
                          src={activeThumbSrc}
                          alt={`${displayName} - Ảnh nhỏ ${idx + 1}`}
                          width={100}
                          height={100}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onError={() => {
                            if (!thumbUseOrig[idx] && thumbUrl && thumbUrl !== imgUrl) {
                              setThumbUseOrig((prev) => ({ ...prev, [idx]: true }));
                            } else {
                              setFailedIndices((prev) => ({ ...prev, [idx]: true }));
                            }
                          }}
                          className="w-full h-full object-contain p-1.5"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Contiguous Purchase Module */}
          <div className="lg:col-span-6 bg-white rounded-2xl border border-zinc-200/85 p-5 sm:p-7">
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-zinc-600">
              <span className="font-medium text-zinc-700">{product.categoryName}</span>
              <span aria-hidden="true">·</span>
              <span>{product.shopLabel}</span>
            </div>

            <h1 className="mt-3 font-display text-xl sm:text-2xl lg:text-[1.65rem] font-bold text-zinc-900 leading-snug [text-wrap:balance]">
              {displayName}
            </h1>

            {/* Price & Sold Count Box */}
            <div className="mt-5 p-4 sm:p-5 rounded-xl bg-[#F8F8FA] border border-zinc-200/70 tabular-nums">
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="text-2xl sm:text-3xl font-bold text-[#C63012] leading-tight">
                  {product.priceText}
                </span>
                {product.originalPrice && (
                  <span className="text-sm sm:text-base text-zinc-600 line-through">
                    {formatVnd(product.originalPrice)}
                  </span>
                )}
                {discountPercent > 0 && (
                  <span className="text-xs sm:text-sm font-semibold text-[#C63012]">
                    Giảm {discountPercent}%
                  </span>
                )}
              </div>

              {formatPriceReferenceNote(product.priceUpdatedAt) && (
                <p className="mt-1.5 text-xs text-zinc-600 leading-relaxed">
                  {formatPriceReferenceNote(product.priceUpdatedAt)}
                </p>
              )}

              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-zinc-600">
                <span className="font-medium text-zinc-800">{product.soldCountLabel}</span>
                {product.badge && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Phân loại: {product.badge}</span>
                  </>
                )}
                {product.groupOffers && product.groupOffers.length > 1 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-zinc-800">
                      {product.groupOffers.length} lựa chọn nơi bán
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Key Product Highlights */}
            {titleHighlights.length > 0 && (
              <div className="mt-5">
                <h2 className="font-display text-sm font-semibold text-zinc-900 mb-2.5">
                  Điểm nổi bật của sản phẩm
                </h2>
                <ul className="space-y-2 text-sm text-zinc-700">
                  {titleHighlights.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2
                        className="w-4 h-4 text-[#C63012] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Trust Assurances */}
            <div className="mt-6 pt-5 border-t border-zinc-100 space-y-2.5 text-xs sm:text-sm text-zinc-600">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#C63012] shrink-0" aria-hidden="true" />
                <span>Link Sản Phẩm Chính Hãng – Chuyển thẳng tới trang đặt hàng của nhà bán</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#C63012] shrink-0" aria-hidden="true" />
                <span>Không tăng giá, áp dụng đầy đủ mã giảm giá &amp; miễn phí vận chuyển</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#C63012] shrink-0" aria-hidden="true" />
                <span>
                  Hỗ trợ trả hàng/hoàn tiền 15 ngày minh bạch{' '}
                  <Link
                    to="/chinh-sach-tra-hang-hoan-tien"
                    className="font-semibold text-[#C63012] hover:underline"
                  >
                    (Xem chi tiết)
                  </Link>
                </span>
              </div>
            </div>

            {/* Primary Purchase CTA */}
            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <a
                href={primaryBuyLink.finalUrl}
                data-affiliate="true"
                data-product-id={productSlug}
                data-product-name={displayName}
                data-category={product.categoryName}
                data-price={product.salePrice > 0 ? String(product.salePrice) : undefined}
                data-sku={product.sku}
                data-click-location="product_detail"
                data-sub-id={primaryBuyLink.subId}
                target="_blank"
                rel="nofollow sponsored noopener noreferrer"
                onClick={(e) => handleBuyLinkClick(e, product.affiliateUrl, primaryBuyMeta)}
                className="affiliate-cta flex-1 min-h-[50px] px-6 py-3.5 bg-[#C93818] hover:bg-[#A82D12] active:scale-[0.99] text-white font-semibold text-base rounded-xl shadow-[0_6px_20px_-6px_rgba(238,77,45,0.5)] flex items-center justify-center gap-2 transition-all duration-150 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EE4D2D]"
              >
                <span>Mua trên Shopee</span>
                <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>

              <Link
                to={`/danh-muc/${product.categorySlug}`}
                className="min-h-[50px] px-5 py-3.5 bg-zinc-100 hover:bg-zinc-200/80 text-zinc-800 font-semibold text-sm rounded-xl transition-colors whitespace-nowrap shrink-0 inline-flex items-center justify-center"
              >
                Xem cùng danh mục
              </Link>
            </div>
          </div>
        </div>

        {/* Grouped Product Comparison Table: Other Sellers / Options */}
        {product.groupOffers && product.groupOffers.length > 1 && (
          <section
            aria-labelledby="seller-comparison-heading"
            className="mt-8 bg-white rounded-2xl border border-zinc-200/85 p-5 sm:p-8"
          >
            <div className="pb-4 border-b border-zinc-100">
              <h2
                id="seller-comparison-heading"
                className="font-display text-lg sm:text-xl font-bold text-zinc-900"
              >
                Các lựa chọn / Nơi bán uy tín khác
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-zinc-600">
                So sánh nhanh {product.groupOffers.length} gian hàng &amp; phiên bản cùng dòng sản
                phẩm theo giá bán và lượt mua thực tế.
              </p>
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block mt-5 border border-zinc-200/80 rounded-xl overflow-hidden">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F8F8FA] border-b border-zinc-200/80 text-xs font-semibold text-zinc-600">
                    <th scope="col" className="px-4 py-3">
                      Điểm khác biệt / Phiên bản
                    </th>
                    <th scope="col" className="px-4 py-3 whitespace-nowrap">
                      Giá bán
                    </th>
                    <th scope="col" className="px-4 py-3 whitespace-nowrap">
                      Lượt đã bán
                    </th>
                    <th scope="col" className="px-4 py-3 text-right whitespace-nowrap">
                      Nơi bán
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {product.groupOffers.map((offer) => (
                    <tr
                      key={offer.id}
                      className={
                        offer.isRepresentative
                          ? 'bg-[#FFF9F7]'
                          : 'bg-white hover:bg-[#F8F8FA]/70 transition-colors'
                      }
                    >
                      <td className="px-4 py-3.5 align-middle max-w-[440px]">
                        <div className="font-semibold text-zinc-900 leading-snug">
                          {offer.differenceLabel}
                        </div>
                        <div className="mt-0.5 text-xs text-zinc-600 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                          {offer.isRepresentative && (
                            <>
                              <span className="font-semibold text-[#C63012]">
                                Lựa chọn nổi bật
                              </span>
                              <span aria-hidden="true">·</span>
                            </>
                          )}
                          <span className="truncate max-w-[360px]">{offer.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-middle tabular-nums">
                        <div className="font-bold text-[#C63012] text-base leading-tight">
                          {offer.priceText}
                        </div>
                        {offer.originalPrice && (
                          <div className="text-xs text-zinc-600 line-through">
                            {formatVnd(offer.originalPrice)}
                          </div>
                        )}
                        {formatPriceReferenceNote(offer.priceUpdatedAt || product.priceUpdatedAt) && (
                          <p className="mt-1 text-[11px] font-normal text-zinc-600 leading-snug max-w-[230px]">
                            {formatPriceReferenceNote(offer.priceUpdatedAt || product.priceUpdatedAt)}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-middle whitespace-nowrap tabular-nums text-zinc-700 font-medium">
                        {offer.soldCountLabel}
                      </td>
                      <td className="px-4 py-3.5 align-middle text-right whitespace-nowrap">
                        {(() => {
                          const offerSlug = offer.originalSlug || productSlug;
                          const offerName =
                            sanitizeProductText(offer.name, { field: 'title' }) || displayName;
                          const offerMeta = {
                            productId: offer.sku || offerSlug,
                            productName: offerName,
                            category: product.categoryName,
                            price: offer.salePrice > 0 ? offer.salePrice : undefined,
                            clickLocation: 'compare_table' as const,
                          };
                          const { finalUrl, subId } = getBuyLink(offer.affiliateUrl, offerMeta);
                          return (
                            <a
                              href={finalUrl}
                              data-affiliate="true"
                              data-product-id={offerSlug}
                              data-product-name={offerName}
                              data-category={product.categoryName}
                              data-price={offer.salePrice > 0 ? String(offer.salePrice) : undefined}
                              data-sku={offer.sku}
                              data-click-location="compare_table"
                              data-sub-id={subId}
                              target="_blank"
                              rel="nofollow sponsored noopener noreferrer"
                              onClick={(e) => handleBuyLinkClick(e, offer.affiliateUrl, offerMeta)}
                              className={`affiliate-cta inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                                offer.isRepresentative
                                  ? 'bg-[#C93818] hover:bg-[#A82D12] text-white'
                                  : 'bg-white hover:bg-[#C93818] text-[#C63012] hover:text-white border border-[#C93818]/70'
                              }`}
                            >
                              <span>Xem sản phẩm</span>
                              <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            </a>
                          );
                        })()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards */}
            <div className="md:hidden mt-4 border border-zinc-200/80 rounded-xl overflow-hidden divide-y divide-zinc-200/80">
              {product.groupOffers.map((offer) => (
                <div
                  key={`${offer.id}-mobile`}
                  className={`p-4 space-y-2.5 ${
                    offer.isRepresentative ? 'bg-[#FFF9F7]' : 'bg-white'
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold text-zinc-900 leading-snug">
                      {offer.differenceLabel}
                    </div>
                    {offer.isRepresentative && (
                      <div className="mt-1 text-xs font-semibold text-[#C63012]">
                        Lựa chọn nổi bật
                      </div>
                    )}
                    <p className="mt-1 text-xs text-zinc-600 line-clamp-2">{offer.name}</p>
                  </div>

                  <div className="pt-1 space-y-1 tabular-nums">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-base font-bold text-[#C63012] leading-tight">
                          {offer.priceText}
                        </span>
                        {offer.originalPrice && (
                          <span className="ml-2 text-xs text-zinc-600 line-through">
                            {formatVnd(offer.originalPrice)}
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-medium text-zinc-600">
                        {offer.soldCountLabel}
                      </span>
                    </div>
                    {formatPriceReferenceNote(offer.priceUpdatedAt || product.priceUpdatedAt) && (
                      <p className="text-[11px] text-zinc-600 leading-snug">
                        {formatPriceReferenceNote(offer.priceUpdatedAt || product.priceUpdatedAt)}
                      </p>
                    )}
                  </div>

                  {(() => {
                    const offerSlug = offer.originalSlug || productSlug;
                    const offerName =
                      sanitizeProductText(offer.name, { field: 'title' }) || displayName;
                    const offerMeta = {
                      productId: offer.sku || offerSlug,
                      productName: offerName,
                      category: product.categoryName,
                      price: offer.salePrice > 0 ? offer.salePrice : undefined,
                      clickLocation: 'compare_table' as const,
                    };
                    const { finalUrl, subId } = getBuyLink(offer.affiliateUrl, offerMeta);
                    return (
                      <a
                        href={finalUrl}
                        data-affiliate="true"
                        data-product-id={offerSlug}
                        data-product-name={offerName}
                        data-category={product.categoryName}
                        data-price={offer.salePrice > 0 ? String(offer.salePrice) : undefined}
                        data-sku={offer.sku}
                        data-click-location="compare_table"
                        data-sub-id={subId}
                        target="_blank"
                        rel="nofollow sponsored noopener noreferrer"
                        onClick={(e) => handleBuyLinkClick(e, offer.affiliateUrl, offerMeta)}
                        className={`affiliate-cta w-full min-h-[42px] px-4 py-2 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                          offer.isRepresentative
                            ? 'bg-[#C93818] hover:bg-[#A82D12] text-white'
                            : 'bg-white hover:bg-[#C93818] text-[#C63012] hover:text-white border border-[#C93818]/70'
                        }`}
                      >
                        <span>Xem sản phẩm</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      </a>
                    );
                  })()}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Optional Pros & Cons Section (hidden when empty) */}
        {((product.pros && product.pros.length > 0) ||
          (product.cons && product.cons.length > 0)) && (
          <section className="mt-8 bg-white rounded-2xl border border-zinc-200/85 p-5 sm:p-8">
            <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900 pb-4 border-b border-zinc-100">
              Đánh giá nhanh: Ưu &amp; Nhược điểm
            </h2>

            <div
              className={`mt-5 grid grid-cols-1 ${
                product.pros?.length && product.cons?.length ? 'md:grid-cols-2' : ''
              } gap-5`}
            >
              {product.pros && product.pros.length > 0 && (
                <div className="rounded-xl bg-emerald-50/45 border border-emerald-200/70 p-4 sm:p-5">
                  <h3 className="font-display text-sm sm:text-base font-bold text-emerald-900">
                    Ưu điểm nổi bật
                  </h3>
                  <ul className="mt-3 space-y-2.5 text-sm text-zinc-700 leading-relaxed">
                    {product.pros.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <CheckCircle2
                          className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {product.cons && product.cons.length > 0 && (
                <div className="rounded-xl bg-amber-50/45 border border-amber-200/75 p-4 sm:p-5">
                  <h3 className="font-display text-sm sm:text-base font-bold text-amber-900">
                    Nhược điểm cần lưu ý
                  </h3>
                  <ul className="mt-3 space-y-2.5 text-sm text-zinc-700 leading-relaxed">
                    {product.cons.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <AlertCircle
                          className="w-4 h-4 text-amber-600 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Optional Technical Specs Table (hidden when empty) */}
        {product.specs && product.specs.length > 0 && (
          <section className="mt-8 bg-white rounded-2xl border border-zinc-200/85 p-5 sm:p-8">
            <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900 pb-4 border-b border-zinc-100">
              Thông số kỹ thuật
            </h2>

            <div className="mt-5 border border-zinc-200/80 rounded-xl overflow-hidden">
              <table className="w-full text-left border-collapse text-sm">
                <tbody className="divide-y divide-zinc-100">
                  {product.specs.map((spec, idx) => (
                    <tr
                      key={`${spec.label}-${idx}`}
                      className={idx % 2 === 0 ? 'bg-[#F8F8FA]' : 'bg-white'}
                    >
                      <th
                        scope="row"
                        className="w-[38%] sm:w-[32%] px-4 py-3 font-medium text-zinc-600 align-top"
                      >
                        {spec.label}
                      </th>
                      <td className="px-4 py-3 font-medium text-zinc-900 tabular-nums align-top">
                        {spec.value}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Optional Long-form Review Content (hidden when empty) */}
        {product.reviewContent && product.reviewContent.trim().length > 0 && (
          <section className="mt-8 bg-white rounded-2xl border border-zinc-200/85 p-5 sm:p-8">
            <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900 pb-4 border-b border-zinc-100">
              Đánh giá chi tiết sản phẩm
            </h2>

            <div className="mt-5 space-y-4 max-w-[74ch] text-sm sm:text-base text-zinc-700 leading-relaxed">
              {product.reviewContent
                .split(/\n{2,}/)
                .map((chunk) => chunk.trim())
                .filter(Boolean)
                .map((chunk, idx) => {
                  const lines = chunk
                    .split('\n')
                    .map((line) => line.trim())
                    .filter(Boolean);

                  return (
                    <div key={idx} className="space-y-2.5">
                      {lines.map((line, lineIdx) => {
                        if (line.startsWith('## ')) {
                          return (
                            <h3
                              key={lineIdx}
                              className="pt-2 font-display text-base sm:text-lg font-bold text-zinc-900 leading-snug"
                            >
                              {line.replace(/^##\s+/, '')}
                            </h3>
                          );
                        }
                        return <p key={lineIdx}>{line}</p>;
                      })}
                    </div>
                  );
                })}
            </div>

            <div className="mt-6 pt-5 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-3">
              <Link
                to="/blog/kinh-nghiem-chon-mua-xe-dien-3-banh-cho-nguoi-gia"
                className="text-sm font-semibold text-zinc-700 hover:text-[#C63012] transition-colors"
              >
                Xem thêm: Kinh nghiệm chọn mua xe điện 3 bánh cho người già →
              </Link>
              <a
                href={primaryBuyLink.finalUrl}
                data-affiliate="true"
                data-product-id={productSlug}
                data-product-name={displayName}
                data-category={product.categoryName}
                data-price={product.salePrice > 0 ? String(product.salePrice) : undefined}
                data-sku={product.sku}
                data-click-location="product_detail"
                data-sub-id={primaryBuyLink.subId}
                target="_blank"
                rel="nofollow sponsored noopener noreferrer"
                onClick={(e) => handleBuyLinkClick(e, product.affiliateUrl, primaryBuyMeta)}
                className="affiliate-cta px-4 py-2 rounded-lg bg-[#C93818] hover:bg-[#A82D12] text-white text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <span>Mua trên Shopee</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </section>
        )}

        {/* Detailed Description & Product Info Card */}
        <section className="mt-8 bg-white rounded-2xl border border-zinc-200/85 p-5 sm:p-8">
          <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900 pb-4 border-b border-zinc-100">
            Thông tin &amp; Mô tả sản phẩm
          </h2>

          <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-4 text-sm sm:text-base text-zinc-700 leading-relaxed">
              {displayDescription ? (
                <Suspense
                  fallback={
                    <div className="space-y-3 animate-pulse" aria-busy="true">
                      <div className="h-4 w-full bg-zinc-200 rounded" />
                      <div className="h-4 w-11/12 bg-zinc-200 rounded" />
                      <div className="h-4 w-3/4 bg-zinc-200 rounded" />
                    </div>
                  }
                >
                  <BlogMarkdownContent
                    markdown={formatProductMarkdown(displayDescription)}
                    variant="product"
                  />
                </Suspense>
              ) : (
                <>
                  <p>
                    <strong className="font-semibold text-zinc-900">{displayName}</strong>{' '}
                    thuộc ngành hàng{' '}
                    <strong className="font-semibold text-zinc-900">
                      {product.categoryName}
                    </strong>
                    , được Hào Ba Bánh Shop tuyển chọn dựa trên mức độ uy tín của gian hàng và
                    phản hồi tích cực từ người mua thực tế.
                  </p>
                  <p>
                    Sản phẩm hiện có mức giá tham khảo{' '}
                    <strong className="font-semibold text-[#C63012]">
                      {product.priceText}
                    </strong>{' '}
                    ({product.soldCountLabel}). Khi bấm vào nút{' '}
                    <strong className="font-semibold text-zinc-900">
                      Mua trên Shopee
                    </strong>
                    , hệ thống sẽ chuyển bạn trực tiếp sang trang đặt hàng chính thức của nhà bán
                    để xem đầy đủ hình ảnh chi tiết, phân loại màu sắc/phiên bản, đánh giá từ
                    người mua trước và áp dụng mã ưu đãi của bạn.
                  </p>
                </>
              )}
            </div>

            <div className="lg:col-span-5">
              <dl className="divide-y divide-zinc-100 border border-zinc-200/80 rounded-xl overflow-hidden text-sm">
                <div className="grid grid-cols-3 gap-2 px-4 py-3 bg-[#F8F8FA]">
                  <dt className="text-zinc-600 font-medium">Danh mục</dt>
                  <dd className="col-span-2 text-zinc-900 font-medium">
                    {product.categoryName}
                  </dd>
                </div>
                <div className="grid grid-cols-3 gap-2 px-4 py-3 bg-white">
                  <dt className="text-zinc-600 font-medium">Gian hàng</dt>
                  <dd className="col-span-2 text-zinc-900 font-medium">{product.shopLabel}</dd>
                </div>
                <div className="grid grid-cols-3 gap-2 px-4 py-3 bg-[#F8F8FA]">
                  <dt className="text-zinc-600 font-medium">Giá bán</dt>
                  <dd className="col-span-2 tabular-nums">
                    <div className="text-[#C63012] font-bold">{product.priceText}</div>
                    {formatPriceReferenceNote(product.priceUpdatedAt) && (
                      <p className="mt-0.5 text-[11px] font-normal text-zinc-600 leading-snug">
                        {formatPriceReferenceNote(product.priceUpdatedAt)}
                      </p>
                    )}
                  </dd>
                </div>
                <div className="grid grid-cols-3 gap-2 px-4 py-3 bg-white">
                  <dt className="text-zinc-600 font-medium">Lượt bán</dt>
                  <dd className="col-span-2 text-zinc-900 font-medium tabular-nums">
                    {product.soldCountLabel}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </section>

        {/* Related Products Section */}
        {relatedProducts.length > 0 && (
          <section className="mt-10">
            <div className="flex items-center justify-between gap-4 mb-5">
              <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900">
                Sản phẩm cùng danh mục
              </h2>
              <Link
                to={`/danh-muc/${product.categorySlug}`}
                className="text-xs sm:text-sm font-semibold text-[#C63012] hover:underline whitespace-nowrap"
              >
                Xem tất cả
              </Link>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5 sm:gap-5">
              {relatedProducts.map((related) => (
                <ProductCard
                  key={related.id}
                  product={related}
                  onSelectProduct={onSelectProduct}
                />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Mobile Sticky Bottom Buy Bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-sm border-t border-zinc-200 px-4 py-2.5 flex items-center justify-between gap-3">
        <div className="min-w-0 tabular-nums">
          <p className="text-base font-bold text-[#C63012] truncate leading-tight">
            {product.priceText}
          </p>
          <p className="mt-0.5 text-[10px] text-zinc-600 truncate">
            {formatPriceReferenceNote(product.priceUpdatedAt) || product.soldCountLabel}
          </p>
        </div>
        <a
          href={stickyBuyLink.finalUrl}
          data-affiliate="true"
          data-product-id={productSlug}
          data-product-name={displayName}
          data-category={product.categoryName}
          data-price={product.salePrice > 0 ? String(product.salePrice) : undefined}
          data-sku={product.sku}
          data-click-location="sticky_mobile"
          data-sub-id={stickyBuyLink.subId}
          target="_blank"
          rel="nofollow sponsored noopener noreferrer"
          onClick={(e) => handleBuyLinkClick(e, product.affiliateUrl, stickyBuyMeta)}
          className="affiliate-cta min-h-[42px] px-5 py-2.5 bg-[#C93818] hover:bg-[#A82D12] text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <span>Mua trên Shopee</span>
          <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
        </a>
      </div>
      {/* Fullscreen Lightbox Modal */}
      {lightboxOpen && !activeImgFailed && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex flex-col items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Xem ảnh sản phẩm phóng to"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Đóng ảnh phóng to"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>

          <div
            className="relative w-full max-w-2xl aspect-square bg-white rounded-2xl overflow-hidden flex items-center justify-center touch-pan-y"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={handleLightboxTouchStart}
            onTouchEnd={handleLightboxTouchEnd}
          >
            <img
              src={activeImageUrl}
              alt={`${displayName} - Phóng to ${activeImageIndex + 1}`}
              width={800}
              height={800}
              decoding="async"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain p-4 select-none"
            />
            {galleryImages.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={handlePrevImage}
                  aria-label="Ảnh trước"
                  className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/95 hover:bg-white border border-zinc-200 text-zinc-900 items-center justify-center shadow-md cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleNextImage}
                  aria-label="Ảnh tiếp theo"
                  className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/95 hover:bg-white border border-zinc-200 text-zinc-900 items-center justify-center shadow-md cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" aria-hidden="true" />
                </button>
                <span className="absolute bottom-3.5 right-3.5 px-2.5 py-1 rounded-full bg-zinc-900/70 text-white text-xs font-medium tabular-nums pointer-events-none">
                  {activeImageIndex + 1}/{galleryImages.length}
                </span>
              </>
            )}
          </div>

          {galleryImages.length > 1 && (
            <div
              className="mt-4 hidden sm:flex items-center gap-2.5 overflow-x-auto max-w-full pb-1 no-scrollbar"
              onClick={(e) => e.stopPropagation()}
            >
              {galleryImages.map((imgUrl, idx) => (
                <button
                  key={`${product.id}-lb-${idx}`}
                  type="button"
                  onClick={() => scrollToImage(idx, 'auto')}
                  aria-label={`Chọn ảnh ${idx + 1}`}
                  className={`w-14 h-14 sm:w-16 sm:h-16 rounded-lg bg-white overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                    idx === activeImageIndex
                      ? 'border-[#C93818] scale-105'
                      : 'border-transparent opacity-60 hover:opacity-100'
                  }`}
                >
                  <img
                    src={imgUrl}
                    alt={`${displayName} - ${idx + 1}`}
                    width={64}
                    height={64}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain p-1"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

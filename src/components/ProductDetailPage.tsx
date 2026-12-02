import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  ShieldCheck,
  ShoppingBag,
} from 'lucide-react';
import {
  ProductBadge,
  ProductItem,
  calcDiscountPercent,
  formatVnd,
} from '../data/affiliateCatalog';
import { ProductCard } from './ProductCard';

interface ProductDetailPageProps {
  product: ProductItem;
  allProducts: ProductItem[];
  onBackToList: (categorySlug?: string) => void;
  onSelectProduct: (product: ProductItem) => void;
  onOpenReturnPolicy?: () => void;
}

const BADGE_STYLES: Record<ProductBadge, string> = {
  'Deal hot': 'bg-[#EE4D2D] text-white',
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
  onBackToList,
  onSelectProduct,
  onOpenReturnPolicy,
}: ProductDetailPageProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [product.id]);

  const discountPercent = calcDiscountPercent(product.originalPrice, product.salePrice);
  const titleHighlights = useMemo(() => extractTitleHighlights(product.name), [product.name]);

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
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-3 flex items-center gap-1.5 text-xs sm:text-sm text-zinc-500 overflow-x-auto">
          <button
            type="button"
            onClick={() => onBackToList('all')}
            className="hover:text-[#EE4D2D] transition-colors whitespace-nowrap shrink-0 font-medium text-zinc-700"
          >
            Trang chủ
          </button>
          <ChevronRight className="w-3.5 h-3.5 shrink-0 text-zinc-400" aria-hidden="true" />
          <button
            type="button"
            onClick={() => onBackToList(product.categorySlug)}
            className="hover:text-[#EE4D2D] transition-colors whitespace-nowrap shrink-0"
          >
            {product.categoryName}
          </button>
          <ChevronRight className="w-3.5 h-3.5 shrink-0 text-zinc-400" aria-hidden="true" />
          <span className="text-zinc-900 font-medium truncate">{product.name}</span>
        </div>
      </div>

      {/* Main Product Container */}
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
        <button
          type="button"
          onClick={() => onBackToList()}
          className="mb-5 inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-zinc-600 hover:text-[#EE4D2D] transition-colors whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Quay lại danh sách sản phẩm</span>
        </button>

        {/* Contiguous Purchase Module: Sticky Gallery Left + Purchase Info Right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left: Product Gallery */}
          <div className="lg:col-span-6 lg:sticky lg:top-20">
            <div className="relative aspect-square w-full bg-white rounded-2xl border border-zinc-200/85 overflow-hidden">
              {imgFailed || !product.image ? (
                <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-8 text-center bg-gradient-to-br from-zinc-100 to-zinc-200/70">
                  <ShoppingBag className="w-12 h-12 text-zinc-400" aria-hidden="true" />
                  <span className="text-sm sm:text-base font-medium text-zinc-600 max-w-sm">
                    {product.name}
                  </span>
                </div>
              ) : (
                <img
                  src={product.image}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-contain p-3 sm:p-4"
                />
              )}

              <span
                className={`absolute top-4 left-4 text-xs font-semibold px-3 py-1 rounded-md shadow-xs ${BADGE_STYLES[product.badge]}`}
              >
                {product.badge}
              </span>
            </div>
          </div>

          {/* Right: Contiguous Purchase Module */}
          <div className="lg:col-span-6 bg-white rounded-2xl border border-zinc-200/85 p-5 sm:p-7">
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-zinc-500">
              <span className="font-medium text-zinc-700">{product.categoryName}</span>
              <span aria-hidden="true">·</span>
              <span>{product.shopLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Mã: {product.sku}</span>
            </div>

            <h1 className="mt-3 font-display text-xl sm:text-2xl lg:text-[1.65rem] font-bold text-zinc-900 leading-snug [text-wrap:balance]">
              {product.name}
            </h1>

            {/* Price & Sold Count Box */}
            <div className="mt-5 p-4 sm:p-5 rounded-xl bg-[#F8F8FA] border border-zinc-200/70 tabular-nums">
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="text-2xl sm:text-3xl font-bold text-[#EE4D2D]">
                  {product.priceText}
                </span>
                {product.originalPrice && (
                  <span className="text-sm sm:text-base text-zinc-400 line-through">
                    {formatVnd(product.originalPrice)}
                  </span>
                )}
                {discountPercent > 0 && (
                  <span className="text-xs sm:text-sm font-semibold text-[#EE4D2D]">
                    Giảm {discountPercent}%
                  </span>
                )}
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-zinc-600">
                <span className="font-medium text-zinc-800">{product.soldCountLabel}</span>
                <span aria-hidden="true">·</span>
                <span>Phân loại: {product.badge}</span>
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
                        className="w-4 h-4 text-[#EE4D2D] shrink-0 mt-0.5"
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
                <ShieldCheck className="w-4 h-4 text-[#EE4D2D] shrink-0" aria-hidden="true" />
                <span>Link Sản Phẩm Chính Hãng – Chuyển thẳng tới trang Shopee của nhà bán</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#EE4D2D] shrink-0" aria-hidden="true" />
                <span>Không tăng giá, áp dụng đầy đủ mã giảm giá &amp; Freeship trên Shopee</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#EE4D2D] shrink-0" aria-hidden="true" />
                <span>
                  Hỗ trợ trả hàng/hoàn tiền 15 ngày theo quy định Shopee{' '}
                  <a
                    href="/chinh-sach-tra-hang-hoan-tien"
                    onClick={(e) => {
                      if (!onOpenReturnPolicy) return;
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                      e.preventDefault();
                      onOpenReturnPolicy();
                    }}
                    className="font-semibold text-[#EE4D2D] hover:underline"
                  >
                    (Xem chi tiết)
                  </a>
                </span>
              </div>
            </div>

            {/* Primary Shopee Affiliate CTA */}
            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <a
                href={product.affiliateUrl}
                target="_blank"
                rel="noopener noreferrer sponsored"
                onClick={() => window.gtag_report_conversion?.()}
                className="flex-1 min-h-[50px] px-6 py-3.5 bg-[#EE4D2D] hover:bg-[#D73211] active:scale-[0.99] text-white font-semibold text-base rounded-xl shadow-[0_6px_20px_-6px_rgba(238,77,45,0.5)] flex items-center justify-center gap-2 transition-all duration-150 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EE4D2D]"
              >
                <span>Mua Ngay Trên Shopee</span>
                <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>

              <button
                type="button"
                onClick={() => onBackToList(product.categorySlug)}
                className="min-h-[50px] px-5 py-3.5 bg-zinc-100 hover:bg-zinc-200/80 text-zinc-800 font-semibold text-sm rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                Xem cùng danh mục
              </button>
            </div>
          </div>
        </div>

        {/* Detailed Description & Product Info Card */}
        <section className="mt-8 bg-white rounded-2xl border border-zinc-200/85 p-5 sm:p-8">
          <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900 pb-4 border-b border-zinc-100">
            Thông tin &amp; Mô tả sản phẩm
          </h2>

          <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-4 text-sm sm:text-base text-zinc-700 leading-relaxed">
              {product.description ? (
                product.description.split(/\n+/).map((para, index) => (
                  <p key={index}>{para}</p>
                ))
              ) : (
                <>
                  <p>
                    <strong className="font-semibold text-zinc-900">{product.name}</strong>{' '}
                    thuộc ngành hàng{' '}
                    <strong className="font-semibold text-zinc-900">
                      {product.categoryName}
                    </strong>
                    , được Hào Ba Bánh Shop tuyển chọn dựa trên mức độ uy tín của gian hàng và
                    phản hồi tích cực từ người mua thực tế trên Shopee.
                  </p>
                  <p>
                    Sản phẩm hiện có mức giá tham khảo{' '}
                    <strong className="font-semibold text-[#EE4D2D]">
                      {product.priceText}
                    </strong>{' '}
                    ({product.soldCountLabel}). Khi bấm vào nút{' '}
                    <strong className="font-semibold text-zinc-900">
                      Mua Ngay Trên Shopee
                    </strong>
                    , hệ thống sẽ chuyển bạn trực tiếp sang trang sản phẩm chính thức trên
                    Shopee để xem đầy đủ hình ảnh chi tiết, phân loại màu sắc/phiên bản, đánh
                    giá từ người mua trước và áp dụng voucher Shopee của bạn.
                  </p>
                </>
              )}
            </div>

            <div className="lg:col-span-5">
              <dl className="divide-y divide-zinc-100 border border-zinc-200/80 rounded-xl overflow-hidden text-sm">
                <div className="grid grid-cols-3 gap-2 px-4 py-3 bg-[#F8F8FA]">
                  <dt className="text-zinc-500 font-medium">Mã sản phẩm</dt>
                  <dd className="col-span-2 text-zinc-900 font-semibold tabular-nums">
                    {product.sku}
                  </dd>
                </div>
                <div className="grid grid-cols-3 gap-2 px-4 py-3 bg-white">
                  <dt className="text-zinc-500 font-medium">Danh mục</dt>
                  <dd className="col-span-2 text-zinc-900 font-medium">
                    {product.categoryName}
                  </dd>
                </div>
                <div className="grid grid-cols-3 gap-2 px-4 py-3 bg-[#F8F8FA]">
                  <dt className="text-zinc-500 font-medium">Gian hàng</dt>
                  <dd className="col-span-2 text-zinc-900 font-medium">{product.shopLabel}</dd>
                </div>
                <div className="grid grid-cols-3 gap-2 px-4 py-3 bg-white">
                  <dt className="text-zinc-500 font-medium">Giá bán</dt>
                  <dd className="col-span-2 text-[#EE4D2D] font-bold tabular-nums">
                    {product.priceText}
                  </dd>
                </div>
                <div className="grid grid-cols-3 gap-2 px-4 py-3 bg-[#F8F8FA]">
                  <dt className="text-zinc-500 font-medium">Lượt bán</dt>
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
              <button
                type="button"
                onClick={() => onBackToList(product.categorySlug)}
                className="text-xs sm:text-sm font-semibold text-[#EE4D2D] hover:underline whitespace-nowrap"
              >
                Xem tất cả
              </button>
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
          <p className="text-[11px] text-zinc-500 truncate">{product.soldCountLabel}</p>
          <p className="text-base font-bold text-[#EE4D2D] truncate">{product.priceText}</p>
        </div>
        <a
          href={product.affiliateUrl}
          target="_blank"
          rel="noopener noreferrer sponsored"
          onClick={() => window.gtag_report_conversion?.()}
          className="min-h-[42px] px-5 py-2.5 bg-[#EE4D2D] hover:bg-[#D73211] text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <span>Mua Ngay</span>
          <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}

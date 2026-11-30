import { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search, X } from 'lucide-react';
import {
  CategorySummary,
  ProductBadge,
  ProductItem,
} from '../data/affiliateCatalog';
import { ProductCard } from './ProductCard';

type SortOption = 'default' | 'newest' | 'best-selling' | 'price-asc' | 'price-desc';

interface CatalogSectionProps {
  products: ProductItem[];
  categories: CategorySummary[];
  selectedCategory: string;
  selectedBadge: ProductBadge | 'all';
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  isLiveExternalSheet: boolean;
  isFallback: boolean;
  onSelectCategory: (categorySlug: string) => void;
  onSelectBadge: (badge: ProductBadge | 'all') => void;
  onRefresh: () => Promise<void>;
}

const BADGE_FILTERS: Array<{ id: ProductBadge | 'all'; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'Deal hot', label: 'Deal hot' },
  { id: 'Bán chạy', label: 'Bán chạy' },
  { id: 'Giảm sâu', label: 'Giảm sâu' },
];

const PAGE_SIZE = 18;

export function CatalogSection({
  products,
  categories,
  selectedCategory,
  selectedBadge,
  loading,
  refreshing,
  error,
  isLiveExternalSheet,
  isFallback,
  onSelectCategory,
  onSelectBadge,
  onRefresh,
}: CatalogSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('default');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [selectedCategory, selectedBadge, searchQuery, sortBy]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredProducts = useMemo(() => {
    const matched = products.filter((product) => {
      const matchCategory =
        selectedCategory === 'all' || product.categorySlug === selectedCategory;
      const matchBadge = selectedBadge === 'all' || product.badge === selectedBadge;
      const matchQuery =
        !normalizedQuery ||
        product.name.toLowerCase().includes(normalizedQuery) ||
        product.categoryName.toLowerCase().includes(normalizedQuery);
      return matchCategory && matchBadge && matchQuery;
    });

    if (sortBy === 'newest') {
      return [...matched].reverse();
    }
    if (sortBy === 'best-selling') {
      return [...matched].sort((a, b) => b.soldCountNumber - a.soldCountNumber);
    }
    if (sortBy === 'price-asc') {
      return [...matched].sort((a, b) => {
        if (a.salePrice === 0 && b.salePrice > 0) return 1;
        if (b.salePrice === 0 && a.salePrice > 0) return -1;
        return a.salePrice - b.salePrice;
      });
    }
    if (sortBy === 'price-desc') {
      return [...matched].sort((a, b) => b.salePrice - a.salePrice);
    }
    return matched;
  }, [products, selectedCategory, selectedBadge, normalizedQuery, sortBy]);

  const visibleProducts = filteredProducts.slice(0, visibleCount);
  const remainingCount = Math.max(0, filteredProducts.length - visibleProducts.length);

  const activeCategoryName =
    selectedCategory === 'all'
      ? 'Tất cả danh mục'
      : categories.find((c) => c.slug === selectedCategory)?.name ?? 'Danh mục';

  const hasActiveFilters =
    selectedCategory !== 'all' ||
    selectedBadge !== 'all' ||
    normalizedQuery.length > 0 ||
    sortBy !== 'default';

  return (
    <section id="catalog" className="py-10 sm:py-14 bg-white border-t border-zinc-100">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        {/* Catalog Header + Badge Tabs */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-2xl sm:text-[1.75rem] font-bold tracking-tight text-zinc-900">
              Deal hot hôm nay
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-zinc-600 tabular-nums">
              <span>
                {activeCategoryName} · Đang hiển thị {filteredProducts.length} sản phẩm
              </span>
              <span className="text-zinc-300" aria-hidden="true">
                |
              </span>
              <span className="text-xs text-zinc-500">
                {isLiveExternalSheet && !isFallback
                  ? 'Giá cập nhật mới nhất'
                  : 'Giá ưu đãi chọn lọc'}
              </span>
              <button
                type="button"
                onClick={() => void onRefresh()}
                disabled={refreshing || loading}
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 hover:text-[#EE4D2D] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{refreshing ? 'Đang cập nhật...' : 'Làm mới'}</span>
              </button>
            </div>
          </div>

          <div
            role="group"
            aria-label="Lọc theo nhãn ưu đãi"
            className="flex items-center gap-1 p-1 bg-zinc-100 rounded-xl self-start md:self-auto overflow-x-auto max-w-full"
          >
            {BADGE_FILTERS.map((tab) => {
              const active = selectedBadge === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectBadge(tab.id)}
                  className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EE4D2D] ${
                    active
                      ? 'bg-white text-zinc-900 shadow-xs font-semibold'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Search + Sort Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-7">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm sản phẩm theo tên hoặc danh mục..."
              aria-label="Tìm kiếm sản phẩm"
              className="w-full min-h-[42px] pl-10 pr-9 py-2 text-sm bg-[#F7F7F8] border border-zinc-200/90 rounded-xl text-zinc-900 placeholder:text-zinc-400 focus:bg-white focus:border-[#EE4D2D] focus:outline-none transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-700 rounded-md"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  onSelectCategory('all');
                  onSelectBadge('all');
                  setSearchQuery('');
                  setSortBy('default');
                }}
                className="px-3.5 py-2 min-h-[42px] text-xs sm:text-sm font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200/80 rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                Xóa bộ lọc
              </button>
            )}

            <label htmlFor="catalog-sort" className="sr-only">
              Sắp xếp sản phẩm
            </label>
            <select
              id="catalog-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="min-h-[42px] px-3.5 py-2 text-sm bg-[#F7F7F8] border border-zinc-200/90 rounded-xl text-zinc-800 font-medium focus:bg-white focus:border-[#EE4D2D] focus:outline-none transition-colors"
            >
              <option value="default">Sắp xếp: Đề xuất nổi bật</option>
              <option value="newest">Mới thêm gần đây</option>
              <option value="best-selling">Bán chạy nhất</option>
              <option value="price-asc">Giá thấp đến cao</option>
              <option value="price-desc">Giá cao đến thấp</option>
            </select>
          </div>
        </div>

        {/* Non-blocking Sync Notice */}
        {error && (
          <div
            role="status"
            className="mb-6 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-xs sm:text-sm text-amber-900"
          >
            {error}
          </div>
        )}

        {/* Loading Skeleton */}
        {loading && products.length === 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white rounded-2xl border border-zinc-200/80 overflow-hidden animate-pulse"
              >
                <div className="aspect-square w-full bg-zinc-200" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-1/2 bg-zinc-200 rounded" />
                  <div className="h-5 w-full bg-zinc-200 rounded" />
                  <div className="h-5 w-3/4 bg-zinc-200 rounded" />
                  <div className="pt-3 border-t border-zinc-100 h-8 w-1/3 bg-zinc-200 rounded" />
                  <div className="h-11 w-full bg-zinc-200 rounded-xl" />
                </div>
              </div>
            ))}
          </div>
        ) : visibleProducts.length > 0 ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {visibleProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>

            {remainingCount > 0 && (
              <div className="mt-10 flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  className="min-h-[46px] px-7 py-3 bg-zinc-900 hover:bg-[#EE4D2D] text-white text-sm sm:text-base font-semibold rounded-xl transition-colors duration-150 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
                >
                  Xem thêm {Math.min(PAGE_SIZE, remainingCount)} sản phẩm (còn {remainingCount})
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="bg-[#F7F7F8] border border-zinc-200/80 rounded-2xl p-10 text-center">
            <p className="text-base font-medium text-zinc-800">
              Không có sản phẩm phù hợp với bộ lọc hiện tại.
            </p>
            <button
              type="button"
              onClick={() => {
                onSelectCategory('all');
                onSelectBadge('all');
                setSearchQuery('');
                setSortBy('default');
              }}
              className="mt-4 px-5 py-2.5 bg-[#EE4D2D] hover:bg-[#D73211] text-white text-sm font-semibold rounded-xl transition-colors"
            >
              Xem tất cả sản phẩm
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

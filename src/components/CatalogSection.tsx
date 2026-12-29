import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  LayoutGrid,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  CategorySummary,
  IndustryGroup,
  ProductBadge,
  ProductItem,
  extractIndustryGroups,
  sanitizeProductText,
} from '../data/affiliateCatalog';
import { ProductCard } from './ProductCard';

type SortOption =
  | 'default'
  | 'newest'
  | 'best-selling'
  | 'price-asc'
  | 'price-desc'
  | 'name-asc';

type PriceRangeId = 'all' | 'under-300k' | '300k-1m' | '1m-5m' | 'over-5m';

interface CatalogSectionProps {
  products: ProductItem[];
  categories: CategorySummary[];
  industryGroups?: IndustryGroup[];
  selectedCategory: string;
  selectedBadge: ProductBadge | 'all';
  externalSearchQuery?: string;
  onExternalSearchChange?: (query: string) => void;
  isCategoryPage?: boolean;
  hideBuyButton?: boolean;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  isLiveExternalSheet: boolean;
  isFallback: boolean;
  onSelectCategory: (categorySlug: string) => void;
  onSelectBadge: (badge: ProductBadge | 'all') => void;
  onSelectProduct?: (product: ProductItem) => void;
  onRefresh: () => Promise<void>;
}

const BADGE_FILTERS: Array<{ id: ProductBadge | 'all'; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'Deal hot', label: 'Deal hot' },
  { id: 'Bán chạy', label: 'Bán chạy' },
  { id: 'Giảm sâu', label: 'Giảm sâu' },
];

const PRICE_RANGES: Array<{ id: PriceRangeId; label: string }> = [
  { id: 'all', label: 'Tất cả mức giá' },
  { id: 'under-300k', label: 'Dưới 300.000₫' },
  { id: '300k-1m', label: '300.000₫ – 1.000.000₫' },
  { id: '1m-5m', label: '1.000.000₫ – 5.000.000₫' },
  { id: 'over-5m', label: 'Trên 5.000.000₫' },
];

const PAGE_SIZE = 12;
const HOMEPAGE_GROUP_PREVIEW_COUNT = 4;

function matchesPriceRange(price: number, range: PriceRangeId): boolean {
  if (range === 'all') return true;
  if (price <= 0) return false;
  if (range === 'under-300k') return price < 300_000;
  if (range === '300k-1m') return price >= 300_000 && price <= 1_000_000;
  if (range === '1m-5m') return price > 1_000_000 && price <= 5_000_000;
  return price > 5_000_000;
}

function rankShowcaseProduct(a: ProductItem, b: ProductItem): number {
  const aFeatured = typeof a.featuredOrder === 'number' ? a.featuredOrder : 9999;
  const bFeatured = typeof b.featuredOrder === 'number' ? b.featuredOrder : 9999;
  if (aFeatured !== bFeatured) return aFeatured - bFeatured;

  const badgeRank = (badge?: ProductBadge) => {
    if (badge === 'Deal hot') return 0;
    if (badge === 'Bán chạy') return 1;
    if (badge === 'Giảm sâu') return 2;
    return 3;
  };
  const bDiff = badgeRank(a.badge) - badgeRank(b.badge);
  if (bDiff !== 0) return bDiff;

  return b.soldCountNumber - a.soldCountNumber;
}

export function CatalogSection({
  products,
  categories,
  industryGroups,
  selectedCategory,
  selectedBadge,
  externalSearchQuery,
  onExternalSearchChange,
  isCategoryPage = false,
  hideBuyButton = false,
  loading,
  refreshing,
  error,
  isLiveExternalSheet,
  isFallback,
  onSelectCategory,
  onSelectBadge,
  onSelectProduct,
  onRefresh,
}: CatalogSectionProps) {
  const [localSearchQuery, setLocalSearchQuery] = useState('');
  const searchQuery = externalSearchQuery !== undefined ? externalSearchQuery : localSearchQuery;
  const setSearchQuery = (nextValue: string) => {
    if (onExternalSearchChange) {
      onExternalSearchChange(nextValue);
    } else {
      setLocalSearchQuery(nextValue);
    }
  };

  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('default');
  const [priceRange, setPriceRange] = useState<PriceRangeId>('all');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [expandedIndustries, setExpandedIndustries] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!searchQuery) {
      setDebouncedSearchQuery('');
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [selectedCategory, selectedBadge, priceRange, debouncedSearchQuery, sortBy]);

  const resolvedIndustryGroups = useMemo(
    () =>
      industryGroups && industryGroups.length > 0
        ? industryGroups
        : extractIndustryGroups(products),
    [industryGroups, products],
  );

  const activeCategoryObj = useMemo(
    () => categories.find((c) => c.slug === selectedCategory) || null,
    [categories, selectedCategory],
  );

  // Determine which parent industry should default to expanded in the sidebar
  const activeIndustrySlug = useMemo(() => {
    if (!activeCategoryObj) return '';
    if (activeCategoryObj.level === 1) return activeCategoryObj.slug;
    return activeCategoryObj.parentSlug || '';
  }, [activeCategoryObj]);

  const normalizedQuery = debouncedSearchQuery.trim().toLowerCase();

  const categoryScopedProducts = useMemo(() => {
    if (selectedCategory === 'all') return products;
    if (activeCategoryObj?.level === 1) {
      return products.filter(
        (product) =>
          product.industrySlug === selectedCategory || product.categorySlug === selectedCategory,
      );
    }
    return products.filter(
      (product) =>
        product.categorySlug === selectedCategory || product.industrySlug === selectedCategory,
    );
  }, [activeCategoryObj?.level, products, selectedCategory]);

  const badgeCounts = useMemo(() => {
    const counts: Record<ProductBadge | 'all', number> = {
      all: categoryScopedProducts.length,
      'Deal hot': 0,
      'Bán chạy': 0,
      'Giảm sâu': 0,
    };
    for (const product of categoryScopedProducts) {
      if (product.badge) {
        counts[product.badge] += 1;
      }
    }
    return counts;
  }, [categoryScopedProducts]);

  const visibleBadgeFilters = useMemo(
    () =>
      BADGE_FILTERS.filter(
        (badge) =>
          badge.id !== 'Giảm sâu' ||
          badgeCounts['Giảm sâu'] > 0 ||
          selectedBadge === 'Giảm sâu',
      ),
    [badgeCounts, selectedBadge],
  );

  const filteredProducts = useMemo(() => {
    const matched = categoryScopedProducts.filter((product) => {
      const matchBadge = selectedBadge === 'all' || product.badge === selectedBadge;
      if (!matchBadge) return false;
      const matchPrice = matchesPriceRange(product.salePrice, priceRange);
      if (!matchPrice) return false;
      if (!normalizedQuery) return true;

      if (product.categoryName.toLowerCase().includes(normalizedQuery)) return true;
      if ((product.industryName || '').toLowerCase().includes(normalizedQuery)) return true;
      const cleanName = sanitizeProductText(product.name, { field: 'title' }).toLowerCase();
      if (cleanName.includes(normalizedQuery)) return true;
      const cleanDesc = product.description
        ? sanitizeProductText(product.description, {
            field: 'description',
            useFallbackIfEmpty: false,
          }).toLowerCase()
        : '';
      return cleanDesc.includes(normalizedQuery);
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
    if (sortBy === 'name-asc') {
      return [...matched].sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    }

    return [...matched].sort(rankShowcaseProduct);
  }, [
    categoryScopedProducts,
    selectedBadge,
    priceRange,
    normalizedQuery,
    sortBy,
  ]);

  const showIndustryShowcase =
    !isCategoryPage &&
    selectedCategory === 'all' &&
    selectedBadge === 'all' &&
    priceRange === 'all' &&
    !normalizedQuery &&
    sortBy === 'default' &&
    resolvedIndustryGroups.length > 0;

  // Pick 4 featured products per NganhHang for lightweight homepage grouping
  const industryShowcaseSections = useMemo(() => {
    if (!showIndustryShowcase) return [];
    const byIndustry = new Map<string, ProductItem[]>();
    for (const product of products) {
      const key = product.industrySlug || product.categorySlug;
      const list = byIndustry.get(key);
      if (list) {
        list.push(product);
      } else {
        byIndustry.set(key, [product]);
      }
    }

    return resolvedIndustryGroups
      .map((group) => {
        const items = byIndustry.get(group.slug) || [];
        const preview = [...items]
          .sort(rankShowcaseProduct)
          .slice(0, HOMEPAGE_GROUP_PREVIEW_COUNT);
        return { group, preview };
      })
      .filter((section) => section.preview.length > 0);
  }, [products, resolvedIndustryGroups, showIndustryShowcase]);

  // Active Level-1 group's subcategories for drill-down strip on /danh-muc/:industrySlug
  const activeIndustrySubcategories = useMemo(() => {
    if (!activeCategoryObj || activeCategoryObj.level !== 1) return [];
    return (
      resolvedIndustryGroups.find((g) => g.slug === activeCategoryObj.slug)?.subcategories || []
    );
  }, [activeCategoryObj, resolvedIndustryGroups]);

  const visibleProducts = filteredProducts.slice(0, visibleCount);
  const remainingCount = Math.max(0, filteredProducts.length - visibleProducts.length);

  const activeCategoryName =
    selectedCategory === 'all'
      ? 'Tất cả sản phẩm'
      : activeCategoryObj?.name ?? 'Danh mục';

  const hasActiveFilters =
    selectedCategory !== 'all' ||
    selectedBadge !== 'all' ||
    priceRange !== 'all' ||
    normalizedQuery.length > 0 ||
    sortBy !== 'default';

  const resetAllFilters = () => {
    onSelectCategory('all');
    onSelectBadge('all');
    setPriceRange('all');
    setSearchQuery('');
    setSortBy('default');
  };

  const isIndustryExpanded = (slug: string, idx: number) => {
    if (slug in expandedIndustries) return expandedIndustries[slug];
    if (activeIndustrySlug) return activeIndustrySlug === slug;
    return idx < 2;
  };

  const renderSidebarContent = () => (
    <div className="space-y-6">
      {/* 2-Level Categories Tree */}
      <div>
        <h3 className="font-display text-sm font-bold text-zinc-900 mb-3">
          Ngành hàng &amp; Danh mục
        </h3>
        <div className="space-y-1">
          <Link
            to="/"
            onClick={() => setMobileFiltersOpen(false)}
            aria-current={selectedCategory === 'all' ? 'page' : undefined}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-xs sm:text-sm transition-colors ${
              selectedCategory === 'all'
                ? 'bg-[#C93818]/10 text-[#A82D12] font-semibold'
                : 'text-zinc-800 hover:bg-zinc-100 font-medium'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <LayoutGrid className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Tất cả sản phẩm</span>
            </span>
            <span className="text-xs tabular-nums shrink-0">{products.length}</span>
          </Link>

          {loading && resolvedIndustryGroups.length === 0
            ? Array.from({ length: 5 }).map((_, idx) => (
                <div
                  key={`cat-skel-${idx}`}
                  className="h-9 w-full rounded-xl bg-zinc-200/70 animate-pulse"
                />
              ))
            : resolvedIndustryGroups.map((group, idx) => {
                const isGroupActive = selectedCategory === group.slug;
                const expanded = isIndustryExpanded(group.slug, idx);
                return (
                  <div key={group.slug} className="space-y-0.5">
                    <div className="flex items-center gap-0.5">
                      <Link
                        to={`/danh-muc/${group.slug}`}
                        onClick={() => setMobileFiltersOpen(false)}
                        aria-current={isGroupActive ? 'page' : undefined}
                        className={`flex-1 flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-xs sm:text-sm transition-colors min-w-0 ${
                          isGroupActive
                            ? 'bg-[#C93818]/10 text-[#A82D12] font-semibold'
                            : 'text-zinc-900 hover:bg-zinc-100 font-semibold'
                        }`}
                      >
                        <span className="truncate">{group.name}</span>
                        <span className="text-xs font-normal text-zinc-600 tabular-nums shrink-0">
                          {group.count}
                        </span>
                      </Link>
                      {group.subcategories.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedIndustries((prev) => ({
                              ...prev,
                              [group.slug]: !expanded,
                            }))
                          }
                          aria-expanded={expanded}
                          aria-label={`Thu gọn hoặc mở rộng ${group.name}`}
                          className="p-2 text-zinc-600 hover:text-zinc-900 rounded-lg cursor-pointer shrink-0"
                        >
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform ${
                              expanded ? 'rotate-180' : ''
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      )}
                    </div>

                    {expanded && group.subcategories.length > 0 && (
                      <div className="pl-3 ml-3 border-l border-zinc-200 space-y-0.5 pb-1">
                        {group.subcategories.map((sub) => {
                          const isSubActive = selectedCategory === sub.slug;
                          return (
                            <Link
                              key={sub.slug}
                              to={`/danh-muc/${sub.slug}`}
                              onClick={() => setMobileFiltersOpen(false)}
                              aria-current={isSubActive ? 'page' : undefined}
                              className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                                isSubActive
                                  ? 'bg-[#C93818]/10 text-[#A82D12] font-semibold'
                                  : 'text-zinc-700 hover:bg-zinc-100 font-medium'
                              }`}
                            >
                              <span className="truncate">{sub.name}</span>
                              <span className="text-[11px] text-zinc-600 tabular-nums shrink-0">
                                {sub.count}
                              </span>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
        </div>
      </div>

      {/* Price Range Filter */}
      <div className="pt-5 border-t border-zinc-200/80">
        <h3 className="font-display text-sm font-bold text-zinc-900 mb-3">
          Khoảng giá
        </h3>
        <div className="space-y-1">
          {PRICE_RANGES.map((range) => {
            const active = priceRange === range.id;
            return (
              <button
                key={range.id}
                type="button"
                onClick={() => {
                  setPriceRange(range.id);
                  setMobileFiltersOpen(false);
                }}
                aria-pressed={active}
                className={`w-full px-3 py-2 rounded-xl text-left text-xs sm:text-sm transition-colors cursor-pointer ${
                  active
                    ? 'bg-zinc-900 text-white font-semibold'
                    : 'text-zinc-700 hover:bg-zinc-100 font-medium'
                }`}
              >
                {range.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Badge Filter */}
      <div className="pt-5 border-t border-zinc-200/80">
        <h3 className="font-display text-sm font-bold text-zinc-900 mb-3">
          Nhóm ưu đãi
        </h3>
        <div className="grid grid-cols-2 gap-2">
          {visibleBadgeFilters.map((badge) => {
            const active = selectedBadge === badge.id;
            const count = badgeCounts[badge.id];
            return (
              <button
                key={badge.id}
                type="button"
                onClick={() => {
                  onSelectBadge(badge.id);
                  setMobileFiltersOpen(false);
                }}
                aria-pressed={active}
                className={`px-3 py-2 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
                  active
                    ? 'bg-[#C93818] border-[#C93818] text-white font-semibold'
                    : 'bg-white border-zinc-200 text-zinc-700 hover:border-zinc-300'
                }`}
              >
                {badge.label} ({count})
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <section id="categories" className="py-10 sm:py-14 bg-white">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        {/* Section Heading + Mobile Filter Trigger */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
          <div>
            {isCategoryPage ? (
              <h1 className="font-display text-2xl sm:text-[1.75rem] font-bold tracking-tight text-zinc-900">
                {activeCategoryName}
              </h1>
            ) : (
              <h2 className="font-display text-2xl sm:text-[1.75rem] font-bold tracking-tight text-zinc-900">
                Sản phẩm nổi bật theo ngành hàng
              </h2>
            )}
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-zinc-600 tabular-nums">
              <span>
                {activeCategoryName} · {filteredProducts.length} sản phẩm
              </span>
              <span className="text-zinc-300" aria-hidden="true">
                |
              </span>
              <span className="text-xs text-zinc-600">
                {isLiveExternalSheet && !isFallback
                  ? 'Giá cập nhật mới nhất'
                  : 'Giá ưu đãi chọn lọc'}
              </span>
              <button
                type="button"
                onClick={() => void onRefresh()}
                disabled={refreshing || loading}
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 hover:text-[#C63012] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{refreshing ? 'Đang cập nhật...' : 'Làm mới'}</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 bg-[#F8F8FA] border border-zinc-200 rounded-xl text-xs sm:text-sm font-semibold text-zinc-800 self-start sm:self-auto whitespace-nowrap"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#C63012]" aria-hidden="true" />
            <span>{mobileFiltersOpen ? 'Ẩn bộ lọc' : 'Bộ lọc & Danh mục'}</span>
          </button>
        </div>

        {/* Mobile Quick Industry Strip (Level 1) */}
        <div className="lg:hidden flex items-center gap-2 overflow-x-auto pb-3 mb-4">
          <Link
            to="/"
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
              selectedCategory === 'all'
                ? 'bg-[#C93818] border-[#C93818] text-white'
                : 'bg-[#F8F8FA] border-zinc-200 text-zinc-700'
            }`}
          >
            Tất cả ({products.length})
          </Link>
          {resolvedIndustryGroups.map((group) => {
            const active = selectedCategory === group.slug;
            return (
              <Link
                key={group.slug}
                to={`/danh-muc/${group.slug}`}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#C93818] border-[#C93818] text-white'
                    : 'bg-[#F8F8FA] border-zinc-200 text-zinc-700'
                }`}
              >
                {group.name} ({group.count})
              </Link>
            );
          })}
        </div>

        {/* Mobile Expandable 2-Level Filter Panel */}
        {mobileFiltersOpen && (
          <div className="lg:hidden mb-6 p-4 bg-[#F8F8FA] border border-zinc-200/90 rounded-2xl">
            {renderSidebarContent()}
          </div>
        )}

        {/* Storefront Two-Column Workspace */}
        <div id="catalog" className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Desktop Sidebar */}
          <aside
            aria-label="Bộ lọc sản phẩm"
            className="hidden lg:block lg:col-span-3 bg-[#F8F8FA] border border-zinc-200/80 rounded-2xl p-5 sticky top-20"
          >
            {renderSidebarContent()}
          </aside>

          {/* Main Product Column */}
          <div className="lg:col-span-9 min-w-0">
            {/* Search + Sort Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-6">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-zinc-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm sản phẩm theo tên hoặc ngành hàng..."
                  aria-label="Lọc sản phẩm theo từ khóa"
                  className="w-full min-h-[42px] pl-10 pr-9 py-2 text-sm bg-[#F8F8FA] border border-zinc-200/90 rounded-xl text-zinc-900 placeholder:text-zinc-600 focus:bg-white focus:border-[#C93818] focus:outline-none transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Xóa từ khóa tìm kiếm"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-600 hover:text-zinc-900 rounded-md cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="px-3.5 py-2 min-h-[42px] text-xs sm:text-sm font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200/80 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Xóa lọc
                  </button>
                )}

                <label htmlFor="catalog-sort" className="sr-only">
                  Sắp xếp sản phẩm
                </label>
                <select
                  id="catalog-sort"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="min-h-[42px] px-3.5 py-2 text-xs sm:text-sm bg-[#F8F8FA] border border-zinc-200/90 rounded-xl text-zinc-800 font-medium focus:bg-white focus:border-[#C93818] focus:outline-none transition-colors"
                >
                  <option value="default">Sắp xếp: Đề xuất nổi bật</option>
                  <option value="newest">Mới thêm gần đây</option>
                  <option value="best-selling">Bán chạy nhất</option>
                  <option value="price-asc">Giá thấp đến cao</option>
                  <option value="price-desc">Giá cao đến thấp</option>
                  <option value="name-asc">Tên sản phẩm A – Z</option>
                </select>
              </div>
            </div>

            {/* Level-2 Subcategory Strip when viewing a Level-1 Industry page */}
            {activeIndustrySubcategories.length > 0 && (
              <div className="mb-6 flex flex-wrap items-center gap-2">
                {activeIndustrySubcategories.map((sub) => (
                  <Link
                    key={sub.slug}
                    to={`/danh-muc/${sub.slug}`}
                    className="px-3 py-1.5 rounded-lg bg-[#F8F8FA] hover:bg-zinc-100 border border-zinc-200/90 text-xs font-medium text-zinc-800 transition-colors"
                  >
                    {sub.name}{' '}
                    <span className="text-zinc-600 tabular-nums">({sub.count})</span>
                  </Link>
                ))}
              </div>
            )}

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
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5 sm:gap-5 min-h-[760px]">
                {Array.from({ length: PAGE_SIZE }).map((_, idx) => (
                  <div
                    key={idx}
                    className="bg-white rounded-2xl border border-zinc-200/80 overflow-hidden animate-pulse flex flex-col"
                  >
                    <div className="aspect-square w-full bg-zinc-200/80" />
                    <div className="p-3.5 sm:p-4 space-y-2.5 flex-1 flex flex-col">
                      <div className="h-3 w-1/2 bg-zinc-200 rounded" />
                      <div className="h-4 w-full bg-zinc-200 rounded" />
                      <div className="h-4 w-3/4 bg-zinc-200 rounded" />
                      <div className="mt-auto pt-2.5 border-t border-zinc-100 space-y-1.5">
                        <div className="h-6 w-1/2 bg-zinc-200 rounded" />
                        <div className="h-3.5 w-2/3 bg-zinc-200 rounded" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <>
                {/* Homepage Grouped Showcase: 4 featured items per NganhHang */}
                {showIndustryShowcase && (
                  <div className="space-y-10 mb-12">
                    {industryShowcaseSections.map(({ group, preview }, sectionIdx) => (
                      <div key={group.slug} className="space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-3 border-b border-zinc-200/80">
                          <div>
                            <h3 className="font-display text-lg sm:text-xl font-bold text-zinc-900">
                              <Link
                                to={`/danh-muc/${group.slug}`}
                                className="hover:text-[#C63012] transition-colors"
                              >
                                {group.name}
                              </Link>
                            </h3>
                            <p className="text-xs text-zinc-600 tabular-nums mt-0.5">
                              {group.count} sản phẩm chính hãng
                            </p>
                          </div>
                          <Link
                            to={`/danh-muc/${group.slug}`}
                            className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#C63012] hover:text-[#A82D12] whitespace-nowrap transition-colors"
                          >
                            <span>Xem tất cả</span>
                            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                          </Link>
                        </div>

                        {group.subcategories.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {group.subcategories.slice(0, 6).map((sub) => (
                              <Link
                                key={sub.slug}
                                to={`/danh-muc/${sub.slug}`}
                                className="px-2.5 py-1 rounded-md bg-[#F8F8FA] hover:bg-zinc-100 border border-zinc-200/80 text-[11px] sm:text-xs font-medium text-zinc-700 transition-colors"
                              >
                                {sub.name}
                              </Link>
                            ))}
                          </div>
                        )}

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                          {preview.map((product, prodIdx) => (
                            <ProductCard
                              key={`${group.slug}-${product.id}`}
                              product={product}
                              onSelectProduct={onSelectProduct}
                              hideBuyButton={hideBuyButton}
                              priority={sectionIdx === 0 && prodIdx < 2}
                            />
                          ))}
                        </div>
                      </div>
                    ))}

                    <div className="pt-4 border-t border-zinc-200/80">
                      <h3 className="font-display text-lg sm:text-xl font-bold text-zinc-900">
                        Khám phá tất cả sản phẩm
                      </h3>
                      <p className="text-xs sm:text-sm text-zinc-600 tabular-nums mt-0.5">
                        Đang hiển thị {visibleProducts.length} / {filteredProducts.length} sản phẩm
                      </p>
                    </div>
                  </div>
                )}

                {visibleProducts.length > 0 ? (
                  <>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5 sm:gap-5">
                      {visibleProducts.map((product, index) => (
                        <ProductCard
                          key={product.id}
                          product={product}
                          onSelectProduct={onSelectProduct}
                          hideBuyButton={hideBuyButton}
                          priority={!showIndustryShowcase && index < 2}
                        />
                      ))}
                    </div>

                    {remainingCount > 0 && (
                      <div className="mt-9 flex justify-center">
                        <button
                          type="button"
                          onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                          className="min-h-[46px] px-7 py-3 bg-zinc-900 hover:bg-[#C93818] text-white text-sm sm:text-base font-semibold rounded-xl transition-colors duration-150 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 cursor-pointer"
                        >
                          Xem thêm {Math.min(PAGE_SIZE, remainingCount)} sản phẩm (còn{' '}
                          {remainingCount})
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="bg-[#F8F8FA] border border-zinc-200/80 rounded-2xl p-10 text-center">
                    <p className="text-base font-medium text-zinc-800">
                      Không có sản phẩm phù hợp với bộ lọc hiện tại.
                    </p>
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="mt-4 px-5 py-2.5 bg-[#C93818] hover:bg-[#A82D12] text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
                    >
                      Xem tất cả sản phẩm
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ProductBadge, ProductItem } from './data/affiliateCatalog';
import { useSheetCatalog } from './hooks/useSheetCatalog';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { CatalogSection } from './components/CatalogSection';
import { WhyShopSection } from './components/WhyShopSection';
import { ProductDetailPage } from './components/ProductDetailPage';
import { Footer } from './components/Footer';

const DEFAULT_TITLE = 'Hào Ba Bánh Shop – Deal Hot Shopee Chính Hãng Mỗi Ngày';

function readSlugFromPathname(): string | null {
  if (typeof window === 'undefined') return null;
  const match = window.location.pathname.match(/^\/san-pham\/([^/]+)\/?$/);
  return match && match[1] ? decodeURIComponent(match[1]) : null;
}

export default function App() {
  const {
    products,
    categories,
    loading,
    refreshing,
    error,
    isFallback,
    isLiveExternalSheet,
    refresh,
  } = useSheetCatalog();

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedBadge, setSelectedBadge] = useState<ProductBadge | 'all'>('all');
  const [activeProductSlug, setActiveProductSlug] = useState<string | null>(
    readSlugFromPathname,
  );

  useEffect(() => {
    const handlePopState = () => {
      setActiveProductSlug(readSlugFromPathname());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const activeProduct = useMemo(() => {
    if (!activeProductSlug) return null;
    const normalized = activeProductSlug.toLowerCase();
    return (
      products.find(
        (p) =>
          p.slug.toLowerCase() === normalized ||
          p.sku.toLowerCase() === normalized,
      ) || null
    );
  }, [activeProductSlug, products]);

  useEffect(() => {
    if (activeProduct) {
      document.title = `${activeProduct.name} | Hào Ba Bánh Shop`;
    } else {
      document.title = DEFAULT_TITLE;
    }
  }, [activeProduct]);

  const handleSelectProduct = useCallback((product: ProductItem) => {
    const nextPath = `/san-pham/${product.slug}`;
    if (window.location.pathname !== nextPath) {
      window.history.pushState({ slug: product.slug }, '', nextPath);
    }
    setActiveProductSlug(product.slug);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleNavigateHome = useCallback((sectionId?: string) => {
    if (window.location.pathname !== '/') {
      window.history.pushState({}, '', sectionId ? `/#${sectionId}` : '/');
    }
    setActiveProductSlug(null);

    if (sectionId) {
      window.requestAnimationFrame(() => {
        window.setTimeout(() => {
          const el = document.getElementById(sectionId);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } else {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }, 40);
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleBackToList = useCallback(
    (categorySlug?: string) => {
      if (categorySlug) {
        setSelectedCategory(categorySlug);
        handleNavigateHome('catalog');
      } else {
        handleNavigateHome('catalog');
      }
    },
    [handleNavigateHome],
  );

  const productSchemaJson = useMemo(() => {
    const itemsToInclude = activeProduct ? [activeProduct] : products.slice(0, 20);
    const schemaItems = itemsToInclude.map((product, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: {
        '@type': 'Product',
        name: product.name,
        sku: product.sku,
        category: product.categoryName,
        image: product.image || undefined,
        description: product.description || undefined,
        offers: {
          '@type': 'Offer',
          url: product.affiliateUrl,
          priceCurrency: 'VND',
          price: product.salePrice > 0 ? product.salePrice : undefined,
          availability: 'https://schema.org/InStock',
          itemCondition: 'https://schema.org/NewCondition',
        },
      },
    }));

    return JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: activeProduct
        ? activeProduct.name
        : 'Hào Ba Bánh Shop – Deal Hot Shopee Chính Hãng',
      itemListElement: schemaItems,
    });
  }, [activeProduct, products]);

  return (
    <div className="min-h-screen flex flex-col bg-white text-zinc-900">
      <script type="application/ld+json">{productSchemaJson}</script>
      <Navbar onNavigateHome={handleNavigateHome} />
      <main className="flex-1">
        {activeProductSlug ? (
          loading && products.length === 0 ? (
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 animate-pulse">
              <div className="h-5 w-64 bg-zinc-200 rounded mb-6" />
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <div className="lg:col-span-6 aspect-square bg-zinc-200 rounded-2xl" />
                <div className="lg:col-span-6 h-[380px] bg-zinc-200 rounded-2xl" />
              </div>
            </div>
          ) : activeProduct ? (
            <ProductDetailPage
              product={activeProduct}
              allProducts={products}
              onBackToList={handleBackToList}
              onSelectProduct={handleSelectProduct}
            />
          ) : (
            <section className="py-16 px-4 text-center max-w-lg mx-auto">
              <h1 className="font-display text-2xl font-bold text-zinc-900">
                Không tìm thấy sản phẩm này
              </h1>
              <p className="mt-2 text-sm text-zinc-600">
                Sản phẩm có thể đã thay đổi hoặc ngừng ưu đãi. Bạn hãy quay lại danh sách để xem
                các deal mới nhất hôm nay.
              </p>
              <button
                type="button"
                onClick={() => handleNavigateHome('catalog')}
                className="mt-6 px-6 py-3 bg-[#EE4D2D] hover:bg-[#D73211] text-white text-sm font-semibold rounded-xl transition-colors"
              >
                Quay lại trang chủ
              </button>
            </section>
          )
        ) : (
          <>
            <HeroSection
              products={products}
              loading={loading}
              onSelectProduct={handleSelectProduct}
            />
            <CatalogSection
              products={products}
              categories={categories}
              selectedCategory={selectedCategory}
              selectedBadge={selectedBadge}
              loading={loading}
              refreshing={refreshing}
              error={error}
              isLiveExternalSheet={isLiveExternalSheet}
              isFallback={isFallback}
              onSelectCategory={setSelectedCategory}
              onSelectBadge={setSelectedBadge}
              onSelectProduct={handleSelectProduct}
              onRefresh={refresh}
            />
            <WhyShopSection />
          </>
        )}
      </main>
      <Footer
        categories={categories}
        onSelectCategory={setSelectedCategory}
        onNavigateHome={handleNavigateHome}
      />
    </div>
  );
}

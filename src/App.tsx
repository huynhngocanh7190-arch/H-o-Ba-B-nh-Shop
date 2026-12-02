import { useCallback, useEffect, useMemo, useState } from 'react';
import { ProductBadge, ProductItem } from './data/affiliateCatalog';
import { buildProductDescription, inferBrand } from './utils/sheetParser';
import { useSheetCatalog } from './hooks/useSheetCatalog';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { CatalogSection } from './components/CatalogSection';
import { WhyShopSection } from './components/WhyShopSection';
import { ProductDetailPage } from './components/ProductDetailPage';
import { Footer } from './components/Footer';

const DEFAULT_TITLE = 'Hào Ba Bánh Shop – Deal Hot Shopee Chính Hãng Mỗi Ngày';
const DEFAULT_DESCRIPTION =
  'Tổng hợp deal hot Shopee chính hãng mỗi ngày tại Hào Ba Bánh Shop. Giá ưu đãi chọn lọc, không tăng giá, mở link Shopee Mall trực tiếp.';

function readSlugFromPathname(): string | null {
  if (typeof window === 'undefined') return null;
  const match = window.location.pathname.match(/^\/san-pham\/([^/]+)\/?$/);
  return match && match[1] ? decodeURIComponent(match[1]) : null;
}

function upsertHeadMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let el = document.head.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function upsertJsonLd(id: string, payload: unknown | null) {
  const existing = document.getElementById(id);
  if (!payload) {
    existing?.remove();
    return;
  }
  let script = existing as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = id;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(payload);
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

  useEffect(() => {
    const origin = window.location.origin;
    const priceValidUntil = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    if (activeProduct) {
      const productUrl = `${origin}/san-pham/${activeProduct.slug}`;
      const title = `${activeProduct.name} | Hào Ba Bánh Shop`;
      const fullDesc = buildProductDescription(activeProduct);
      const metaDesc =
        fullDesc.length > 158 ? `${fullDesc.slice(0, 155).trimEnd()}...` : fullDesc;

      document.title = title;
      upsertCanonical(productUrl);
      upsertHeadMeta('name', 'description', metaDesc);
      upsertHeadMeta('property', 'og:type', 'product');
      upsertHeadMeta('property', 'og:title', title);
      upsertHeadMeta('property', 'og:description', metaDesc);
      upsertHeadMeta('property', 'og:url', productUrl);
      if (activeProduct.image) {
        const absImg = activeProduct.image.startsWith('http')
          ? activeProduct.image
          : `${origin}${activeProduct.image}`;
        upsertHeadMeta('property', 'og:image', absImg);
      }

      const productSchema: Record<string, unknown> = {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: activeProduct.name,
        sku: activeProduct.sku,
        mpn: activeProduct.sku,
        url: productUrl,
        category: activeProduct.categoryName,
        description: fullDesc,
        brand: {
          '@type': 'Brand',
          name: inferBrand(activeProduct.name),
        },
      };

      if (activeProduct.image) {
        productSchema.image = [
          activeProduct.image.startsWith('http')
            ? activeProduct.image
            : `${origin}${activeProduct.image}`,
        ];
      }

      if (activeProduct.salePrice > 0) {
        productSchema.offers = {
          '@type': 'Offer',
          url: productUrl,
          priceCurrency: 'VND',
          price: String(activeProduct.salePrice),
          priceValidUntil,
          itemCondition: 'https://schema.org/NewCondition',
          availability: 'https://schema.org/InStock',
          seller: {
            '@type': 'Organization',
            name: 'Hào Ba Bánh Shop',
          },
        };
      }

      upsertJsonLd('product-jsonld', productSchema);
      upsertJsonLd('breadcrumb-jsonld', {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Trang chủ',
            item: `${origin}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: activeProduct.categoryName,
            item: `${origin}/#catalog`,
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: activeProduct.name,
            item: productUrl,
          },
        ],
      });
    } else {
      const homeUrl = `${origin}/`;
      document.title = DEFAULT_TITLE;
      upsertCanonical(homeUrl);
      upsertHeadMeta('name', 'description', DEFAULT_DESCRIPTION);
      upsertHeadMeta('property', 'og:type', 'website');
      upsertHeadMeta('property', 'og:title', DEFAULT_TITLE);
      upsertHeadMeta('property', 'og:description', DEFAULT_DESCRIPTION);
      upsertHeadMeta('property', 'og:url', homeUrl);

      const schemaItems = products.slice(0, 20).map((product, index) => {
        const productUrl = `${origin}/san-pham/${product.slug}`;
        return {
          '@type': 'ListItem',
          position: index + 1,
          item: {
            '@type': 'Product',
            name: product.name,
            sku: product.sku,
            url: productUrl,
            category: product.categoryName,
            image: product.image ? [product.image] : undefined,
            description: buildProductDescription(product),
            brand: {
              '@type': 'Brand',
              name: inferBrand(product.name),
            },
            offers:
              product.salePrice > 0
                ? {
                    '@type': 'Offer',
                    url: productUrl,
                    priceCurrency: 'VND',
                    price: String(product.salePrice),
                    priceValidUntil,
                    availability: 'https://schema.org/InStock',
                    itemCondition: 'https://schema.org/NewCondition',
                  }
                : undefined,
          },
        };
      });

      upsertJsonLd('product-jsonld', {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: 'Hào Ba Bánh Shop – Deal Hot Shopee Chính Hãng',
        itemListElement: schemaItems,
      });
      upsertJsonLd('breadcrumb-jsonld', null);
    }
  }, [activeProduct, products]);

  return (
    <div className="min-h-screen flex flex-col bg-white text-zinc-900">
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

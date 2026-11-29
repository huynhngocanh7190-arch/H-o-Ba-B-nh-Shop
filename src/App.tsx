import { useMemo, useState } from 'react';
import { ProductBadge } from './data/affiliateCatalog';
import { useSheetCatalog } from './hooks/useSheetCatalog';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { CategorySection } from './components/CategorySection';
import { CatalogSection } from './components/CatalogSection';
import { WhyShopSection } from './components/WhyShopSection';
import { Footer } from './components/Footer';

export default function App() {
  const {
    products,
    categories,
    loading,
    refreshing,
    error,
    isFallback,
    isLiveExternalSheet,
    configuredSheetUrl,
    refresh,
    applyCustomSheetUrl,
    resetCustomSheetUrl,
  } = useSheetCatalog();

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedBadge, setSelectedBadge] = useState<ProductBadge | 'all'>('all');

  const productSchemaJson = useMemo(() => {
    const schemaItems = products.slice(0, 20).map((product, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: {
        '@type': 'Product',
        name: product.name,
        sku: product.sku,
        category: product.categoryName,
        image: product.image || undefined,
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
      name: 'Hào Ba Bánh – Deal Hot Shopee Chính Hãng',
      itemListElement: schemaItems,
    });
  }, [products]);

  return (
    <div className="min-h-screen flex flex-col bg-white text-zinc-900">
      <script type="application/ld+json">{productSchemaJson}</script>
      <Navbar />
      <main className="flex-1">
        <HeroSection products={products} loading={loading} />
        <CategorySection
          categories={categories}
          totalCount={products.length}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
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
          onRefresh={refresh}
        />
        <WhyShopSection />
      </main>
      <Footer
        configuredSheetUrl={configuredSheetUrl}
        isLiveExternalSheet={isLiveExternalSheet}
        onApplySheetUrl={applyCustomSheetUrl}
        onResetSheetUrl={resetCustomSheetUrl}
      />
    </div>
  );
}

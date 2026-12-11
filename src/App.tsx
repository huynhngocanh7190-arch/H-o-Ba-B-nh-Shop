import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CONTACT_INFO,
  ProductBadge,
  ProductItem,
  SOCIAL_LINKS,
} from './data/affiliateCatalog';
import { buildProductDescription, inferBrand, sanitizeMerchantTitle } from './utils/sheetParser';
import { useSheetCatalog } from './hooks/useSheetCatalog';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { CatalogSection } from './components/CatalogSection';
import { WhyShopSection } from './components/WhyShopSection';
import { ProductDetailPage } from './components/ProductDetailPage';
import { ReturnPolicyPage } from './components/ReturnPolicyPage';
import { ContactPage } from './components/ContactPage';
import { PrivacyPolicyPage } from './components/PrivacyPolicyPage';
import { AboutPage } from './components/AboutPage';
import { Footer } from './components/Footer';

const DEFAULT_TITLE = 'Hào Ba Bánh Shop – Deal Hot Chính Hãng Mỗi Ngày';
const DEFAULT_DESCRIPTION =
  'Tổng hợp deal hot chính hãng mỗi ngày tại Hào Ba Bánh Shop. Giá ưu đãi chọn lọc, không tăng giá, đặt mua trực tiếp tại gian hàng uy tín.';
const DEFAULT_OG_IMAGE_PATH = '/src/assets/images/og_haobabanh_shop_1796956395217.jpg';
const RETURN_POLICY_PATH = '/chinh-sach-tra-hang-hoan-tien';
const RETURN_POLICY_TITLE = 'Chính sách Trả hàng & Hoàn tiền | Hào Ba Bánh Shop';
const RETURN_POLICY_DESCRIPTION =
  'Cẩm nang Trả hàng và Hoàn tiền trong 15 ngày: điều kiện đổi ý, quy trình quay video mở hộp, miễn phí vận chuyển trả hàng và thời gian nhận lại tiền.';
const CONTACT_PATH = '/lien-he';
const CONTACT_TITLE = 'Liên hệ Hào Ba Bánh Shop | SĐT & Zalo 0932 574 379';
const CONTACT_DESCRIPTION =
  'Thông tin liên hệ Hào Ba Bánh Shop: SĐT/Zalo 0932 574 379, Email doxuanhao@gmail.com, Địa chỉ 101/29/10/10 Phạm Thị Tôm, Đông Thạnh, Hóc Môn, Hồ Chí Minh.';
const PRIVACY_PATH = '/chinh-sach-bao-mat';
const PRIVACY_TITLE = 'Chính sách Bảo mật Thông tin | Hào Ba Bánh Shop';
const PRIVACY_DESCRIPTION =
  'Chính sách bảo mật dữ liệu người dùng tại Hào Ba Bánh Shop: không yêu cầu đăng nhập, không thu thập thẻ thanh toán, minh bạch cookie đo lường và liên kết chính hãng.';
const ABOUT_PATH = '/gioi-thieu';
const ABOUT_TITLE = 'Giới thiệu Hào Ba Bánh Shop & Điều khoản hoạt động';
const ABOUT_DESCRIPTION =
  'Tìm hiểu về Hào Ba Bánh Shop tại Hóc Môn, TP.HCM: kênh tổng hợp xe điện ba bánh, xe đạp, mũ bảo hiểm, công nghệ và đồ ăn vặt chính hãng minh bạch giá bán.';

type ActiveRoute =
  | { view: 'home' }
  | { view: 'return-policy' }
  | { view: 'contact' }
  | { view: 'privacy' }
  | { view: 'about' }
  | { view: 'product'; slug: string };

function readRouteFromPathname(): ActiveRoute {
  if (typeof window === 'undefined') return { view: 'home' };
  const cleanPath = window.location.pathname.replace(/\/+$/, '') || '/';
  if (cleanPath === RETURN_POLICY_PATH) {
    return { view: 'return-policy' };
  }
  if (cleanPath === CONTACT_PATH) {
    return { view: 'contact' };
  }
  if (cleanPath === PRIVACY_PATH) {
    return { view: 'privacy' };
  }
  if (cleanPath === ABOUT_PATH) {
    return { view: 'about' };
  }
  const match = cleanPath.match(/^\/san-pham\/([^/]+)$/);
  if (match && match[1]) {
    return { view: 'product', slug: decodeURIComponent(match[1]) };
  }
  return { view: 'home' };
}

function upsertHeadMeta(attr: 'name' | 'property', key: string, content: string) {
  const existing = document.head.querySelectorAll(`meta[${attr}="${key}"]`);
  let el = existing[0] as Element | undefined;
  for (let i = 1; i < existing.length; i++) {
    existing[i].remove();
  }
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  const existing = document.head.querySelectorAll('link[rel="canonical"]');
  let el = existing[0] as Element | undefined;
  for (let i = 1; i < existing.length; i++) {
    existing[i].remove();
  }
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
  const [route, setRoute] = useState<ActiveRoute>(readRouteFromPathname);

  useEffect(() => {
    const handlePopState = () => {
      setRoute(readRouteFromPathname());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const activeProductSlug = route.view === 'product' ? route.slug : null;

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
    setRoute({ view: 'product', slug: product.slug });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenReturnPolicy = useCallback(() => {
    if (window.location.pathname !== RETURN_POLICY_PATH) {
      window.history.pushState({}, '', RETURN_POLICY_PATH);
    }
    setRoute({ view: 'return-policy' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenContact = useCallback(() => {
    if (window.location.pathname !== CONTACT_PATH) {
      window.history.pushState({}, '', CONTACT_PATH);
    }
    setRoute({ view: 'contact' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenPrivacyPolicy = useCallback(() => {
    if (window.location.pathname !== PRIVACY_PATH) {
      window.history.pushState({}, '', PRIVACY_PATH);
    }
    setRoute({ view: 'privacy' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenAbout = useCallback(() => {
    if (window.location.pathname !== ABOUT_PATH) {
      window.history.pushState({}, '', ABOUT_PATH);
    }
    setRoute({ view: 'about' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleNavigateHome = useCallback((sectionId?: string) => {
    if (window.location.pathname !== '/') {
      window.history.pushState({}, '', sectionId ? `/#${sectionId}` : '/');
    }
    setRoute({ view: 'home' });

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
    const defaultOgImage = `${origin}${DEFAULT_OG_IMAGE_PATH}`;
    const priceValidUntil = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    const orgSchema = {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'Hào Ba Bánh Shop',
      url: `${origin}/`,
      logo: defaultOgImage,
      telephone: '+84932574379',
      email: CONTACT_INFO.email,
      address: {
        '@type': 'PostalAddress',
        streetAddress: '101/29/10/10 Phạm Thị Tôm, Đông Thạnh, Hóc Môn',
        addressLocality: 'Hồ Chí Minh',
        addressCountry: 'VN',
      },
      contactPoint: {
        '@type': 'ContactPoint',
        telephone: '+84932574379',
        contactType: 'customer service',
        areaServed: 'VN',
        availableLanguage: ['Vietnamese'],
      },
      sameAs: SOCIAL_LINKS.map((item) => item.href),
    };

    const buildOfferShippingAndReturn = () => ({
      shippingDetails: {
        '@type': 'OfferShippingDetails',
        shippingRate: {
          '@type': 'MonetaryAmount',
          value: '0',
          currency: 'VND',
        },
        shippingDestination: {
          '@type': 'DefinedRegion',
          addressCountry: 'VN',
        },
        deliveryTime: {
          '@type': 'ShippingDeliveryTime',
          handlingTime: {
            '@type': 'QuantitativeValue',
            minValue: 0,
            maxValue: 1,
            unitCode: 'DAY',
          },
          transitTime: {
            '@type': 'QuantitativeValue',
            minValue: 1,
            maxValue: 5,
            unitCode: 'DAY',
          },
        },
      },
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: 'VN',
        returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
        merchantReturnDays: 15,
        returnMethod: 'https://schema.org/ReturnByMail',
        returnFees: 'https://schema.org/FreeReturn',
        merchantReturnLink: `${origin}${RETURN_POLICY_PATH}`,
      },
    });

    upsertJsonLd('org-jsonld', orgSchema);

    if (activeProduct) {
      const productUrl = `${origin}/san-pham/${activeProduct.slug}`;
      const title = `${activeProduct.name} | Hào Ba Bánh Shop`;
      const fullDesc = buildProductDescription(activeProduct);
      const metaDesc =
        fullDesc.length > 158 ? `${fullDesc.slice(0, 155).trimEnd()}...` : fullDesc;
      const absImg = activeProduct.image
        ? activeProduct.image.startsWith('http')
          ? activeProduct.image
          : `${origin}${activeProduct.image}`
        : defaultOgImage;

      document.title = title;
      upsertCanonical(productUrl);
      upsertHeadMeta('name', 'description', metaDesc);
      upsertHeadMeta('property', 'og:type', 'product');
      upsertHeadMeta('property', 'og:title', title);
      upsertHeadMeta('property', 'og:description', metaDesc);
      upsertHeadMeta('property', 'og:url', productUrl);
      upsertHeadMeta('property', 'og:image', absImg);
      upsertHeadMeta('name', 'twitter:title', title);
      upsertHeadMeta('name', 'twitter:description', metaDesc);
      upsertHeadMeta('name', 'twitter:image', absImg);

      const productSchema: Record<string, unknown> = {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: sanitizeMerchantTitle(activeProduct.name),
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

      const rawGallery =
        activeProduct.images && activeProduct.images.length > 0
          ? activeProduct.images
          : activeProduct.image
            ? [activeProduct.image]
            : [];
      const uniqueSchemaImages = Array.from(
        new Set(
          rawGallery.map((img) =>
            img.startsWith('http') ? img : `${origin}${img}`,
          ),
        ),
      );
      if (uniqueSchemaImages.length > 0) {
        productSchema.image = uniqueSchemaImages;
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
          ...buildOfferShippingAndReturn(),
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
    } else if (route.view === 'return-policy') {
      const policyUrl = `${origin}${RETURN_POLICY_PATH}`;
      document.title = RETURN_POLICY_TITLE;
      upsertCanonical(policyUrl);
      upsertHeadMeta('name', 'description', RETURN_POLICY_DESCRIPTION);
      upsertHeadMeta('property', 'og:type', 'article');
      upsertHeadMeta('property', 'og:title', RETURN_POLICY_TITLE);
      upsertHeadMeta('property', 'og:description', RETURN_POLICY_DESCRIPTION);
      upsertHeadMeta('property', 'og:url', policyUrl);
      upsertHeadMeta('property', 'og:image', defaultOgImage);
      upsertHeadMeta('name', 'twitter:title', RETURN_POLICY_TITLE);
      upsertHeadMeta('name', 'twitter:description', RETURN_POLICY_DESCRIPTION);
      upsertHeadMeta('name', 'twitter:image', defaultOgImage);
      upsertJsonLd('product-jsonld', {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: RETURN_POLICY_TITLE,
        description: RETURN_POLICY_DESCRIPTION,
        url: policyUrl,
        inLanguage: 'vi',
      });
      upsertJsonLd('breadcrumb-jsonld', {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${origin}/` },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Chính sách trả hàng & hoàn tiền',
            item: policyUrl,
          },
        ],
      });
    } else if (route.view === 'contact') {
      const contactUrl = `${origin}${CONTACT_PATH}`;
      document.title = CONTACT_TITLE;
      upsertCanonical(contactUrl);
      upsertHeadMeta('name', 'description', CONTACT_DESCRIPTION);
      upsertHeadMeta('property', 'og:type', 'website');
      upsertHeadMeta('property', 'og:title', CONTACT_TITLE);
      upsertHeadMeta('property', 'og:description', CONTACT_DESCRIPTION);
      upsertHeadMeta('property', 'og:url', contactUrl);
      upsertHeadMeta('property', 'og:image', defaultOgImage);
      upsertHeadMeta('name', 'twitter:title', CONTACT_TITLE);
      upsertHeadMeta('name', 'twitter:description', CONTACT_DESCRIPTION);
      upsertHeadMeta('name', 'twitter:image', defaultOgImage);
      upsertJsonLd('product-jsonld', {
        '@context': 'https://schema.org',
        '@type': 'ContactPage',
        name: CONTACT_TITLE,
        description: CONTACT_DESCRIPTION,
        url: contactUrl,
        inLanguage: 'vi',
        mainEntity: orgSchema,
      });
      upsertJsonLd('breadcrumb-jsonld', {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${origin}/` },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Liên hệ',
            item: contactUrl,
          },
        ],
      });
    } else if (route.view === 'privacy') {
      const privacyUrl = `${origin}${PRIVACY_PATH}`;
      document.title = PRIVACY_TITLE;
      upsertCanonical(privacyUrl);
      upsertHeadMeta('name', 'description', PRIVACY_DESCRIPTION);
      upsertHeadMeta('property', 'og:type', 'article');
      upsertHeadMeta('property', 'og:title', PRIVACY_TITLE);
      upsertHeadMeta('property', 'og:description', PRIVACY_DESCRIPTION);
      upsertHeadMeta('property', 'og:url', privacyUrl);
      upsertHeadMeta('property', 'og:image', defaultOgImage);
      upsertHeadMeta('name', 'twitter:title', PRIVACY_TITLE);
      upsertHeadMeta('name', 'twitter:description', PRIVACY_DESCRIPTION);
      upsertHeadMeta('name', 'twitter:image', defaultOgImage);
      upsertJsonLd('product-jsonld', {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: PRIVACY_TITLE,
        description: PRIVACY_DESCRIPTION,
        url: privacyUrl,
        inLanguage: 'vi',
      });
      upsertJsonLd('breadcrumb-jsonld', {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${origin}/` },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Chính sách bảo mật',
            item: privacyUrl,
          },
        ],
      });
    } else if (route.view === 'about') {
      const aboutUrl = `${origin}${ABOUT_PATH}`;
      document.title = ABOUT_TITLE;
      upsertCanonical(aboutUrl);
      upsertHeadMeta('name', 'description', ABOUT_DESCRIPTION);
      upsertHeadMeta('property', 'og:type', 'website');
      upsertHeadMeta('property', 'og:title', ABOUT_TITLE);
      upsertHeadMeta('property', 'og:description', ABOUT_DESCRIPTION);
      upsertHeadMeta('property', 'og:url', aboutUrl);
      upsertHeadMeta('property', 'og:image', defaultOgImage);
      upsertHeadMeta('name', 'twitter:title', ABOUT_TITLE);
      upsertHeadMeta('name', 'twitter:description', ABOUT_DESCRIPTION);
      upsertHeadMeta('name', 'twitter:image', defaultOgImage);
      upsertJsonLd('product-jsonld', {
        '@context': 'https://schema.org',
        '@type': 'AboutPage',
        name: ABOUT_TITLE,
        description: ABOUT_DESCRIPTION,
        url: aboutUrl,
        inLanguage: 'vi',
        mainEntity: orgSchema,
      });
      upsertJsonLd('breadcrumb-jsonld', {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${origin}/` },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Giới thiệu',
            item: aboutUrl,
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
      upsertHeadMeta('property', 'og:image', defaultOgImage);
      upsertHeadMeta('name', 'twitter:title', DEFAULT_TITLE);
      upsertHeadMeta('name', 'twitter:description', DEFAULT_DESCRIPTION);
      upsertHeadMeta('name', 'twitter:image', defaultOgImage);

      const schemaItems = products.slice(0, 20).map((product, index) => {
        const productUrl = `${origin}/san-pham/${product.slug}`;
        return {
          '@type': 'ListItem',
          position: index + 1,
          item: {
            '@type': 'Product',
            name: sanitizeMerchantTitle(product.name),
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
                    ...buildOfferShippingAndReturn(),
                  }
                : undefined,
          },
        };
      });

      upsertJsonLd('product-jsonld', {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: 'Hào Ba Bánh Shop – Deal Hot Chính Hãng',
        itemListElement: schemaItems,
      });
      upsertJsonLd('breadcrumb-jsonld', null);
    }
  }, [activeProduct, products, route.view]);

  return (
    <div className="min-h-screen flex flex-col bg-white text-zinc-900">
      <Navbar onNavigateHome={handleNavigateHome} onOpenContact={handleOpenContact} />
      <main className="flex-1">
        {route.view === 'return-policy' ? (
          <ReturnPolicyPage onNavigateHome={handleNavigateHome} />
        ) : route.view === 'contact' ? (
          <ContactPage
            onNavigateHome={handleNavigateHome}
            onOpenReturnPolicy={handleOpenReturnPolicy}
          />
        ) : route.view === 'privacy' ? (
          <PrivacyPolicyPage
            onNavigateHome={handleNavigateHome}
            onOpenContact={handleOpenContact}
            onOpenReturnPolicy={handleOpenReturnPolicy}
          />
        ) : route.view === 'about' ? (
          <AboutPage
            onNavigateHome={handleNavigateHome}
            onOpenContact={handleOpenContact}
            onOpenReturnPolicy={handleOpenReturnPolicy}
            onOpenPrivacyPolicy={handleOpenPrivacyPolicy}
          />
        ) : activeProductSlug ? (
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
              onOpenReturnPolicy={handleOpenReturnPolicy}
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
        onOpenReturnPolicy={handleOpenReturnPolicy}
        onOpenContact={handleOpenContact}
        onOpenPrivacyPolicy={handleOpenPrivacyPolicy}
        onOpenAbout={handleOpenAbout}
      />
    </div>
  );
}

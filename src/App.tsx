import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useMatch,
  useNavigate,
  useParams,
} from 'react-router-dom';
import { ChevronRight, Loader2 } from 'lucide-react';
import {
  CONTACT_INFO,
  CategorySummary,
  ProductBadge,
  ProductItem,
  SOCIAL_LINKS,
  findCategoryBySlug,
  findProductBySlug,
  getProductSlug,
  normalizeSlugParam,
} from './data/affiliateCatalog';
import {
  buildConciseProductTitle,
  buildProductDescription,
  buildProductMetaDescription,
  inferBrand,
  sanitizeMerchantTitle,
  sanitizeProductText,
} from './utils/sheetParser';
import {
  captureTrafficAttribution,
  initGoogleTag,
  installGlobalOutboundFallbackTracker,
  trackPageView,
} from './utils/tracking';
import { useSheetCatalog } from './hooks/useSheetCatalog';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { BlogPost, findBlogPostBySlug, resolvePrimaryBlogCoverUrl } from './data/blogPosts';
import { useBlogPosts } from './hooks/useBlogPosts';

const CatalogSection = lazy(() =>
  import('./components/CatalogSection').then((m) => ({ default: m.CatalogSection })),
);
const WhyShopSection = lazy(() =>
  import('./components/WhyShopSection').then((m) => ({ default: m.WhyShopSection })),
);
const Footer = lazy(() =>
  import('./components/Footer').then((m) => ({ default: m.Footer })),
);

function CatalogFallbackSkeleton() {
  return (
    <section id="categories" className="py-10 sm:py-14 bg-white min-h-[900px]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 animate-pulse">
        <div className="h-8 w-64 bg-zinc-200 rounded mb-6" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
          <div className="hidden lg:block lg:col-span-3 h-[520px] bg-zinc-100 rounded-2xl" />
          <div className="lg:col-span-9 grid grid-cols-2 md:grid-cols-3 gap-3.5 sm:gap-5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="bg-white rounded-2xl border border-zinc-200/80 overflow-hidden">
                <div className="aspect-square w-full bg-zinc-200/80" />
                <div className="p-4 space-y-2.5">
                  <div className="h-3.5 w-1/2 bg-zinc-200 rounded" />
                  <div className="h-4 w-full bg-zinc-200 rounded" />
                  <div className="h-5 w-2/3 bg-zinc-200 rounded" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

const ProductDetailPage = lazy(() =>
  import('./components/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage })),
);
const ReturnPolicyPage = lazy(() =>
  import('./components/ReturnPolicyPage').then((m) => ({ default: m.ReturnPolicyPage })),
);
const ContactPage = lazy(() =>
  import('./components/ContactPage').then((m) => ({ default: m.ContactPage })),
);
const PrivacyPolicyPage = lazy(() =>
  import('./components/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage })),
);
const AboutPage = lazy(() =>
  import('./components/AboutPage').then((m) => ({ default: m.AboutPage })),
);
const BlogListPage = lazy(() =>
  import('./components/BlogListPage').then((m) => ({ default: m.BlogListPage })),
);
const BlogDetailPage = lazy(() =>
  import('./components/BlogDetailPage').then((m) => ({ default: m.BlogDetailPage })),
);

function RouteLoadingFallback() {
  return (
    <div className="bg-[#F8F8FA] min-h-[60vh] py-12 px-4">
      <div className="max-w-[1200px] mx-auto flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-6 h-6 text-[#C63012] animate-spin" aria-hidden="true" />
        <p className="text-sm font-medium text-zinc-700">Đang tải trang...</p>
      </div>
    </div>
  );
}

const CANONICAL_ORIGIN = 'https://www.haobabanh.com';
const DEFAULT_TITLE = 'Hào Ba Bánh Shop – Deal Hot Chính Hãng Mỗi Ngày';
const DEFAULT_DESCRIPTION =
  'Tổng hợp deal hot chính hãng mỗi ngày tại Hào Ba Bánh Shop. Giá ưu đãi chọn lọc, không tăng giá, đặt mua trực tiếp tại gian hàng uy tín.';
const DEFAULT_OG_IMAGE_PATH = '/src/assets/images/og_haobabanh_shop_1796956395217.jpg';
const BLOG_PATH = '/blog';
const BLOG_TITLE = 'Kinh nghiệm mua hàng & Đánh giá thực tế | Hào Ba Bánh Shop';
const BLOG_DESCRIPTION =
  'Chuyên mục kinh nghiệm chọn mua xe điện 3 bánh cho người già, phụ kiện an toàn và đánh giá sản phẩm chính hãng thực tế tại Hào Ba Bánh Shop.';
const RETURN_POLICY_PATH = '/chinh-sach-tra-hang-hoan-tien';
const RETURN_POLICY_TITLE = 'Chính sách Trả hàng & Hoàn tiền | Hào Ba Bánh Shop';
const RETURN_POLICY_DESCRIPTION =
  'Cẩm nang Trả hàng và Hoàn tiền trong 15 ngày: điều kiện đổi ý, quy trình quay video mở hộp, miễn phí vận chuyển trả hàng và thời gian nhận lại tiền.';
const CONTACT_PATH = '/lien-he';
const CONTACT_TITLE = 'Liên hệ Hào Ba Bánh Shop | SĐT & Zalo 0932 574 379';
const CONTACT_DESCRIPTION =
  'Thông tin liên hệ Hào Ba Bánh Shop: SĐT/Zalo 0932 574 379, Email doxuanhao@gmail.com, Địa chỉ 101/29/10/10 Đường ĐT 7-3, Ấp 4, xã Đông Thạnh, huyện Hóc Môn, Thành phố Hồ Chí Minh, Việt Nam.';
const PRIVACY_PATH = '/chinh-sach-bao-mat';
const PRIVACY_TITLE = 'Chính sách Bảo mật Thông tin | Hào Ba Bánh Shop';
const PRIVACY_DESCRIPTION =
  'Chính sách bảo mật dữ liệu người dùng tại Hào Ba Bánh Shop: không yêu cầu đăng nhập, không thu thập thẻ thanh toán, minh bạch cookie đo lường và liên kết chính hãng.';
const ABOUT_PATH = '/gioi-thieu';
const ABOUT_TITLE = 'Giới thiệu Hào Ba Bánh Shop & Điều khoản hoạt động';
const ABOUT_DESCRIPTION =
  'Tìm hiểu về Hào Ba Bánh Shop tại Hóc Môn, TP.HCM: kênh tổng hợp xe điện ba bánh, xe đạp, mũ bảo hiểm, công nghệ và đồ ăn vặt chính hãng minh bạch giá bán.';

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

function resolveOfferValidFrom(priceUpdatedAt?: string): string {
  const today = new Date().toISOString().slice(0, 10);
  const raw = String(priceUpdatedAt || '').trim();
  if (!raw) return today;

  const isoMatch = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (y >= 2020 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  const vnMatch = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (vnMatch) {
    const d = Number(vnMatch[1]);
    const m = Number(vnMatch[2]);
    const y = Number(vnMatch[3]);
    if (y >= 2020 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  return today;
}

interface CategoryRouteViewProps {
  products: ProductItem[];
  categories: CategorySummary[];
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

function CategoryRouteView({
  products,
  categories,
  selectedBadge,
  loading,
  refreshing,
  error,
  isLiveExternalSheet,
  isFallback,
  onSelectCategory,
  onSelectBadge,
  onRefresh,
}: CategoryRouteViewProps) {
  const { slug } = useParams<{ slug: string }>();
  const matchedCategory = useMemo(
    () => findCategoryBySlug(categories, slug),
    [categories, slug],
  );

  if (!loading && !refreshing && categories.length > 0 && !matchedCategory) {
    return (
      <section className="py-16 px-4 text-center max-w-lg mx-auto">
        <h1 className="font-display text-2xl font-bold text-zinc-900">
          Không tìm thấy danh mục này
        </h1>
        <p className="mt-2 text-sm text-zinc-600">
          Danh mục có thể đã được đổi tên hoặc cập nhật mới. Bạn hãy quay lại trang chủ để xem toàn
          bộ sản phẩm đang có ưu đãi.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center justify-center px-6 py-3 bg-[#C93818] hover:bg-[#A82D12] text-white text-sm font-semibold rounded-xl transition-colors"
        >
          Quay lại trang chủ
        </Link>
      </section>
    );
  }

  const activeCategorySlug = matchedCategory ? matchedCategory.slug : slug || 'all';

  return (
    <>
      <div className="bg-white border-b border-zinc-200/80">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-3 flex items-center gap-1.5 text-xs sm:text-sm text-zinc-600 overflow-x-auto">
          <Link
            to="/"
            className="hover:text-[#C63012] transition-colors whitespace-nowrap shrink-0 font-medium text-zinc-700"
          >
            Trang chủ
          </Link>
          <ChevronRight className="w-3.5 h-3.5 shrink-0 text-zinc-600" aria-hidden="true" />
          <span className="text-zinc-900 font-medium truncate">
            {matchedCategory?.name || 'Danh mục sản phẩm'}
          </span>
        </div>
      </div>

      <Suspense fallback={<CatalogFallbackSkeleton />}>
        <CatalogSection
          products={products}
          categories={categories}
          selectedCategory={activeCategorySlug}
          selectedBadge={selectedBadge}
          isCategoryPage
          loading={loading}
          refreshing={refreshing}
          error={error}
          isLiveExternalSheet={isLiveExternalSheet}
          isFallback={isFallback}
          onSelectCategory={onSelectCategory}
          onSelectBadge={onSelectBadge}
          onRefresh={onRefresh}
        />
        <WhyShopSection />
      </Suspense>
    </>
  );
}

interface ProductRouteViewProps {
  products: ProductItem[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  onRefresh: () => Promise<void>;
}

function ProductRouteView({
  products,
  loading,
  refreshing,
  error,
  onRefresh,
}: ProductRouteViewProps) {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  const stateProduct = (location.state as { product?: ProductItem } | null)?.product ?? null;

  const matchedFromCatalog = useMemo(
    () => findProductBySlug(products, slug),
    [products, slug],
  );

  const activeProduct = useMemo(() => {
    if (matchedFromCatalog) return matchedFromCatalog;
    if (stateProduct && slug) {
      const targetSlug = normalizeSlugParam(slug);
      const stateSlug = getProductSlug(stateProduct);
      if (targetSlug && stateSlug && targetSlug === stateSlug) {
        return stateProduct;
      }
    }
    return null;
  }, [matchedFromCatalog, stateProduct, slug]);

  // Luôn hiển thị trạng thái "Đang tải sản phẩm..." trong lúc đang tải dữ liệu từ Google Sheets
  if (!activeProduct && (loading || refreshing || (products.length === 0 && !error))) {
    return (
      <div className="bg-[#F8F8FA] min-h-[70vh] py-10 sm:py-14">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
          <div
            role="status"
            aria-live="polite"
            className="mb-8 flex items-center justify-center gap-3 rounded-2xl bg-white border border-zinc-200/85 px-6 py-5 text-zinc-700 shadow-xs"
          >
            <Loader2 className="w-5 h-5 text-[#C63012] animate-spin shrink-0" aria-hidden="true" />
            <span className="font-display text-base sm:text-lg font-semibold text-zinc-900">
              Đang tải sản phẩm...
            </span>
          </div>

          <div className="animate-pulse">
            <div className="h-5 w-64 bg-zinc-200 rounded mb-6" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-6 aspect-square bg-zinc-200 rounded-2xl" />
              <div className="lg:col-span-6 h-[380px] bg-zinc-200 rounded-2xl" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!activeProduct && products.length === 0 && error) {
    return (
      <section className="py-16 px-4 text-center max-w-lg mx-auto">
        <h1 className="font-display text-2xl font-bold text-zinc-900">
          Không thể tải dữ liệu sản phẩm
        </h1>
        <p className="mt-2 text-sm text-zinc-600">{error}</p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => void onRefresh()}
            className="inline-flex items-center justify-center px-6 py-3 bg-[#C93818] hover:bg-[#A82D12] text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
          >
            Thử tải lại
          </button>
          <Link
            to="/"
            className="inline-flex items-center justify-center px-6 py-3 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-sm font-semibold rounded-xl transition-colors"
          >
            Quay lại trang chủ
          </Link>
        </div>
      </section>
    );
  }

  if (!activeProduct) {
    return (
      <section className="py-16 px-4 text-center max-w-lg mx-auto">
        <h1 className="font-display text-2xl font-bold text-zinc-900">
          Không tìm thấy sản phẩm này
        </h1>
        <p className="mt-2 text-sm text-zinc-600">
          Sản phẩm có thể đã thay đổi hoặc ngừng ưu đãi. Bạn hãy quay lại danh sách để xem các deal
          mới nhất hôm nay.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center justify-center px-6 py-3 bg-[#C93818] hover:bg-[#A82D12] text-white text-sm font-semibold rounded-xl transition-colors"
        >
          Quay lại trang chủ
        </Link>
      </section>
    );
  }

  const normalizedCurrentSlug = normalizeSlugParam(slug);
  const canonicalSlug = getProductSlug(activeProduct);
  if (normalizedCurrentSlug && canonicalSlug && normalizedCurrentSlug !== canonicalSlug) {
    return <Navigate to={`/san-pham/${canonicalSlug}`} replace />;
  }

  return <ProductDetailPage product={activeProduct} allProducts={products} />;
}

interface BlogDetailRouteViewProps {
  posts: BlogPost[];
  blogLoading: boolean;
  products: ProductItem[];
  loading: boolean;
}

function BlogDetailRouteView({
  posts,
  blogLoading,
  products,
  loading,
}: BlogDetailRouteViewProps) {
  const { slug } = useParams<{ slug: string }>();
  const post = useMemo(() => findBlogPostBySlug(slug, posts), [posts, slug]);

  if (!post && blogLoading) {
    return (
      <div className="bg-[#F8F8FA] min-h-[70vh] py-10 sm:py-14">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
          <div
            role="status"
            aria-live="polite"
            className="mb-8 flex items-center justify-center gap-3 rounded-2xl bg-white border border-zinc-200/85 px-6 py-5 text-zinc-700 shadow-xs"
          >
            <Loader2 className="w-5 h-5 text-[#C63012] animate-spin shrink-0" aria-hidden="true" />
            <span className="font-display text-base sm:text-lg font-semibold text-zinc-900">
              Đang tải bài viết...
            </span>
          </div>

          <div className="animate-pulse max-w-3xl mx-auto space-y-4">
            <div className="h-8 w-3/4 bg-zinc-200 rounded" />
            <div className="h-4 w-full bg-zinc-200 rounded" />
            <div className="aspect-[16/9] w-full bg-zinc-200 rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  if (!post) {
    return (
      <section className="py-16 px-4 text-center max-w-lg mx-auto">
        <h1 className="font-display text-2xl font-bold text-zinc-900">
          Không tìm thấy bài viết này
        </h1>
        <p className="mt-2 text-sm text-zinc-600">
          Bài viết có thể đã được di chuyển hoặc cập nhật đường dẫn mới. Bạn hãy xem danh sách bài
          viết kinh nghiệm mua hàng mới nhất nhé.
        </p>
        <Link
          to="/blog"
          className="mt-6 inline-flex items-center justify-center px-6 py-3 bg-[#C93818] hover:bg-[#A82D12] text-white text-sm font-semibold rounded-xl transition-colors"
        >
          Xem mục Kinh nghiệm mua hàng
        </Link>
      </section>
    );
  }

  return (
    <BlogDetailPage key={post.slug} post={post} allProducts={products} loadingProducts={loading} />
  );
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
  const location = useLocation();
  const cleanPathname = location.pathname.replace(/\/+$/, '') || '/';
  const isBlogRoute = cleanPathname === BLOG_PATH || cleanPathname.startsWith(`${BLOG_PATH}/`);

  const { posts: blogPosts, loading: blogLoading } = useBlogPosts(isBlogRoute);

  const [selectedBadge, setSelectedBadge] = useState<ProductBadge | 'all'>('all');
  const navigate = useNavigate();

  const productMatch = useMatch('/san-pham/:slug');
  const categoryMatch = useMatch('/danh-muc/:slug');
  const blogMatch = useMatch('/blog/:slug');

  const activeProduct = useMemo(
    () => findProductBySlug(products, productMatch?.params.slug),
    [products, productMatch?.params.slug],
  );

  const activeCategory = useMemo(
    () => findCategoryBySlug(categories, categoryMatch?.params.slug),
    [categories, categoryMatch?.params.slug],
  );

  const activeBlogPost = useMemo(
    () => findBlogPostBySlug(blogMatch?.params.slug, blogPosts),
    [blogMatch?.params.slug, blogPosts],
  );

  const scrollToElementOrTop = useCallback((sectionId?: string) => {
    if (!sectionId || sectionId === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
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
  }, []);

  const handleNavigateHome = useCallback(
    (sectionId?: string) => {
      if (cleanPathname !== '/') {
        navigate('/', { state: sectionId ? { scrollTo: sectionId } : undefined });
      } else {
        scrollToElementOrTop(sectionId);
      }
    },
    [cleanPathname, navigate, scrollToElementOrTop],
  );

  const handleSelectCategory = useCallback(
    (categorySlug: string) => {
      if (!categorySlug || categorySlug === 'all') {
        navigate('/');
      } else {
        navigate(`/danh-muc/${categorySlug}`);
      }
    },
    [navigate],
  );

  const handleOpenReturnPolicy = useCallback(() => {
    navigate(RETURN_POLICY_PATH);
  }, [navigate]);

  const handleOpenContact = useCallback(() => {
    navigate(CONTACT_PATH);
  }, [navigate]);

  const handleOpenPrivacyPolicy = useCallback(() => {
    navigate(PRIVACY_PATH);
  }, [navigate]);

  // Cuộn mượt lên đầu trang hoặc tới section chỉ định (không dùng dấu # trên URL)
  useEffect(() => {
    const state = location.state as { scrollTo?: string } | null;
    if (state?.scrollTo) {
      scrollToElementOrTop(state.scrollTo);
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [location.pathname, location.state, scrollToElementOrTop]);

  // Khởi tạo Google Tag (GA4 + Google Ads) một lần duy nhất cho SPA (không nạp trùng script)
  useEffect(() => {
    initGoogleTag();
    return installGlobalOutboundFallbackTracker();
  }, []);

  // Đọc & lưu nguồn truy cập (gclid, gbraid, wbraid, fbclid, utm_*, referrer) trong 7 ngày
  useEffect(() => {
    captureTrafficAttribution({
      search: location.search,
      pathname: location.pathname,
    });
  }, [location.pathname, location.search]);

  // Cập nhật SEO metadata, canonical và Schema.org JSON-LD theo đúng route hiện tại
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
        streetAddress: '101/29/10/10 Đường ĐT 7-3, Ấp 4, xã Đông Thạnh, huyện Hóc Môn',
        addressLocality: 'Thành phố Hồ Chí Minh',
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
        merchantReturnLink: `${CANONICAL_ORIGIN}${RETURN_POLICY_PATH}`,
      },
    });

    upsertJsonLd('org-jsonld', orgSchema);

    if (activeProduct) {
      const productUrl = `${CANONICAL_ORIGIN}/san-pham/${activeProduct.slug}`;
      const categoryUrl = `${CANONICAL_ORIGIN}/danh-muc/${activeProduct.categorySlug}`;
      const conciseName = buildConciseProductTitle(activeProduct.name, 58);
      const title = `${conciseName} | Hào Ba Bánh Shop`;
      const fullDesc = buildProductDescription(activeProduct);
      const metaDesc = buildProductMetaDescription(activeProduct);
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

      const productSchema: Record<string, unknown> = {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: sanitizeMerchantTitle(activeProduct.name),
        sku: activeProduct.sku,
        mpn: activeProduct.sku,
        url: productUrl,
        category: activeProduct.categoryName,
        description: fullDesc,
        image: uniqueSchemaImages.length > 0 ? uniqueSchemaImages : [defaultOgImage],
        brand: {
          '@type': 'Brand',
          name: inferBrand(activeProduct.name),
        },
        offers: {
          '@type': 'Offer',
          url: productUrl,
          priceCurrency: 'VND',
          price: String(activeProduct.salePrice > 0 ? activeProduct.salePrice : 0),
          validFrom: resolveOfferValidFrom(activeProduct.priceUpdatedAt),
          priceValidUntil,
          itemCondition: 'https://schema.org/NewCondition',
          availability: 'https://schema.org/InStock',
          ...buildOfferShippingAndReturn(),
          seller: {
            '@type': 'Organization',
            name: 'Hào Ba Bánh Shop',
          },
        },
      };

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
            item: categoryUrl,
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: sanitizeProductText(activeProduct.name, { field: 'title' }) || activeProduct.name,
            item: productUrl,
          },
        ],
      });
    } else if (activeCategory) {
      const categoryUrl = `${origin}/danh-muc/${activeCategory.slug}`;
      const categoryTitle = `${activeCategory.name} Chính Hãng Giá Tốt | Hào Ba Bánh Shop`;
      const categoryDesc = `Mua ${activeCategory.name} chính hãng giá tốt (${activeCategory.count} sản phẩm chọn lọc) tại Hào Ba Bánh Shop. Cập nhật giá bán thực tế, miễn phí vận chuyển, đổi trả 15 ngày.`;
      const categoryProducts = products.filter(
        (item) => item.categorySlug === activeCategory.slug,
      );
      const firstImage = categoryProducts.find((item) => Boolean(item.image))?.image;
      const ogImage = firstImage
        ? firstImage.startsWith('http')
          ? firstImage
          : `${origin}${firstImage}`
        : defaultOgImage;

      document.title = categoryTitle;
      upsertCanonical(categoryUrl);
      upsertHeadMeta('name', 'description', categoryDesc);
      upsertHeadMeta('property', 'og:type', 'website');
      upsertHeadMeta('property', 'og:title', categoryTitle);
      upsertHeadMeta('property', 'og:description', categoryDesc);
      upsertHeadMeta('property', 'og:url', categoryUrl);
      upsertHeadMeta('property', 'og:image', ogImage);
      upsertHeadMeta('name', 'twitter:title', categoryTitle);
      upsertHeadMeta('name', 'twitter:description', categoryDesc);
      upsertHeadMeta('name', 'twitter:image', ogImage);

      upsertJsonLd('product-jsonld', {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: activeCategory.name,
        description: categoryDesc,
        url: categoryUrl,
        inLanguage: 'vi',
        mainEntity: {
          '@type': 'ItemList',
          name: `${activeCategory.name} – Hào Ba Bánh Shop`,
          numberOfItems: categoryProducts.length,
          itemListElement: categoryProducts.slice(0, 20).map((product, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            url: `${origin}/san-pham/${product.slug}`,
            name: sanitizeMerchantTitle(product.name),
          })),
        },
      });
      upsertJsonLd('breadcrumb-jsonld', {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${origin}/` },
          {
            '@type': 'ListItem',
            position: 2,
            name: activeCategory.name,
            item: categoryUrl,
          },
        ],
      });
    } else if (activeBlogPost) {
      const postUrl = `${origin}/blog/${activeBlogPost.slug}`;
      const blogListUrl = `${origin}${BLOG_PATH}`;
      const resolvedCover = resolvePrimaryBlogCoverUrl(activeBlogPost);
      const postImage = resolvedCover.startsWith('http')
        ? resolvedCover
        : `${origin}${resolvedCover}`;

      document.title = activeBlogPost.seoTitle;
      upsertCanonical(postUrl);
      upsertHeadMeta('name', 'description', activeBlogPost.metaDescription);
      upsertHeadMeta('property', 'og:type', 'article');
      upsertHeadMeta('property', 'og:title', activeBlogPost.seoTitle);
      upsertHeadMeta('property', 'og:description', activeBlogPost.metaDescription);
      upsertHeadMeta('property', 'og:url', postUrl);
      upsertHeadMeta('property', 'og:image', postImage);
      upsertHeadMeta('name', 'twitter:title', activeBlogPost.seoTitle);
      upsertHeadMeta('name', 'twitter:description', activeBlogPost.metaDescription);
      upsertHeadMeta('name', 'twitter:image', postImage);

      upsertJsonLd('product-jsonld', {
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: activeBlogPost.title,
        description: activeBlogPost.metaDescription,
        image: [postImage],
        datePublished: activeBlogPost.publishedDate,
        dateModified: activeBlogPost.publishedDate,
        inLanguage: 'vi',
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': postUrl,
        },
        author: {
          '@type': 'Organization',
          name: activeBlogPost.author,
        },
        publisher: {
          '@type': 'Organization',
          name: 'Hào Ba Bánh Shop',
          logo: {
            '@type': 'ImageObject',
            url: defaultOgImage,
          },
        },
      });
      upsertJsonLd('breadcrumb-jsonld', {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: 'Kinh nghiệm mua hàng', item: blogListUrl },
          { '@type': 'ListItem', position: 3, name: activeBlogPost.title, item: postUrl },
        ],
      });
    } else if (cleanPathname === BLOG_PATH) {
      const blogListUrl = `${origin}${BLOG_PATH}`;
      const firstResolved = blogPosts[0] ? resolvePrimaryBlogCoverUrl(blogPosts[0]) : '';
      const firstCover = firstResolved
        ? firstResolved.startsWith('http')
          ? firstResolved
          : `${origin}${firstResolved}`
        : defaultOgImage;

      document.title = BLOG_TITLE;
      upsertCanonical(blogListUrl);
      upsertHeadMeta('name', 'description', BLOG_DESCRIPTION);
      upsertHeadMeta('property', 'og:type', 'website');
      upsertHeadMeta('property', 'og:title', BLOG_TITLE);
      upsertHeadMeta('property', 'og:description', BLOG_DESCRIPTION);
      upsertHeadMeta('property', 'og:url', blogListUrl);
      upsertHeadMeta('property', 'og:image', firstCover);
      upsertHeadMeta('name', 'twitter:title', BLOG_TITLE);
      upsertHeadMeta('name', 'twitter:description', BLOG_DESCRIPTION);
      upsertHeadMeta('name', 'twitter:image', firstCover);

      upsertJsonLd('product-jsonld', {
        '@context': 'https://schema.org',
        '@type': 'Blog',
        name: 'Kinh nghiệm mua hàng | Hào Ba Bánh Shop',
        description: BLOG_DESCRIPTION,
        url: blogListUrl,
        inLanguage: 'vi',
        blogPost: blogPosts.map((post) => {
          const resolvedPostCover = resolvePrimaryBlogCoverUrl(post);
          return {
            '@type': 'BlogPosting',
            headline: post.title,
            url: `${origin}/blog/${post.slug}`,
            datePublished: post.publishedDate,
            image: resolvedPostCover.startsWith('http')
              ? resolvedPostCover
              : `${origin}${resolvedPostCover}`,
          };
        }),
      });
      upsertJsonLd('breadcrumb-jsonld', {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: 'Kinh nghiệm mua hàng', item: blogListUrl },
        ],
      });
    } else if (cleanPathname === RETURN_POLICY_PATH) {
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
    } else if (cleanPathname === CONTACT_PATH) {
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
    } else if (cleanPathname === PRIVACY_PATH) {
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
    } else if (cleanPathname === ABOUT_PATH) {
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

      // Preserve prerendered SSR ItemList JSON-LD on homepage until products change to avoid blocking mount
      if (products.length > 0 || !document.getElementById('product-jsonld')) {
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
                      validFrom: resolveOfferValidFrom(product.priceUpdatedAt),
                      priceValidUntil,
                      availability: 'https://schema.org/InStock',
                      itemCondition: 'https://schema.org/NewCondition',
                      ...buildOfferShippingAndReturn(),
                      seller: {
                        '@type': 'Organization',
                        name: 'Hào Ba Bánh Shop',
                      },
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
      }
      upsertJsonLd('breadcrumb-jsonld', null);
    }

    // Gửi sự kiện SPA page_view sau khi document.title đã cập nhật theo đúng route
    const waitingForDynamicTitle =
      (Boolean(productMatch) && !activeProduct && (loading || refreshing)) ||
      (Boolean(categoryMatch) && !activeCategory && (loading || refreshing)) ||
      (Boolean(blogMatch) && !activeBlogPost && blogLoading);

    if (!waitingForDynamicTitle) {
      trackPageView(`${location.pathname}${location.search}`, document.title);
    }
  }, [
    activeBlogPost,
    activeCategory,
    activeProduct,
    blogLoading,
    blogMatch,
    blogPosts,
    categoryMatch,
    cleanPathname,
    loading,
    location.pathname,
    location.search,
    productMatch,
    products,
    refreshing,
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-white text-zinc-900">
      <Navbar onNavigateHome={handleNavigateHome} />
      <main className="flex-1">
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            <Route
              path="/"
              element={
                <>
                  <HeroSection products={products} loading={loading} />
                  <Suspense fallback={<CatalogFallbackSkeleton />}>
                    <CatalogSection
                      products={products}
                      categories={categories}
                      selectedCategory="all"
                      selectedBadge={selectedBadge}
                      hideBuyButton
                      loading={loading}
                      refreshing={refreshing}
                      error={error}
                      isLiveExternalSheet={isLiveExternalSheet}
                      isFallback={isFallback}
                      onSelectCategory={handleSelectCategory}
                      onSelectBadge={setSelectedBadge}
                      onRefresh={refresh}
                    />
                    <WhyShopSection />
                  </Suspense>
                </>
              }
            />
            <Route
              path="/danh-muc/:slug"
              element={
                <CategoryRouteView
                  products={products}
                  categories={categories}
                  selectedBadge={selectedBadge}
                  loading={loading}
                  refreshing={refreshing}
                  error={error}
                  isLiveExternalSheet={isLiveExternalSheet}
                  isFallback={isFallback}
                  onSelectCategory={handleSelectCategory}
                  onSelectBadge={setSelectedBadge}
                  onRefresh={refresh}
                />
              }
            />
            <Route
              path="/san-pham/:slug"
              element={
                <ProductRouteView
                  products={products}
                  loading={loading}
                  refreshing={refreshing}
                  error={error}
                  onRefresh={refresh}
                />
              }
            />
            <Route
              path={BLOG_PATH}
              element={
                <BlogListPage
                  posts={blogPosts}
                  categories={categories}
                  loading={blogLoading}
                />
              }
            />
            <Route
              path="/blog/:slug"
              element={
                <BlogDetailRouteView
                  posts={blogPosts}
                  blogLoading={blogLoading}
                  products={products}
                  loading={loading}
                />
              }
            />
            <Route
              path={RETURN_POLICY_PATH}
              element={<ReturnPolicyPage onNavigateHome={handleNavigateHome} />}
            />
            <Route
              path={CONTACT_PATH}
              element={
                <ContactPage
                  onNavigateHome={handleNavigateHome}
                  onOpenReturnPolicy={handleOpenReturnPolicy}
                />
              }
            />
            <Route
              path={PRIVACY_PATH}
              element={
                <PrivacyPolicyPage
                  onNavigateHome={handleNavigateHome}
                  onOpenContact={handleOpenContact}
                  onOpenReturnPolicy={handleOpenReturnPolicy}
                />
              }
            />
            <Route
              path={ABOUT_PATH}
              element={
                <AboutPage
                  onNavigateHome={handleNavigateHome}
                  onOpenContact={handleOpenContact}
                  onOpenReturnPolicy={handleOpenReturnPolicy}
                  onOpenPrivacyPolicy={handleOpenPrivacyPolicy}
                />
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>
      <Suspense fallback={<div className="min-h-[260px] bg-white border-t border-zinc-200/80" aria-hidden="true" />}>
        <Footer categories={categories} onNavigateHome={handleNavigateHome} />
      </Suspense>
    </div>
  );
}

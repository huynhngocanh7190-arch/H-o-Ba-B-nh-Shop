import { useEffect, useMemo } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { CategorySummary, ProductItem } from '../data/affiliateCatalog';
import {
  findBlogPostBySlug,
  getTodayInVietnam,
  isBlogPostPublished,
  resolvePrimaryBlogCoverUrl,
} from '../data/blogPosts';
import { useBlogPosts } from '../hooks/useBlogPosts';
import { trackPageView } from '../utils/tracking';
import { BlogListPage } from './BlogListPage';
import { BlogDetailPage } from './BlogDetailPage';

const BLOG_PATH = '/blog';
const BLOG_TITLE = 'Kinh nghiệm mua hàng & Đánh giá thực tế | Hào Ba Bánh Shop';
const BLOG_DESCRIPTION =
  'Chuyên mục kinh nghiệm chọn mua xe điện, thiết bị công nghệ, gia dụng thông minh và nội thất góc làm việc chính hãng tại Hào Ba Bánh Shop.';

interface BlogRouteContainerProps {
  mode: 'list' | 'detail';
  categories: CategorySummary[];
  products: ProductItem[];
  productsLoading: boolean;
  defaultOgImagePath: string;
  upsertHeadMeta: (attr: 'name' | 'property', key: string, content: string) => void;
  upsertCanonical: (href: string) => void;
  upsertJsonLd: (id: string, payload: unknown | null) => void;
}

export function BlogRouteContainer({
  mode,
  categories,
  products,
  productsLoading,
  defaultOgImagePath,
  upsertHeadMeta,
  upsertCanonical,
  upsertJsonLd,
}: BlogRouteContainerProps) {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  const { posts: blogPosts, allPosts, loading: blogLoading } = useBlogPosts(true);

  const isPreview = useMemo(() => {
    try {
      return new URLSearchParams(location.search).get('preview') === '1';
    } catch {
      return false;
    }
  }, [location.search]);

  const todayVn = getTodayInVietnam();

  const matchedRawPost = useMemo(
    () => (mode === 'detail' ? findBlogPostBySlug(slug, allPosts) : null),
    [allPosts, mode, slug],
  );

  const isScheduledFuture = useMemo(
    () => Boolean(matchedRawPost && !isBlogPostPublished(matchedRawPost, todayVn)),
    [matchedRawPost, todayVn],
  );

  const activeBlogPost =
    matchedRawPost && (!isScheduledFuture || isPreview) ? matchedRawPost : null;

  const isScheduledPreview = Boolean(activeBlogPost && isScheduledFuture && isPreview);

  useEffect(() => {
    const origin = window.location.origin;
    const defaultOgImage = `${origin}${defaultOgImagePath}`;
    const blogListUrl = `${origin}${BLOG_PATH}`;

    if (mode === 'detail' && activeBlogPost) {
      const postUrl = `${origin}/blog/${activeBlogPost.slug}`;
      const resolvedCover = resolvePrimaryBlogCoverUrl(activeBlogPost);
      const postImage = resolvedCover.startsWith('http')
        ? resolvedCover
        : `${origin}${resolvedCover}`;

      document.title = activeBlogPost.seoTitle;
      upsertHeadMeta('name', 'robots', isScheduledPreview ? 'noindex, nofollow' : 'index, follow');
      if (!isScheduledPreview) {
        upsertCanonical(postUrl);
      } else {
        document.head.querySelectorAll('link[rel="canonical"]').forEach((el) => el.remove());
      }
      upsertHeadMeta('name', 'description', activeBlogPost.metaDescription);
      upsertHeadMeta('property', 'og:type', 'article');
      upsertHeadMeta('property', 'og:title', activeBlogPost.seoTitle);
      upsertHeadMeta('property', 'og:description', activeBlogPost.metaDescription);
      upsertHeadMeta('property', 'og:url', postUrl);
      upsertHeadMeta('property', 'og:image', postImage);
      upsertHeadMeta('name', 'twitter:title', activeBlogPost.seoTitle);
      upsertHeadMeta('name', 'twitter:description', activeBlogPost.metaDescription);
      upsertHeadMeta('name', 'twitter:image', postImage);

      if (isScheduledPreview) {
        upsertJsonLd('product-jsonld', null);
        upsertJsonLd('breadcrumb-jsonld', null);
      } else {
        upsertJsonLd('product-jsonld', {
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: activeBlogPost.title,
          description: activeBlogPost.metaDescription,
          image: [postImage],
          ...(activeBlogPost.publishedDate
            ? {
                datePublished: activeBlogPost.publishedDate,
                dateModified: activeBlogPost.publishedDate,
              }
            : {}),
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
        trackPageView(`${location.pathname}${location.search}`, document.title);
      }
      return;
    }

    if (mode === 'list') {
      const firstResolved = blogPosts[0] ? resolvePrimaryBlogCoverUrl(blogPosts[0]) : '';
      const firstCover = firstResolved
        ? firstResolved.startsWith('http')
          ? firstResolved
          : `${origin}${firstResolved}`
        : defaultOgImage;

      document.title = BLOG_TITLE;
      upsertHeadMeta('name', 'robots', 'index, follow');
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
            ...(post.publishedDate ? { datePublished: post.publishedDate } : {}),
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
      trackPageView(`${location.pathname}${location.search}`, document.title);
      return;
    }

    if (!blogLoading) {
      document.title = 'Bài viết không tồn tại hoặc chưa đến lịch xuất bản | Hào Ba Bánh Shop';
      upsertHeadMeta('name', 'robots', 'noindex, nofollow');
      document.head.querySelectorAll('link[rel="canonical"]').forEach((el) => el.remove());
      upsertJsonLd('product-jsonld', null);
      upsertJsonLd('breadcrumb-jsonld', null);
      trackPageView(`${location.pathname}${location.search}`, document.title);
    }
  }, [
    activeBlogPost,
    blogLoading,
    blogPosts,
    defaultOgImagePath,
    isScheduledPreview,
    location.pathname,
    location.search,
    mode,
    upsertCanonical,
    upsertHeadMeta,
    upsertJsonLd,
  ]);

  if (mode === 'list') {
    return <BlogListPage posts={blogPosts} categories={categories} loading={blogLoading} />;
  }

  if (!activeBlogPost && blogLoading) {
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

  if (!activeBlogPost) {
    return (
      <section className="py-16 px-4 text-center max-w-lg mx-auto">
        <h1 className="font-display text-2xl font-bold text-zinc-900">
          Bài viết không tồn tại hoặc chưa đến lịch xuất bản
        </h1>
        <p className="mt-2 text-sm text-zinc-600">
          Bài viết có thể đã được di chuyển, đổi đường dẫn hoặc chưa đến ngày đăng theo lịch. Bạn
          hãy xem danh sách bài viết kinh nghiệm mua hàng mới nhất nhé.
        </p>
        <Link
          to="/blog"
          className="mt-6 inline-flex items-center justify-center px-6 py-3 bg-[#C93818] hover:bg-[#A82D12] text-white text-sm font-semibold rounded-xl transition-colors"
        >
          Quay lại Kinh nghiệm mua hàng
        </Link>
      </section>
    );
  }

  return (
    <BlogDetailPage
      key={activeBlogPost.slug}
      post={activeBlogPost}
      allPosts={blogPosts}
      allProducts={products}
      loadingProducts={productsLoading}
      previewDateLabel={
        isScheduledPreview
          ? activeBlogPost.publishedDateLabel || activeBlogPost.publishedDate
          : undefined
      }
    />
  );
}

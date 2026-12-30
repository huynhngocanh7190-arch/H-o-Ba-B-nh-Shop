import { Fragment, ReactNode, Suspense, lazy, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Clock,
  ExternalLink,
  ShoppingBag,
} from 'lucide-react';
import {
  BlogPost,
  filterPublishedBlogPosts,
  resolveBlogCoverCandidates,
} from '../data/blogPosts';
import {
  ProductItem,
  findProductBySlug,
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

interface BlogDetailPageProps {
  post: BlogPost;
  allPosts?: BlogPost[];
  allProducts: ProductItem[];
  loadingProducts: boolean;
  previewDateLabel?: string;
}

/**
 * Render an toàn các đoạn **in đậm** và ngắt dòng \n thành JSX thuần (không dùng dangerouslySetInnerHTML).
 */
function renderInlineMarkdown(text: string): ReactNode {
  if (!text) return null;
  const lines = text.split('\n');

  return lines.map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <Fragment key={lineIdx}>
        {lineIdx > 0 && <br />}
        {parts.map((part, partIdx) => {
          if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
            return (
              <strong key={partIdx} className="font-semibold text-zinc-900">
                {part.slice(2, -2)}
              </strong>
            );
          }
          return <Fragment key={partIdx}>{part}</Fragment>;
        })}
      </Fragment>
    );
  });
}

function resolveEmbeddedProduct(
  products: ProductItem[],
  sku: string,
  fallbackSlug: string,
): ProductItem | null {
  const normalizedSku = sku.trim().toLowerCase();
  if (normalizedSku) {
    const bySku = products.find((item) => item.sku.toLowerCase() === normalizedSku);
    if (bySku) return bySku;
    const bySlugFromSku = findProductBySlug(products, normalizedSku);
    if (bySlugFromSku) return bySlugFromSku;
  }
  return findProductBySlug(products, fallbackSlug);
}

export function BlogDetailPage({
  post,
  allPosts = [],
  allProducts,
  loadingProducts,
  previewDateLabel,
}: BlogDetailPageProps) {
  const [failedCoverUrls, setFailedCoverUrls] = useState<Record<string, boolean>>({});
  const [failedRelatedUrls, setFailedRelatedUrls] = useState<Record<string, boolean>>({});
  const [embeddedImgStages, setEmbeddedImgStages] = useState<
    Record<string, 'thumb' | 'orig' | 'failed'>
  >({});

  const coverCandidates = useMemo(() => resolveBlogCoverCandidates(post), [post]);

  const activeCover =
    coverCandidates.find((candidate) => !failedCoverUrls[candidate.src]) || null;

  const handleCoverError = (src: string) => {
    setFailedCoverUrls((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  };

  const headings = useMemo(
    () =>
      post.blocks.filter(
        (block): block is Extract<BlogPost['blocks'][number], { type: 'heading' }> =>
          block.type === 'heading',
      ),
    [post.blocks],
  );

  const relatedProducts = useMemo(() => {
    const picked: ProductItem[] = [];
    const seenIds = new Set<string>();

    for (const ref of post.relatedProductSkus) {
      const found =
        allProducts.find((item) => item.sku.toLowerCase() === ref.toLowerCase()) ||
        findProductBySlug(allProducts, ref);
      if (found && !seenIds.has(found.id)) {
        seenIds.add(found.id);
        picked.push(found);
      }
    }

    if (picked.length < 3) {
      const fromCategory = allProducts
        .filter(
          (item) => item.categorySlug === post.relatedCategorySlug && !seenIds.has(item.id),
        )
        .sort((a, b) => b.soldCountNumber - a.soldCountNumber);

      for (const item of fromCategory) {
        if (picked.length >= 3) break;
        seenIds.add(item.id);
        picked.push(item);
      }
    }

    return picked;
  }, [allProducts, post.relatedCategorySlug, post.relatedProductSkus]);

  // Silo SEO chặt chẽ: CHỈ hiển thị tối đa 4 bài viết đã xuất bản cùng ChuyenMuc, mới nhất lên đầu
  const relatedPosts = useMemo(() => {
    const currentTopic = (post.category || '').trim().toLowerCase();
    if (!currentTopic || allPosts.length === 0) return [];
    return filterPublishedBlogPosts(allPosts)
      .filter(
        (candidate) =>
          candidate.slug !== post.slug &&
          (candidate.category || '').trim().toLowerCase() === currentTopic,
      )
      .slice(0, 4);
  }, [allPosts, post.category, post.slug]);

  const scrollToHeading = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="bg-[#F8F8FA] min-h-[70vh] pb-16">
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
          <Link
            to="/blog"
            className="hover:text-[#C63012] transition-colors whitespace-nowrap shrink-0"
          >
            Kinh nghiệm mua hàng
          </Link>
          <ChevronRight className="w-3.5 h-3.5 shrink-0 text-zinc-600" aria-hidden="true" />
          <span className="text-zinc-900 font-medium truncate">{post.title}</span>
        </div>
      </div>

      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
        <Link
          to="/blog"
          className="mb-5 inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-zinc-600 hover:text-[#C63012] transition-colors whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Quay lại Kinh nghiệm mua hàng</span>
        </Link>

        {previewDateLabel && (
          <div
            role="status"
            className="mb-5 flex items-center gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-950"
          >
            <Clock className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
            <span>
              Chế độ xem trước — Dự kiến đăng ngày{' '}
              <strong className="font-semibold tabular-nums">{previewDateLabel}</strong>
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Main Editorial Article */}
          <article className="lg:col-span-8 bg-white rounded-2xl border border-zinc-200/85 overflow-hidden">
            <div className="p-6 sm:p-8 lg:p-10">
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-zinc-600">
                <span className="font-semibold text-[#C63012]">{post.category}</span>
                {post.publishedDateLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <time dateTime={post.publishedDate || undefined} className="tabular-nums">
                      {post.publishedDateLabel}
                    </time>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>{post.readTimeLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{post.author}</span>
              </div>

              <h1 className="mt-3 font-display text-2xl sm:text-3xl font-bold text-zinc-900 leading-tight tracking-tight [text-wrap:balance]">
                {post.title}
              </h1>

              <p className="mt-4 text-base text-zinc-600 leading-relaxed">{post.excerpt}</p>

              {/* Cover Image */}
              <figure
                className={`mt-6 rounded-xl overflow-hidden border border-zinc-200/80 aspect-[16/9] ${
                  activeCover?.fit === 'contain' ? 'bg-white' : 'bg-zinc-100'
                }`}
              >
                {!activeCover ? (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-zinc-600">
                    <BookOpen className="w-10 h-10" aria-hidden="true" />
                    <span className="text-xs font-medium text-zinc-600">{post.category}</span>
                  </div>
                ) : (
                  <img
                    key={activeCover.src}
                    src={activeCover.src}
                    alt={post.coverAlt}
                    width={960}
                    height={540}
                    loading="eager"
                    decoding="async"
                    fetchPriority="high"
                    referrerPolicy="no-referrer"
                    onError={() => handleCoverError(activeCover.src)}
                    className={
                      activeCover.fit === 'contain'
                        ? 'w-full h-full object-contain p-4'
                        : 'w-full h-full object-cover'
                    }
                  />
                )}
              </figure>

              {/* Mobile / Tablet Table of Contents */}
              {headings.length > 0 && (
                <nav
                  aria-label="Mục lục bài viết"
                  className="lg:hidden mt-6 p-4 rounded-xl bg-[#F8F8FA] border border-zinc-200/75"
                >
                  <p className="text-xs font-semibold uppercase tracking-wider text-zinc-600 mb-2.5">
                    Nội dung chính
                  </p>
                  <ol className="space-y-1.5 text-sm">
                    {headings.map((h) => (
                      <li key={h.id}>
                        <button
                          type="button"
                          onClick={() => scrollToHeading(h.id)}
                          className="text-left text-zinc-700 hover:text-[#C63012] transition-colors font-medium"
                        >
                          {h.text}
                        </button>
                      </li>
                    ))}
                  </ol>
                </nav>
              )}

              {/* Article Body: Full Markdown + sanitized HTML for sheet posts, or structured blocks for built-in posts */}
              <div className="mt-7 space-y-5 text-zinc-700 leading-relaxed">
                {post.rawMarkdown ? (
                  <>
                    <Suspense
                      fallback={
                        <div className="space-y-3 animate-pulse" aria-busy="true">
                          <div className="h-4 w-full bg-zinc-200 rounded" />
                          <div className="h-4 w-11/12 bg-zinc-200 rounded" />
                          <div className="h-4 w-4/5 bg-zinc-200 rounded" />
                        </div>
                      }
                    >
                      <BlogMarkdownContent
                        markdown={post.rawMarkdown}
                        headings={headings}
                        postSlug={post.slug}
                        postCategory={post.category}
                      />
                    </Suspense>
                    {post.blocks
                      .filter(
                        (
                          block,
                        ): block is Extract<
                          BlogPost['blocks'][number],
                          { type: 'product-embed' }
                        > => block.type === 'product-embed',
                      )
                      .map((block, index) => {
                        const embedded = resolveEmbeddedProduct(
                          allProducts,
                          block.sku,
                          block.fallbackSlug,
                        );

                        if (!embedded && loadingProducts) {
                          return (
                            <div
                              key={`embed-skeleton-${index}`}
                              className="my-4 rounded-2xl border border-zinc-200/85 bg-[#F8F8FA] p-4 animate-pulse flex gap-4"
                            >
                              <div className="w-24 h-24 rounded-xl bg-zinc-200 shrink-0" />
                              <div className="flex-1 space-y-2 py-1">
                                <div className="h-4 w-3/4 bg-zinc-200 rounded" />
                                <div className="h-4 w-1/3 bg-zinc-200 rounded" />
                                <div className="h-9 w-40 bg-zinc-200 rounded-lg" />
                              </div>
                            </div>
                          );
                        }

                        if (!embedded) return null;

                        const imgStage = embeddedImgStages[embedded.id] ?? 'thumb';
                        const thumbUrl = embedded.image ? getShopeeThumbnailUrl(embedded.image, 160) : '';
                        const activeSrc =
                          imgStage === 'thumb' && thumbUrl ? thumbUrl : embedded.image;
                        const imgFailed = imgStage === 'failed' || !embedded.image;

                        return (
                          <div
                            key={`embed-${embedded.id}-${index}`}
                            className="my-5 rounded-2xl border border-zinc-200/90 bg-[#F8F8FA]/80 p-4 sm:p-5"
                          >
                            <div className="flex flex-col sm:flex-row gap-4 items-start">
                              <Link
                                to={`/san-pham/${getProductSlug(embedded)}`}
                                state={{ product: embedded }}
                                className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl bg-white border border-zinc-200/80 overflow-hidden shrink-0 flex items-center justify-center"
                              >
                                {imgFailed ? (
                                  <ShoppingBag className="w-7 h-7 text-zinc-600" aria-hidden="true" />
                                ) : (
                                  <img
                                    src={activeSrc}
                                    alt={embedded.name}
                                    width={112}
                                    height={112}
                                    loading="lazy"
                                    decoding="async"
                                    referrerPolicy="no-referrer"
                                    onError={() =>
                                      setEmbeddedImgStages((prev) => {
                                        const current = prev[embedded.id] ?? 'thumb';
                                        if (
                                          current === 'thumb' &&
                                          thumbUrl &&
                                          thumbUrl !== embedded.image
                                        ) {
                                          return { ...prev, [embedded.id]: 'orig' };
                                        }
                                        return { ...prev, [embedded.id]: 'failed' };
                                      })
                                    }
                                    className="w-full h-full object-contain p-1.5"
                                  />
                                )}
                              </Link>

                              <div className="flex-1 min-w-0">
                                {block.label && (
                                  <p className="text-xs font-semibold text-[#C63012]">
                                    {block.label}
                                  </p>
                                )}
                                <h3 className="mt-0.5 font-display text-sm sm:text-base font-bold text-zinc-900 leading-snug line-clamp-2">
                                  <Link
                                    to={`/san-pham/${getProductSlug(embedded)}`}
                                    state={{ product: embedded }}
                                    className="hover:text-[#C63012] transition-colors"
                                  >
                                    {sanitizeProductText(embedded.name, { field: 'title' }) ||
                                      embedded.name}
                                  </Link>
                                </h3>
                                <p className="mt-1.5 text-xs sm:text-sm text-zinc-600 leading-relaxed">
                                  {block.reason}
                                </p>

                                <div className="mt-3 flex flex-wrap items-baseline gap-2.5 tabular-nums">
                                  <span className="text-lg font-bold text-[#C63012] leading-tight">
                                    {embedded.priceText}
                                  </span>
                                  {embedded.originalPrice && (
                                    <span className="text-xs text-zinc-600 line-through">
                                      {formatVnd(embedded.originalPrice)}
                                    </span>
                                  )}
                                  <span className="text-xs text-zinc-600">
                                    · {embedded.soldCountLabel}
                                  </span>
                                </div>
                                {formatPriceReferenceNote(embedded.priceUpdatedAt) && (
                                  <p className="mt-1 text-[11px] text-zinc-600 leading-snug">
                                    {formatPriceReferenceNote(embedded.priceUpdatedAt)}
                                  </p>
                                )}

                                <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
                                  <Link
                                    to={`/san-pham/${getProductSlug(embedded)}`}
                                    state={{ product: embedded }}
                                    className="px-4 py-2 rounded-lg bg-white hover:bg-zinc-100 border border-zinc-300 text-xs sm:text-sm font-semibold text-zinc-800 transition-colors whitespace-nowrap"
                                  >
                                    Xem chi tiết &amp; thông số
                                  </Link>
                                  {(() => {
                                    const embeddedSlug = getProductSlug(embedded);
                                    const embeddedName =
                                      sanitizeProductText(embedded.name, { field: 'title' }) ||
                                      embedded.name;
                                    const buyMeta = {
                                      productId: embedded.sku || embeddedSlug,
                                      productName: embeddedName,
                                      category: embedded.categoryName,
                                      price: embedded.salePrice > 0 ? embedded.salePrice : undefined,
                                      clickLocation: 'blog_cta' as const,
                                    };
                                    const { finalUrl, subId } = getBuyLink(
                                      embedded.affiliateUrl,
                                      buyMeta,
                                    );
                                    return (
                                      <a
                                        href={finalUrl}
                                        data-affiliate="true"
                                        data-product-id={embeddedSlug}
                                        data-product-name={embeddedName}
                                        data-category={embedded.categoryName}
                                        data-price={
                                          embedded.salePrice > 0
                                            ? String(embedded.salePrice)
                                            : undefined
                                        }
                                        data-sku={embedded.sku}
                                        data-click-location="blog_cta"
                                        data-sub-id={subId}
                                        target="_blank"
                                        rel="nofollow sponsored noopener noreferrer"
                                        onClick={(e) =>
                                          handleBuyLinkClick(e, embedded.affiliateUrl, buyMeta)
                                        }
                                        className="affiliate-cta px-4 py-2 rounded-lg bg-[#C93818] hover:bg-[#A82D12] text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                                      >
                                        <span>Mua trên Shopee</span>
                                        <ExternalLink
                                          className="w-3.5 h-3.5 shrink-0"
                                          aria-hidden="true"
                                        />
                                      </a>
                                    );
                                  })()}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                  </>
                ) : (
                  post.blocks.map((block, index) => {
                  if (block.type === 'heading') {
                    return (
                      <h2
                        key={block.id}
                        id={block.id}
                        className="scroll-mt-20 pt-3 font-display text-lg sm:text-xl font-bold text-zinc-900 leading-snug"
                      >
                        {renderInlineMarkdown(block.text)}
                      </h2>
                    );
                  }

                  if (block.type === 'subheading') {
                    return (
                      <h3
                        key={index}
                        className="pt-1 font-display text-base sm:text-lg font-bold text-zinc-900 leading-snug"
                      >
                        {renderInlineMarkdown(block.text)}
                      </h3>
                    );
                  }

                  if (block.type === 'divider') {
                    return <hr key={index} className="my-5 border-zinc-200/80" />;
                  }

                  if (block.type === 'paragraph') {
                    return (
                      <p key={index} className="text-sm sm:text-base leading-relaxed">
                        {renderInlineMarkdown(block.text)}
                      </p>
                    );
                  }

                  if (block.type === 'bullets') {
                    return (
                      <ul key={index} className="space-y-2.5 text-sm sm:text-base">
                        {block.items.map((item, itemIdx) => (
                          <li key={itemIdx} className="flex items-start gap-2.5">
                            <CheckCircle2
                              className="w-4 h-4 text-[#C63012] shrink-0 mt-1"
                              aria-hidden="true"
                            />
                            <span>{renderInlineMarkdown(item)}</span>
                          </li>
                        ))}
                      </ul>
                    );
                  }

                  if (block.type === 'nested-bullets') {
                    return (
                      <ul key={index} className="space-y-3 text-sm sm:text-base">
                        {block.items.map((item, itemIdx) => (
                          <li key={itemIdx} className="space-y-1.5">
                            <div className="flex items-start gap-2.5">
                              <CheckCircle2
                                className="w-4 h-4 text-[#C63012] shrink-0 mt-1"
                                aria-hidden="true"
                              />
                              <span>{renderInlineMarkdown(item.text)}</span>
                            </div>
                            {item.subitems && item.subitems.length > 0 && (
                              <ul className="pl-7 space-y-1.5 text-sm text-zinc-600">
                                {item.subitems.map((sub, subIdx) => (
                                  <li key={subIdx} className="flex items-start gap-2">
                                    <span
                                      className="mt-2 h-1.5 w-1.5 rounded-full bg-zinc-400 shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span>{renderInlineMarkdown(sub)}</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </li>
                        ))}
                      </ul>
                    );
                  }

                  if (block.type === 'callout') {
                    return (
                      <aside
                        key={index}
                        className="my-2 rounded-xl bg-[#F8F8FA] border border-zinc-200/85 border-l-4 border-l-[#EE4D2D] p-4 sm:p-5"
                      >
                        <p className="font-display text-sm sm:text-base font-bold text-zinc-900">
                          {renderInlineMarkdown(block.title)}
                        </p>
                        {block.text && (
                          <p className="mt-1.5 text-sm text-zinc-600 leading-relaxed">
                            {renderInlineMarkdown(block.text)}
                          </p>
                        )}
                        {block.items && block.items.length > 0 && (
                          <ul className="mt-2.5 space-y-2 text-sm text-zinc-700">
                            {block.items.map((item, itemIdx) => (
                              <li key={itemIdx} className="flex items-start gap-2">
                                <CheckCircle2
                                  className="w-4 h-4 text-[#C63012] shrink-0 mt-0.5"
                                  aria-hidden="true"
                                />
                                <span>{renderInlineMarkdown(item)}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </aside>
                    );
                  }

                  if (block.type === 'table') {
                    return (
                      <div
                        key={index}
                        className="my-3 overflow-x-auto rounded-xl border border-zinc-200/85 bg-white"
                      >
                        <table className="w-full min-w-[540px] border-collapse text-left text-xs sm:text-sm">
                          <thead>
                            <tr className="bg-[#F8F8FA] border-b border-zinc-200/85">
                              {block.headers.map((header, hIdx) => (
                                <th
                                  key={hIdx}
                                  scope="col"
                                  className="px-3.5 py-3 font-display font-bold text-zinc-900"
                                >
                                  {renderInlineMarkdown(header)}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-200/70">
                            {block.rows.map((row, rIdx) => (
                              <tr key={rIdx} className={rIdx % 2 === 1 ? 'bg-zinc-50/50' : ''}>
                                {row.map((cell, cIdx) => (
                                  <td
                                    key={cIdx}
                                    className="px-3.5 py-2.5 align-top text-zinc-700 leading-relaxed"
                                  >
                                    {renderInlineMarkdown(cell)}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  }

                  if (block.type === 'product-embed') {
                    const embedded = resolveEmbeddedProduct(
                      allProducts,
                      block.sku,
                      block.fallbackSlug,
                    );

                    if (!embedded && loadingProducts) {
                      return (
                        <div
                          key={`embed-skeleton-${index}`}
                          className="my-4 rounded-2xl border border-zinc-200/85 bg-[#F8F8FA] p-4 animate-pulse flex gap-4"
                        >
                          <div className="w-24 h-24 rounded-xl bg-zinc-200 shrink-0" />
                          <div className="flex-1 space-y-2 py-1">
                            <div className="h-4 w-3/4 bg-zinc-200 rounded" />
                            <div className="h-4 w-1/3 bg-zinc-200 rounded" />
                            <div className="h-9 w-40 bg-zinc-200 rounded-lg" />
                          </div>
                        </div>
                      );
                    }

                    if (!embedded) return null;

                    const imgStage = embeddedImgStages[embedded.id] ?? 'thumb';
                    const thumbUrl = embedded.image ? getShopeeThumbnailUrl(embedded.image, 160) : '';
                    const activeSrc =
                      imgStage === 'thumb' && thumbUrl ? thumbUrl : embedded.image;
                    const imgFailed = imgStage === 'failed' || !embedded.image;

                    return (
                      <div
                        key={`embed-${embedded.id}-${index}`}
                        className="my-5 rounded-2xl border border-zinc-200/90 bg-[#F8F8FA]/80 p-4 sm:p-5"
                      >
                        <div className="flex flex-col sm:flex-row gap-4 items-start">
                          <Link
                            to={`/san-pham/${getProductSlug(embedded)}`}
                            state={{ product: embedded }}
                            className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl bg-white border border-zinc-200/80 overflow-hidden shrink-0 flex items-center justify-center"
                          >
                            {imgFailed ? (
                              <ShoppingBag className="w-7 h-7 text-zinc-600" aria-hidden="true" />
                            ) : (
                              <img
                                src={activeSrc}
                                alt={embedded.name}
                                width={112}
                                height={112}
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setEmbeddedImgStages((prev) => {
                                    const current = prev[embedded.id] ?? 'thumb';
                                    if (
                                      current === 'thumb' &&
                                      thumbUrl &&
                                      thumbUrl !== embedded.image
                                    ) {
                                      return { ...prev, [embedded.id]: 'orig' };
                                    }
                                    return { ...prev, [embedded.id]: 'failed' };
                                  })
                                }
                                className="w-full h-full object-contain p-1.5"
                              />
                            )}
                          </Link>

                          <div className="flex-1 min-w-0">
                            {block.label && (
                              <p className="text-xs font-semibold text-[#C63012]">{block.label}</p>
                            )}
                            <h3 className="mt-0.5 font-display text-sm sm:text-base font-bold text-zinc-900 leading-snug line-clamp-2">
                              <Link
                                to={`/san-pham/${getProductSlug(embedded)}`}
                                state={{ product: embedded }}
                                className="hover:text-[#C63012] transition-colors"
                              >
                                {sanitizeProductText(embedded.name, { field: 'title' }) ||
                                  embedded.name}
                              </Link>
                            </h3>
                            <p className="mt-1.5 text-xs sm:text-sm text-zinc-600 leading-relaxed">
                              {block.reason}
                            </p>

                            <div className="mt-3 flex flex-wrap items-baseline gap-2.5 tabular-nums">
                              <span className="text-lg font-bold text-[#C63012] leading-tight">
                                {embedded.priceText}
                              </span>
                              {embedded.originalPrice && (
                                <span className="text-xs text-zinc-600 line-through">
                                  {formatVnd(embedded.originalPrice)}
                                </span>
                              )}
                              <span className="text-xs text-zinc-600">
                                · {embedded.soldCountLabel}
                              </span>
                            </div>
                            {formatPriceReferenceNote(embedded.priceUpdatedAt) && (
                              <p className="mt-1 text-[11px] text-zinc-600 leading-snug">
                                {formatPriceReferenceNote(embedded.priceUpdatedAt)}
                              </p>
                            )}

                            <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
                              <Link
                                to={`/san-pham/${getProductSlug(embedded)}`}
                                state={{ product: embedded }}
                                className="px-4 py-2 rounded-lg bg-white hover:bg-zinc-100 border border-zinc-300 text-xs sm:text-sm font-semibold text-zinc-800 transition-colors whitespace-nowrap"
                              >
                                Xem chi tiết &amp; thông số
                              </Link>
                              {(() => {
                                const embeddedSlug = getProductSlug(embedded);
                                const embeddedName =
                                  sanitizeProductText(embedded.name, { field: 'title' }) ||
                                  embedded.name;
                                const buyMeta = {
                                  productId: embedded.sku || embeddedSlug,
                                  productName: embeddedName,
                                  category: embedded.categoryName,
                                  price: embedded.salePrice > 0 ? embedded.salePrice : undefined,
                                  clickLocation: 'blog_cta' as const,
                                };
                                const { finalUrl, subId } = getBuyLink(
                                  embedded.affiliateUrl,
                                  buyMeta,
                                );
                                return (
                                  <a
                                    href={finalUrl}
                                    data-affiliate="true"
                                    data-product-id={embeddedSlug}
                                    data-product-name={embeddedName}
                                    data-category={embedded.categoryName}
                                    data-price={
                                      embedded.salePrice > 0
                                        ? String(embedded.salePrice)
                                        : undefined
                                    }
                                    data-sku={embedded.sku}
                                    data-click-location="blog_cta"
                                    data-sub-id={subId}
                                    target="_blank"
                                    rel="nofollow sponsored noopener noreferrer"
                                    onClick={(e) =>
                                      handleBuyLinkClick(e, embedded.affiliateUrl, buyMeta)
                                    }
                                    className="affiliate-cta px-4 py-2 rounded-lg bg-[#C93818] hover:bg-[#A82D12] text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                                  >
                                    <span>Mua trên Shopee</span>
                                    <ExternalLink
                                      className="w-3.5 h-3.5 shrink-0"
                                      aria-hidden="true"
                                    />
                                  </a>
                                );
                              })()}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  return null;
                })
                )}
              </div>
            </div>
          </article>

          {/* Desktop Sticky Sidebar: Table of Contents & Category CTA */}
          <aside className="lg:col-span-4 lg:sticky lg:top-20 space-y-5">
            {headings.length > 0 && (
              <nav
                aria-label="Mục lục bài viết"
                className="hidden lg:block bg-white rounded-2xl border border-zinc-200/85 p-5"
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-600">
                  Mục lục bài viết
                </p>
                <ol className="mt-3 space-y-2.5 text-sm">
                  {headings.map((h) => (
                    <li key={h.id}>
                      <button
                        type="button"
                        onClick={() => scrollToHeading(h.id)}
                        className="text-left text-zinc-700 hover:text-[#C63012] transition-colors font-medium leading-snug"
                      >
                        {h.text}
                      </button>
                    </li>
                  ))}
                </ol>
              </nav>
            )}

            <div className="bg-white rounded-2xl border border-zinc-200/85 p-5 sm:p-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#C63012]">
                Danh mục liên quan
              </p>
              <h2 className="mt-1.5 font-display text-base font-bold text-zinc-900 leading-snug">
                {relatedProducts[0]?.categoryName || post.relatedCategoryName}
              </h2>
              <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
                Xem đầy đủ sản phẩm chính hãng đang có ưu đãi, giá cập nhật thực tế mỗi ngày và
                chính sách đổi trả 15 ngày minh bạch.
              </p>
              <Link
                to={`/danh-muc/${relatedProducts[0]?.categorySlug || post.relatedCategorySlug}`}
                className="mt-4 w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#C93818] hover:bg-[#A82D12] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <span>Xem toàn bộ danh mục</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </Link>
              <Link
                to="/lien-he"
                className="mt-2.5 w-full min-h-[42px] px-4 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200/80 text-zinc-800 text-sm font-semibold inline-flex items-center justify-center transition-colors"
              >
                Nhờ tư vấn qua Zalo / SĐT
              </Link>
            </div>
          </aside>
        </div>

        {/* Bottom Related Products Grid */}
        {relatedProducts.length > 0 && (
          <section className="mt-12">
            <div className="flex items-center justify-between gap-4 mb-5">
              <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900">
                Sản phẩm được nhắc đến trong bài viết
              </h2>
              <Link
                to={`/danh-muc/${post.relatedCategorySlug}`}
                className="text-xs sm:text-sm font-semibold text-[#C63012] hover:underline whitespace-nowrap"
              >
                Xem tất cả
              </Link>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5 sm:gap-5">
              {relatedProducts.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </section>
        )}

        {/* Strict Silo Related Articles (same ChuyenMuc only, max 4) */}
        {relatedPosts.length > 0 && (
          <section className="mt-12" aria-labelledby="related-posts-heading">
            <div className="flex items-center justify-between gap-4 mb-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#C63012]">
                  Cùng chuyên mục · {post.category}
                </p>
                <h2
                  id="related-posts-heading"
                  className="mt-0.5 font-display text-lg sm:text-xl font-bold text-zinc-900"
                >
                  Bài viết liên quan
                </h2>
              </div>
              <Link
                to="/blog"
                className="text-xs sm:text-sm font-semibold text-[#C63012] hover:underline whitespace-nowrap"
              >
                Tất cả bài viết
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
              {relatedPosts.map((relPost) => {
                const candidates = resolveBlogCoverCandidates(relPost);
                const cover = candidates.find((c) => !failedRelatedUrls[c.src]) || null;
                return (
                  <article
                    key={relPost.slug}
                    className="bg-white rounded-2xl border border-zinc-200/85 overflow-hidden flex flex-col"
                  >
                    <Link
                      to={`/blog/${relPost.slug}`}
                      className="aspect-[16/10] block overflow-hidden bg-zinc-100 group"
                    >
                      {!cover ? (
                        <div className="w-full h-full flex items-center justify-center text-zinc-600">
                          <BookOpen className="w-7 h-7" aria-hidden="true" />
                        </div>
                      ) : (
                        <img
                          src={cover.src}
                          alt={relPost.coverAlt}
                          width={400}
                          height={250}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedRelatedUrls((prev) =>
                              prev[cover.src] ? prev : { ...prev, [cover.src]: true },
                            )
                          }
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      )}
                    </Link>
                    <div className="p-4 flex-1 flex flex-col justify-between">
                      <div>
                        <p className="text-[11px] font-medium text-zinc-600 tabular-nums">
                          {relPost.publishedDateLabel
                            ? `${relPost.publishedDateLabel} · ${relPost.readTimeLabel}`
                            : relPost.readTimeLabel}
                        </p>
                        <h3 className="mt-1.5 font-display text-sm sm:text-[15px] font-bold text-zinc-900 leading-snug line-clamp-2">
                          <Link
                            to={`/blog/${relPost.slug}`}
                            className="hover:text-[#C63012] transition-colors"
                          >
                            {relPost.title}
                          </Link>
                        </h3>
                      </div>
                      <Link
                        to={`/blog/${relPost.slug}`}
                        className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#C63012] hover:text-[#D73211] transition-colors"
                      >
                        <span>Đọc bài</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

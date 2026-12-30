import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, ChevronRight } from 'lucide-react';
import { BlogPost, resolveBlogCoverCandidates } from '../data/blogPosts';
import { CategorySummary } from '../data/affiliateCatalog';

interface BlogListPageProps {
  posts: BlogPost[];
  categories: CategorySummary[];
  loading?: boolean;
}

export function BlogListPage({
  posts,
  categories,
  loading = false,
}: BlogListPageProps) {
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const [selectedTopic, setSelectedTopic] = useState<string>('Tất cả');

  const topicOptions = useMemo(() => {
    const map = new Map<string, number>();
    for (const post of posts) {
      const topic = (post.category || '').trim() || 'Khác';
      map.set(topic, (map.get(topic) || 0) + 1);
    }
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'vi'));
  }, [posts]);

  const filteredPosts = useMemo(() => {
    if (selectedTopic === 'Tất cả') return posts;
    const target = selectedTopic.trim().toLowerCase();
    return posts.filter((post) => (post.category || '').trim().toLowerCase() === target);
  }, [posts, selectedTopic]);

  const featuredPost = filteredPosts[0];
  const otherPosts = filteredPosts.slice(1);
  const topCategories = categories.filter((c) => c.level === 1 || !c.level).slice(0, 6);

  const getActiveCover = (post: BlogPost) => {
    const candidates = resolveBlogCoverCandidates(post);
    return candidates.find((candidate) => !failedUrls[candidate.src]) || null;
  };

  const handleImageError = (src: string) => {
    setFailedUrls((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  };

  const featuredCover = featuredPost ? getActiveCover(featuredPost) : null;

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
          <span className="text-zinc-900 font-medium whitespace-nowrap">Kinh nghiệm mua hàng</span>
        </div>
      </div>

      {/* Editorial Header */}
      <section className="bg-white border-b border-zinc-200/80">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-9 sm:py-12">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#C63012]">
            Cẩm nang chọn mua
          </p>
          <h1 className="mt-2 font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-zinc-900 tracking-tight max-w-3xl [text-wrap:balance]">
            Kinh nghiệm mua hàng &amp; Đánh giá thực tế
          </h1>
          <p className="mt-3 text-sm sm:text-base text-zinc-600 max-w-2xl leading-relaxed">
            Tổng hợp hướng dẫn chọn mua xe điện, thiết bị công nghệ, gia dụng thông minh và nội thất
            góc làm việc theo nhu cầu thực tế — ngắn gọn, dễ hiểu kèm gợi ý sản phẩm chính hãng.
          </p>

          {topicOptions.length > 0 && (
            <div
              className="mt-6 flex flex-wrap items-center gap-2"
              role="group"
              aria-label="Lọc bài viết theo chuyên mục"
            >
              <button
                type="button"
                onClick={() => setSelectedTopic('Tất cả')}
                aria-pressed={selectedTopic === 'Tất cả'}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold border transition-colors whitespace-nowrap ${
                  selectedTopic === 'Tất cả'
                    ? 'bg-[#C93818] border-[#C93818] text-white'
                    : 'bg-white border-zinc-200 text-zinc-700 hover:border-zinc-300 hover:text-zinc-900'
                }`}
              >
                Tất cả ({posts.length})
              </button>
              {topicOptions.map((topic) => {
                const isActive = selectedTopic === topic.name;
                return (
                  <button
                    key={topic.name}
                    type="button"
                    onClick={() => setSelectedTopic(topic.name)}
                    aria-pressed={isActive}
                    className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold border transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-[#C93818] border-[#C93818] text-white'
                        : 'bg-white border-zinc-200 text-zinc-700 hover:border-zinc-300 hover:text-zinc-900'
                    }`}
                  >
                    {topic.name} ({topic.count})
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-8 sm:pt-10">
        {/* Loading Skeleton */}
        {loading && posts.length === 0 && (
          <div className="bg-white rounded-2xl border border-zinc-200/85 overflow-hidden grid grid-cols-1 lg:grid-cols-12 animate-pulse">
            <div className="lg:col-span-6 aspect-[16/10] lg:min-h-[340px] bg-zinc-200" />
            <div className="lg:col-span-6 p-6 sm:p-8 lg:p-10 space-y-4">
              <div className="h-4 w-44 bg-zinc-200 rounded" />
              <div className="h-7 w-full bg-zinc-200 rounded" />
              <div className="h-4 w-5/6 bg-zinc-200 rounded" />
              <div className="h-4 w-2/3 bg-zinc-200 rounded" />
            </div>
          </div>
        )}

        {/* Featured Article Card */}
        {featuredPost && (
          <article className="bg-white rounded-2xl border border-zinc-200/85 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
            <Link
              to={`/blog/${featuredPost.slug}`}
              className={`lg:col-span-6 relative aspect-[16/10] lg:aspect-auto lg:min-h-[340px] block overflow-hidden group ${
                featuredCover?.fit === 'contain' ? 'bg-white border-b lg:border-b-0 lg:border-r border-zinc-100' : 'bg-zinc-100'
              }`}
            >
              {!featuredCover ? (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-6 text-zinc-600 bg-zinc-100">
                  <BookOpen className="w-10 h-10" aria-hidden="true" />
                  <span className="text-xs font-medium text-zinc-600">Kinh nghiệm mua hàng</span>
                </div>
              ) : (
                <img
                  key={featuredCover.src}
                  src={featuredCover.src}
                  alt={featuredPost.coverAlt}
                  width={800}
                  height={500}
                  loading="eager"
                  decoding="async"
                  fetchPriority="high"
                  referrerPolicy="no-referrer"
                  onError={() => handleImageError(featuredCover.src)}
                  className={
                    featuredCover.fit === 'contain'
                      ? 'w-full h-full object-contain p-4 transition-transform duration-300 group-hover:scale-[1.02]'
                      : 'w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]'
                  }
                />
              )}
            </Link>

            <div className="lg:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-zinc-600">
                  <span className="font-semibold text-[#C63012]">{featuredPost.category}</span>
                  {featuredPost.publishedDateLabel && (
                    <>
                      <span aria-hidden="true">·</span>
                      <time
                        dateTime={featuredPost.publishedDate || undefined}
                        className="tabular-nums"
                      >
                        {featuredPost.publishedDateLabel}
                      </time>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>{featuredPost.readTimeLabel}</span>
                </div>

                <h2 className="mt-3 font-display text-xl sm:text-2xl font-bold text-zinc-900 leading-snug">
                  <Link
                    to={`/blog/${featuredPost.slug}`}
                    className="hover:text-[#C63012] transition-colors"
                  >
                    {featuredPost.title}
                  </Link>
                </h2>

                <p className="mt-3 text-sm sm:text-base text-zinc-600 leading-relaxed">
                  {featuredPost.excerpt}
                </p>
              </div>

              <div className="mt-6 pt-5 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-4">
                <span className="text-xs sm:text-sm text-zinc-600">
                  Biên soạn: <strong className="font-medium text-zinc-800">{featuredPost.author}</strong>
                </span>
                <Link
                  to={`/blog/${featuredPost.slug}`}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C63012] hover:text-[#D73211] transition-colors whitespace-nowrap"
                >
                  <span>Đọc chi tiết</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </article>
        )}

        {/* Additional Articles Grid (scales cleanly as more posts are added) */}
        {otherPosts.length > 0 && (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {otherPosts.map((post) => {
              const activeCover = getActiveCover(post);
              return (
                <article
                  key={post.slug}
                  className="bg-white rounded-2xl border border-zinc-200/85 overflow-hidden flex flex-col"
                >
                  <Link
                    to={`/blog/${post.slug}`}
                    className={`aspect-[16/10] block overflow-hidden group ${
                      activeCover?.fit === 'contain' ? 'bg-white border-b border-zinc-100' : 'bg-zinc-100'
                    }`}
                  >
                    {!activeCover ? (
                      <div className="w-full h-full flex items-center justify-center text-zinc-600">
                        <BookOpen className="w-8 h-8" aria-hidden="true" />
                      </div>
                    ) : (
                      <img
                        key={activeCover.src}
                        src={activeCover.src}
                        alt={post.coverAlt}
                        width={640}
                        height={400}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={() => handleImageError(activeCover.src)}
                        className={
                          activeCover.fit === 'contain'
                            ? 'w-full h-full object-contain p-3 transition-transform duration-300 group-hover:scale-[1.03]'
                            : 'w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]'
                        }
                      />
                    )}
                  </Link>

                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-600">
                        <span className="font-semibold text-[#C63012]">{post.category}</span>
                        {post.publishedDateLabel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <time
                              dateTime={post.publishedDate || undefined}
                              className="tabular-nums"
                            >
                              {post.publishedDateLabel}
                            </time>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{post.readTimeLabel}</span>
                      </div>
                      <h2 className="mt-2 font-display text-lg font-bold text-zinc-900 leading-snug">
                        <Link
                          to={`/blog/${post.slug}`}
                          className="hover:text-[#C63012] transition-colors"
                        >
                          {post.title}
                        </Link>
                      </h2>
                      <p className="mt-2 text-sm text-zinc-600 line-clamp-3 leading-relaxed">
                        {post.excerpt}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-zinc-100">
                      <Link
                        to={`/blog/${post.slug}`}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C63012] hover:text-[#D73211] transition-colors"
                      >
                        <span>Đọc bài viết</span>
                        <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Quick Browse Categories */}
        {topCategories.length > 0 && (
          <section className="mt-12 bg-white rounded-2xl border border-zinc-200/85 p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-zinc-100">
              <div>
                <h2 className="font-display text-lg font-bold text-zinc-900">
                  Khám phá danh mục sản phẩm chính hãng
                </h2>
                <p className="mt-1 text-sm text-zinc-600">
                  Xem nhanh giá bán và lượt mua thực tế theo từng ngành hàng tại Hào Ba Bánh Shop.
                </p>
              </div>
              <Link
                to="/"
                className="text-sm font-semibold text-[#C63012] hover:underline whitespace-nowrap"
              >
                Về trang chủ
              </Link>
            </div>

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {topCategories.map((cat) => (
                <Link
                  key={cat.slug}
                  to={`/danh-muc/${cat.slug}`}
                  className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#F8F8FA] hover:bg-zinc-100 border border-zinc-200/70 transition-colors"
                >
                  <span className="text-sm font-medium text-zinc-800 truncate">{cat.name}</span>
                  <span className="text-xs font-semibold text-zinc-600 tabular-nums shrink-0">
                    {cat.count} SP
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

import { Children, ReactNode, isValidElement } from 'react';
import { Link } from 'react-router-dom';
import ReactMarkdown, { Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import { classifyBlogLinkHref, stripMarkdownAndHtmlInline } from '../data/blogPosts';
import { createSlug } from '../utils/slug';
import { getBuyLink, handleBuyLinkClick, isAffiliateUrl } from '../utils/tracking';

interface HeadingEntry {
  id: string;
  text: string;
}

interface BlogMarkdownContentProps {
  markdown: string;
  headings?: HeadingEntry[];
  postSlug?: string;
  postCategory?: string;
  variant?: 'blog' | 'product';
}

const BLOG_SANITIZE_SCHEMA = {
  ...defaultSchema,
  tagNames: Array.from(
    new Set([
      ...(defaultSchema.tagNames || []),
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'p',
      'br',
      'hr',
      'strong',
      'b',
      'em',
      'i',
      'u',
      's',
      'del',
      'a',
      'ul',
      'ol',
      'li',
      'blockquote',
      'table',
      'thead',
      'tbody',
      'tfoot',
      'tr',
      'th',
      'td',
      'img',
      'code',
      'pre',
      'span',
      'div',
    ]),
  ),
  attributes: {
    ...(defaultSchema.attributes || {}),
    a: ['href', 'title'],
    img: ['src', 'alt', 'title'],
    th: ['align', 'colSpan', 'rowSpan'],
    td: ['align', 'colSpan', 'rowSpan'],
  },
  protocols: {
    ...(defaultSchema.protocols || {}),
    href: ['http', 'https'],
    src: ['http', 'https'],
  },
};

function extractPlainText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractPlainText).join('');
  }
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractPlainText(node.props.children);
  }
  return '';
}

function isSafeImageSrc(rawSrc?: string): boolean {
  const trimmed = String(rawSrc || '').trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const LINK_CLASS_NAME =
  'text-blue-600 font-medium underline underline-offset-2 decoration-blue-600/60 hover:text-blue-800 hover:decoration-blue-800 transition-colors';

export function BlogMarkdownContent({
  markdown,
  headings = [],
  postSlug,
  postCategory,
  variant = 'blog',
}: BlogMarkdownContentProps) {
  let h2Index = 0;
  const usedIds = new Set<string>();

  const nextHeadingId = (children: ReactNode): string => {
    const matchedHeading = headings[h2Index];
    h2Index += 1;
    if (matchedHeading?.id && !usedIds.has(matchedHeading.id)) {
      usedIds.add(matchedHeading.id);
      return matchedHeading.id;
    }

    const plain = stripMarkdownAndHtmlInline(extractPlainText(children));
    const base = createSlug(plain, 60) || `muc-${h2Index}`;
    let candidate = base;
    let suffix = 2;
    while (usedIds.has(candidate)) {
      candidate = `${base}-${suffix}`;
      suffix += 1;
    }
    usedIds.add(candidate);
    return candidate;
  };

  const components: Components = {
    h1: ({ children }) => (
      <h2 className="scroll-mt-20 pt-3 font-display text-lg sm:text-xl font-bold text-zinc-900 leading-snug">
        {children}
      </h2>
    ),
    h2: ({ children }) => {
      const id = nextHeadingId(children);
      return (
        <h2
          id={id}
          className="scroll-mt-20 pt-3 font-display text-lg sm:text-xl font-bold text-zinc-900 leading-snug"
        >
          {children}
        </h2>
      );
    },
    h3: ({ children }) => (
      <h3 className="pt-1 font-display text-base sm:text-lg font-bold text-zinc-900 leading-snug">
        {children}
      </h3>
    ),
    h4: ({ children }) => (
      <h4 className="pt-1 font-display text-sm sm:text-base font-bold text-zinc-900 leading-snug">
        {children}
      </h4>
    ),
    p: ({ children }) => (
      <p className="text-sm sm:text-base text-zinc-700 leading-relaxed">{children}</p>
    ),
    strong: ({ children }) => <strong className="font-semibold text-zinc-900">{children}</strong>,
    b: ({ children }) => <strong className="font-semibold text-zinc-900">{children}</strong>,
    em: ({ children }) => <em className="italic">{children}</em>,
    hr: () => <hr className="my-5 border-zinc-200/80" />,
    a: ({ href, children, title }) => {
      const classified = classifyBlogLinkHref(href);

      if (classified.kind === 'unsafe') {
        return <span className="font-medium text-zinc-900">{children}</span>;
      }

      if (classified.kind === 'internal') {
        return (
          <Link to={classified.href} title={title} className={LINK_CLASS_NAME}>
            {children}
          </Link>
        );
      }

      if (classified.kind === 'anchor') {
        return (
          <a href={classified.href} title={title} className={LINK_CLASS_NAME}>
            {children}
          </a>
        );
      }

      const outboundIsAffiliate = isAffiliateUrl(classified.href);
      const anchorText = extractPlainText(children).trim();
      const buyMeta = {
        productId: postSlug,
        productName: anchorText || postSlug || 'Sản phẩm trong bài viết',
        category: postCategory || 'Blog',
        clickLocation: 'blog_cta' as const,
      };
      const resolvedBuy = outboundIsAffiliate ? getBuyLink(classified.href, buyMeta) : null;
      const finalHref = resolvedBuy ? resolvedBuy.finalUrl : classified.href;

      return (
        <a
          href={finalHref}
          data-affiliate={outboundIsAffiliate ? 'true' : undefined}
          data-product-id={postSlug}
          data-product-name={outboundIsAffiliate ? buyMeta.productName : undefined}
          data-category={outboundIsAffiliate ? buyMeta.category : undefined}
          data-click-location={outboundIsAffiliate ? 'blog_cta' : undefined}
          data-sub-id={resolvedBuy?.subId}
          title={title}
          target="_blank"
          rel="nofollow sponsored noopener noreferrer"
          onClick={(e) => {
            if (outboundIsAffiliate) {
              handleBuyLinkClick(e, classified.href, buyMeta);
            }
          }}
          className={LINK_CLASS_NAME}
        >
          {children}
        </a>
      );
    },
    ul: ({ children }) => (
      <ul className="space-y-2 pl-5 list-disc marker:text-[#C63012] text-sm sm:text-base text-zinc-700 [&_ul]:mt-1.5 [&_ul]:list-[circle] [&_ul]:marker:text-zinc-600 [&_ul]:text-sm [&_ul]:text-zinc-600">
        {children}
      </ul>
    ),
    ol: ({ children }) => (
      <ol className="space-y-2 pl-5 list-decimal marker:font-semibold marker:text-zinc-600 text-sm sm:text-base text-zinc-700">
        {children}
      </ol>
    ),
    li: ({ children }) => <li className="leading-relaxed">{children}</li>,
    blockquote: ({ children }) => (
      <aside className="my-3 rounded-xl bg-[#F8F8FA] border border-zinc-200/85 border-l-4 border-l-[#EE4D2D] p-4 sm:p-5 space-y-2 text-sm text-zinc-700 [&_p]:text-sm [&_p]:text-zinc-700 [&_ul]:text-sm">
        {Children.toArray(children)}
      </aside>
    ),
    table: ({ children }) => (
      <div className="my-4 overflow-x-auto rounded-xl border border-zinc-200/85 bg-white">
        <table className="w-full min-w-[540px] border-collapse text-left text-xs sm:text-sm">
          {children}
        </table>
      </div>
    ),
    thead: ({ children }) => (
      <thead className="bg-[#F8F8FA] border-b border-zinc-200/85">{children}</thead>
    ),
    tbody: ({ children }) => (
      <tbody className="divide-y divide-zinc-200/70 [&>tr:nth-child(even)]:bg-zinc-50/50">
        {children}
      </tbody>
    ),
    tr: ({ children }) => <tr>{children}</tr>,
    th: ({ children }) => (
      <th scope="col" className="px-3.5 py-3 font-display font-bold text-zinc-900">
        {children}
      </th>
    ),
    td: ({ children }) => (
      <td className="px-3.5 py-2.5 align-top text-zinc-700 leading-relaxed">{children}</td>
    ),
    img: ({ src, alt, title }) => {
      if (!isSafeImageSrc(src)) return null;
      return (
        <img
          src={src}
          alt={alt || ''}
          title={title}
          width={800}
          height={800}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className={
            variant === 'product'
              ? 'my-2 rounded-xl border border-zinc-200/80 w-full h-auto block'
              : 'my-4 rounded-xl border border-zinc-200/80 max-w-full h-auto'
          }
        />
      );
    },
    code: ({ children }) => (
      <code className="px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-800 text-[0.9em] font-mono">
        {children}
      </code>
    ),
    pre: ({ children }) => (
      <pre className="my-3 p-4 rounded-xl bg-zinc-900 text-zinc-100 overflow-x-auto text-xs sm:text-sm leading-relaxed">
        {children}
      </pre>
    ),
  };

  return (
    <div
      className={
        variant === 'product'
          ? 'space-y-4 text-zinc-700 leading-relaxed'
          : 'space-y-5 text-zinc-700 leading-relaxed'
      }
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw, [rehypeSanitize, BLOG_SANITIZE_SCHEMA]]}
        components={components}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  );
}

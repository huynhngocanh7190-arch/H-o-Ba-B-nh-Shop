import { ArrowUpRight } from 'lucide-react';
import {
  CONTACT_INFO,
  CategorySummary,
  SITE_CONFIG,
  SOCIAL_LINKS,
} from '../data/affiliateCatalog';

interface FooterProps {
  categories: CategorySummary[];
  onSelectCategory: (categorySlug: string) => void;
  onNavigateHome: (sectionId?: string) => void;
  onOpenReturnPolicy: () => void;
  onOpenContact: () => void;
  onOpenPrivacyPolicy: () => void;
  onOpenAbout: () => void;
}

export function Footer({
  categories,
  onSelectCategory,
  onNavigateHome,
  onOpenReturnPolicy,
  onOpenContact,
  onOpenPrivacyPolicy,
  onOpenAbout,
}: FooterProps) {
  const currentYear = new Date().getFullYear();
  const topCategories = categories.slice(0, 4);

  const handleCategoryClick = (slug: string) => {
    onSelectCategory(slug);
    onNavigateHome('catalog');
  };

  const handleReturnPolicyClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onOpenReturnPolicy();
  };

  const handleContactClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onOpenContact();
  };

  const handlePrivacyClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onOpenPrivacyPolicy();
  };

  const handleAboutClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onOpenAbout();
  };

  return (
    <footer className="bg-white py-10 sm:py-12 border-t border-zinc-200/80">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-zinc-200/80">
          <div className="md:col-span-3">
            <a
              href="/#top"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onNavigateHome('top');
              }}
              className="font-display text-lg font-bold tracking-tight text-zinc-900"
            >
              {SITE_CONFIG.brandPrefix}{' '}
              <span className="text-[#EE4D2D]">{SITE_CONFIG.brandAccent}</span>
            </a>
            <p className="mt-2.5 text-sm text-zinc-700 font-medium">
              {SITE_CONFIG.footerDisclaimer}
            </p>
            <p className="mt-1 text-xs sm:text-sm text-zinc-500">
              {SITE_CONFIG.footerPrivacyNote}
            </p>
          </div>

          {topCategories.length > 0 && (
            <div className="md:col-span-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Ngành hàng
              </span>
              <div className="mt-3 flex flex-col gap-2">
                {topCategories.map((cat) => (
                  <button
                    key={cat.slug}
                    type="button"
                    onClick={() => handleCategoryClick(cat.slug)}
                    className="text-left text-sm text-zinc-600 hover:text-[#EE4D2D] transition-colors truncate"
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className={topCategories.length > 0 ? 'md:col-span-4' : 'md:col-span-6'}>
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Liên hệ
            </span>
            <dl className="mt-3 space-y-2 text-sm text-zinc-600">
              <div className="flex flex-wrap gap-x-1.5">
                <dt className="text-zinc-500 shrink-0">SĐT:</dt>
                <dd className="font-medium text-zinc-800 tabular-nums">
                  <a
                    href={CONTACT_INFO.phoneHref}
                    className="hover:text-[#EE4D2D] transition-colors"
                  >
                    {CONTACT_INFO.phone}
                  </a>
                </dd>
              </div>
              <div className="flex flex-wrap gap-x-1.5">
                <dt className="text-zinc-500 shrink-0">Zalo:</dt>
                <dd className="font-medium text-zinc-800 tabular-nums">
                  <a
                    href={CONTACT_INFO.zaloHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#EE4D2D] transition-colors"
                  >
                    {CONTACT_INFO.zalo}
                  </a>
                </dd>
              </div>
              <div className="flex flex-wrap gap-x-1.5">
                <dt className="text-zinc-500 shrink-0">Email:</dt>
                <dd className="font-medium text-zinc-800 break-all">
                  <a
                    href={CONTACT_INFO.emailHref}
                    className="hover:text-[#EE4D2D] transition-colors"
                  >
                    {CONTACT_INFO.email}
                  </a>
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-zinc-500">Địa chỉ:</dt>
                <dd className="text-zinc-700 leading-relaxed">
                  <a
                    href={CONTACT_INFO.mapsHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#EE4D2D] transition-colors"
                  >
                    {CONTACT_INFO.address}
                  </a>
                </dd>
              </div>
            </dl>
          </div>

          <div className="md:col-span-3 md:text-right">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Hỗ trợ &amp; Kết nối
            </span>
            <div className="mt-3 flex flex-col md:items-end gap-2">
              <a
                href="/gioi-thieu"
                onClick={handleAboutClick}
                className="text-sm font-medium text-zinc-700 hover:text-[#EE4D2D] transition-colors"
              >
                Giới thiệu Shop
              </a>
              <a
                href="/lien-he"
                onClick={handleContactClick}
                className="text-sm font-medium text-zinc-700 hover:text-[#EE4D2D] transition-colors"
              >
                Trang liên hệ
              </a>
              <a
                href="/chinh-sach-tra-hang-hoan-tien"
                onClick={handleReturnPolicyClick}
                className="text-sm font-medium text-zinc-700 hover:text-[#EE4D2D] transition-colors"
              >
                Chính sách trả hàng &amp; hoàn tiền
              </a>
              <a
                href="/chinh-sach-bao-mat"
                onClick={handlePrivacyClick}
                className="text-sm font-medium text-zinc-700 hover:text-[#EE4D2D] transition-colors"
              >
                Chính sách bảo mật
              </a>
              <div className="flex flex-wrap md:justify-end items-center gap-5 pt-1">
                {SOCIAL_LINKS.map((social) => (
                  <a
                    key={social.label}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-sm font-medium text-zinc-700 hover:text-[#EE4D2D] transition-colors whitespace-nowrap"
                  >
                    <span>{social.label}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-zinc-500">
          <span>
            © {currentYear} {SITE_CONFIG.brandName}. Tất cả liên kết mua hàng chuyển trực tiếp tới gian hàng chính hãng.
          </span>
          <span>Giá và tồn kho có thể thay đổi theo chương trình khuyến mãi từng thời điểm.</span>
        </div>
      </div>
    </footer>
  );
}

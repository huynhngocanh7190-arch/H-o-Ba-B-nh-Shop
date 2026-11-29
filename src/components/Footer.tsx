import { ArrowUpRight } from 'lucide-react';
import { SITE_CONFIG, SOCIAL_LINKS } from '../data/affiliateCatalog';

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-white py-10 sm:py-12">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-8 pb-8 border-b border-zinc-200/80">
          <div className="max-w-lg">
            <a
              href="#top"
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

          <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Kết nối
            </span>
            <div className="flex flex-wrap items-center gap-5">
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

        <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-zinc-500">
          <span>
            © {currentYear} {SITE_CONFIG.brandName}. Tất cả liên kết mua hàng chuyển trực tiếp tới Shopee.
          </span>
          <span>Giá và tồn kho có thể thay đổi theo chương trình khuyến mãi của Shopee.</span>
        </div>
      </div>
    </footer>
  );
}

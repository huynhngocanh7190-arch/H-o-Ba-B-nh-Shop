import { SITE_CONFIG } from '../data/affiliateCatalog';

interface NavbarProps {
  onNavigateHome?: (sectionId?: string) => void;
  onOpenContact?: () => void;
}

export function Navbar({ onNavigateHome, onOpenContact }: NavbarProps) {
  const handleNavClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    sectionId: string,
  ) => {
    if (!onNavigateHome) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigateHome(sectionId);
  };

  const handleContactNavClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!onOpenContact) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onOpenContact();
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-zinc-200/80">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="/#top"
          onClick={(e) => handleNavClick(e, 'top')}
          className="font-display text-lg font-bold tracking-tight text-zinc-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#EE4D2D] rounded-sm"
        >
          {SITE_CONFIG.brandPrefix}{' '}
          <span className="text-[#EE4D2D]">{SITE_CONFIG.brandAccent}</span>
        </a>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav
          aria-label="Điều hướng chính"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-600"
        >
          <a
            href="/#top"
            onClick={(e) => handleNavClick(e, 'top')}
            className="hover:text-zinc-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Deal hot
          </a>
          <a
            href="/#categories"
            onClick={(e) => handleNavClick(e, 'categories')}
            className="hover:text-zinc-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Danh mục
          </a>
          <a
            href="/#catalog"
            onClick={(e) => handleNavClick(e, 'catalog')}
            className="hover:text-zinc-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Sản phẩm
          </a>
          <a
            href="/#why-us"
            onClick={(e) => handleNavClick(e, 'why-us')}
            className="hover:text-zinc-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Lý do chọn
          </a>
          <a
            href="/lien-he"
            onClick={handleContactNavClick}
            className="hover:text-zinc-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Liên hệ
          </a>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <a
            href="/#catalog"
            onClick={(e) => handleNavClick(e, 'catalog')}
            className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#EE4D2D] hover:bg-[#D73211] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EE4D2D]"
          >
            Xem deal hot
          </a>
        </div>
      </div>
    </header>
  );
}

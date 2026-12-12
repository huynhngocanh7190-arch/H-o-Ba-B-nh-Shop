import { Link, useLocation } from 'react-router-dom';
import { SITE_CONFIG } from '../data/affiliateCatalog';

interface NavbarProps {
  onNavigateHome?: (sectionId?: string) => void;
}

export function Navbar({ onNavigateHome }: NavbarProps) {
  const { pathname } = useLocation();
  const isBlogActive = pathname === '/blog' || pathname.startsWith('/blog/');
  const isContactActive = pathname === '/lien-he' || pathname === '/lien-he/';

  const handleSectionClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    sectionId: string,
  ) => {
    if (!onNavigateHome) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigateHome(sectionId);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-zinc-200/80">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3 sm:gap-8">
        {/* Zone 1: Single text element wordmark */}
        <Link
          to="/"
          onClick={(e) => handleSectionClick(e, 'top')}
          className="font-display text-lg font-bold tracking-tight text-zinc-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#EE4D2D] rounded-sm"
        >
          {SITE_CONFIG.brandPrefix}{' '}
          <span className="text-[#EE4D2D]">{SITE_CONFIG.brandAccent}</span>
        </Link>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav
          aria-label="Điều hướng chính"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-600"
        >
          <Link
            to="/"
            onClick={(e) => handleSectionClick(e, 'top')}
            className="hover:text-zinc-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Deal hot
          </Link>
          <Link
            to="/"
            onClick={(e) => handleSectionClick(e, 'categories')}
            className="hover:text-zinc-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Danh mục
          </Link>
          <Link
            to="/"
            onClick={(e) => handleSectionClick(e, 'catalog')}
            className="hover:text-zinc-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Sản phẩm
          </Link>
          <Link
            to="/blog"
            className={`hover:text-zinc-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 ${
              isBlogActive ? 'text-[#EE4D2D] font-semibold' : ''
            }`}
          >
            Kinh nghiệm
          </Link>
          <Link
            to="/lien-he"
            className={`hover:text-zinc-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 ${
              isContactActive ? 'text-[#EE4D2D] font-semibold' : ''
            }`}
          >
            Liên hệ
          </Link>
        </nav>

        {/* Zone 3: Mobile Kinh nghiệm link + 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <Link
            to="/blog"
            className={`md:hidden text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              isBlogActive ? 'text-[#EE4D2D]' : 'text-zinc-700 hover:text-[#EE4D2D]'
            }`}
          >
            Kinh nghiệm
          </Link>
          <Link
            to="/"
            onClick={(e) => handleSectionClick(e, 'catalog')}
            className="px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#EE4D2D] hover:bg-[#D73211] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EE4D2D]"
          >
            Xem deal hot
          </Link>
        </div>
      </div>
    </header>
  );
}

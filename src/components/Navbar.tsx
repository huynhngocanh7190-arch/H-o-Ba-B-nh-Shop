import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, ChevronRight, LayoutGrid, Menu, Search, X } from 'lucide-react';
import { IndustryGroup, SITE_CONFIG } from '../data/affiliateCatalog';

interface NavbarProps {
  industryGroups?: IndustryGroup[];
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  onSearchSubmit?: (query: string) => void;
  onNavigateHome?: (sectionId?: string) => void;
}

export function Navbar({
  industryGroups = [],
  searchQuery = '',
  onSearchChange,
  onSearchSubmit,
  onNavigateHome,
}: NavbarProps) {
  const { pathname } = useLocation();
  const isBlogActive = pathname === '/blog' || pathname.startsWith('/blog/');
  const isContactActive = pathname === '/lien-he' || pathname === '/lien-he/';

  const [desktopMenuOpen, setDesktopMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeDesktopIndustry, setActiveDesktopIndustry] = useState<string>('');
  const [expandedMobileIndustry, setExpandedMobileIndustry] = useState<string>('');
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const selectedIndustryGroup =
    industryGroups.find((group) => group.slug === activeDesktopIndustry) || industryGroups[0];

  useEffect(() => {
    setDesktopMenuOpen(false);
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!desktopMenuOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDesktopMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDesktopMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [desktopMenuOpen]);

  const handleSectionClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    sectionId: string,
  ) => {
    if (!onNavigateHome) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    setDesktopMenuOpen(false);
    setMobileMenuOpen(false);
    onNavigateHome(sectionId);
  };

  const handleSearchFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSearchSubmit?.(searchQuery);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-zinc-200/80">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        {/* Main Header Row */}
        <div className="h-14 flex items-center justify-between gap-3 md:gap-5">
          {/* Brand Wordmark */}
          <Link
            to="/"
            onClick={(e) => handleSectionClick(e, 'top')}
            className="font-display text-base sm:text-lg font-bold tracking-tight text-zinc-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C93818] rounded-sm"
          >
            {SITE_CONFIG.brandPrefix}{' '}
            <span className="text-[#C63012]">{SITE_CONFIG.brandAccent}</span>
          </Link>

          {/* Desktop 2-Level "Danh mục" Dropdown */}
          <div ref={dropdownRef} className="hidden md:block relative shrink-0">
            <button
              type="button"
              onClick={() => {
                setDesktopMenuOpen((prev) => !prev);
                if (!activeDesktopIndustry && industryGroups[0]) {
                  setActiveDesktopIndustry(industryGroups[0].slug);
                }
              }}
              aria-expanded={desktopMenuOpen}
              aria-haspopup="true"
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                desktopMenuOpen
                  ? 'bg-[#C93818] border-[#C93818] text-white'
                  : 'bg-[#F8F8FA] border-zinc-200 text-zinc-800 hover:border-zinc-300 hover:text-zinc-900'
              }`}
            >
              <LayoutGrid className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Danh mục</span>
              <ChevronDown
                className={`w-4 h-4 shrink-0 transition-transform ${desktopMenuOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {desktopMenuOpen && (
              <div className="absolute left-0 top-full mt-2 w-[620px] max-w-[calc(100vw-2rem)] rounded-2xl bg-white border border-zinc-200 shadow-xl overflow-hidden z-50">
                {industryGroups.length === 0 ? (
                  <div className="p-5 text-sm text-zinc-600">
                    Đang tải danh mục ngành hàng...
                  </div>
                ) : (
                  <div className="grid grid-cols-12 min-h-[280px]">
                    {/* Level 1: NganhHang */}
                    <div className="col-span-5 bg-[#F8F8FA] border-r border-zinc-200/80 py-2">
                      <p className="px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-600">
                        Ngành hàng
                      </p>
                      {industryGroups.map((group) => {
                        const isActive = selectedIndustryGroup?.slug === group.slug;
                        return (
                          <Link
                            key={group.slug}
                            to={`/danh-muc/${group.slug}`}
                            onMouseEnter={() => setActiveDesktopIndustry(group.slug)}
                            onFocus={() => setActiveDesktopIndustry(group.slug)}
                            onClick={() => setDesktopMenuOpen(false)}
                            className={`flex items-center justify-between gap-2 px-4 py-2.5 text-sm transition-colors ${
                              isActive
                                ? 'bg-white text-[#A82D12] font-semibold border-l-2 border-[#C93818]'
                                : 'text-zinc-700 hover:bg-zinc-100 font-medium border-l-2 border-transparent'
                            }`}
                          >
                            <span className="truncate">{group.name}</span>
                            <ChevronRight className="w-3.5 h-3.5 shrink-0 text-zinc-500" aria-hidden="true" />
                          </Link>
                        );
                      })}
                    </div>

                    {/* Level 2: DanhMucCon */}
                    <div className="col-span-7 p-4 flex flex-col">
                      {selectedIndustryGroup && (
                        <>
                          <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-zinc-100">
                            <Link
                              to={`/danh-muc/${selectedIndustryGroup.slug}`}
                              onClick={() => setDesktopMenuOpen(false)}
                              className="font-display text-sm font-bold text-zinc-900 hover:text-[#C63012] transition-colors"
                            >
                              {selectedIndustryGroup.name}
                            </Link>
                            <Link
                              to={`/danh-muc/${selectedIndustryGroup.slug}`}
                              onClick={() => setDesktopMenuOpen(false)}
                              className="text-xs font-semibold text-[#C63012] hover:underline whitespace-nowrap tabular-nums"
                            >
                              Xem {selectedIndustryGroup.count} SP
                            </Link>
                          </div>

                          <div className="grid grid-cols-1 gap-1 overflow-y-auto max-h-[300px]">
                            {selectedIndustryGroup.subcategories.map((sub) => (
                              <Link
                                key={sub.slug}
                                to={`/danh-muc/${sub.slug}`}
                                onClick={() => setDesktopMenuOpen(false)}
                                className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-sm text-zinc-700 hover:bg-[#F8F8FA] hover:text-[#C63012] transition-colors"
                              >
                                <span className="truncate">{sub.name}</span>
                                <span className="text-xs text-zinc-600 tabular-nums shrink-0">
                                  {sub.count}
                                </span>
                              </Link>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Desktop Prominent Search Box */}
          <form
            onSubmit={handleSearchFormSubmit}
            role="search"
            className="hidden md:flex flex-1 max-w-md relative"
          >
            <Search
              className="w-4 h-4 text-zinc-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange?.(e.target.value)}
              placeholder="Tìm xe điện, điện thoại, robot hút bụi..."
              aria-label="Tìm sản phẩm trên Hào Ba Bánh Shop"
              className="w-full h-10 pl-9 pr-16 text-sm bg-[#F8F8FA] border border-zinc-200 rounded-lg text-zinc-900 placeholder:text-zinc-600 focus:bg-white focus:border-[#C93818] focus:outline-none transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange?.('')}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-11 top-1/2 -translate-y-1/2 p-1 text-zinc-600 hover:text-zinc-900 rounded cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
            <button
              type="submit"
              aria-label="Tìm kiếm"
              className="absolute right-1 top-1/2 -translate-y-1/2 h-8 px-2.5 rounded-md bg-[#C93818] hover:bg-[#A82D12] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Tìm
            </button>
          </form>

          {/* Desktop Secondary Nav */}
          <nav
            aria-label="Điều hướng chính"
            className="hidden lg:flex items-center gap-5 text-sm font-medium text-zinc-600 shrink-0"
          >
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
                isBlogActive ? 'text-[#C63012] font-semibold' : ''
              }`}
            >
              Kinh nghiệm
            </Link>
            <Link
              to="/lien-he"
              className={`hover:text-zinc-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 ${
                isContactActive ? 'text-[#C63012] font-semibold' : ''
              }`}
            >
              Liên hệ
            </Link>
          </nav>

          {/* Tablet Blog link (when lg nav is hidden) */}
          <div className="hidden md:flex lg:hidden items-center gap-3 shrink-0">
            <Link
              to="/blog"
              className={`text-sm font-medium whitespace-nowrap ${
                isBlogActive ? 'text-[#C63012] font-semibold' : 'text-zinc-700 hover:text-zinc-900'
              }`}
            >
              Kinh nghiệm
            </Link>
          </div>

          {/* Mobile Controls */}
          <div className="flex md:hidden items-center gap-2 shrink-0">
            <Link
              to="/blog"
              className={`px-2 py-1.5 text-xs font-semibold whitespace-nowrap ${
                isBlogActive ? 'text-[#C63012]' : 'text-zinc-700 hover:text-[#C63012]'
              }`}
            >
              Kinh nghiệm
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Đóng menu danh mục' : 'Mở menu danh mục'}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#F8F8FA] border border-zinc-200 text-xs font-semibold text-zinc-800 whitespace-nowrap cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <Menu className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>Danh mục</span>
            </button>
          </div>
        </div>

        {/* Mobile Prominent Search Row */}
        <form
          onSubmit={handleSearchFormSubmit}
          role="search"
          className="md:hidden pb-2.5 relative"
        >
          <Search
            className="w-4 h-4 text-zinc-600 absolute left-3 top-[19px] -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder="Tìm sản phẩm, xe điện, điện thoại..."
            aria-label="Tìm sản phẩm trên Hào Ba Bánh Shop"
            className="w-full h-[38px] pl-9 pr-16 text-sm bg-[#F8F8FA] border border-zinc-200 rounded-lg text-zinc-900 placeholder:text-zinc-600 focus:bg-white focus:border-[#C93818] focus:outline-none transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange?.('')}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute right-11 top-[19px] -translate-y-1/2 p-1 text-zinc-600 hover:text-zinc-900"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
          <button
            type="submit"
            className="absolute right-1 top-[4px] h-[30px] px-2.5 rounded-md bg-[#C93818] hover:bg-[#A82D12] text-white text-xs font-semibold"
          >
            Tìm
          </button>
        </form>
      </div>

      {/* Mobile 2-Level Category Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-zinc-200 bg-white max-h-[70vh] overflow-y-auto shadow-lg">
          <div className="max-w-[1200px] mx-auto px-4 py-3 space-y-1.5">
            <Link
              to="/"
              onClick={(e) => handleSectionClick(e, 'catalog')}
              className="flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-semibold text-zinc-900 bg-[#F8F8FA]"
            >
              <span>Tất cả sản phẩm</span>
              <ChevronRight className="w-4 h-4 text-zinc-500" aria-hidden="true" />
            </Link>

            {industryGroups.map((group) => {
              const isExpanded = expandedMobileIndustry === group.slug;
              return (
                <div key={group.slug} className="border border-zinc-200/80 rounded-xl overflow-hidden">
                  <div className="flex items-center justify-between bg-white">
                    <Link
                      to={`/danh-muc/${group.slug}`}
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex-1 px-3 py-2.5 text-sm font-semibold text-zinc-900 truncate"
                    >
                      {group.name}{' '}
                      <span className="text-xs font-normal text-zinc-600 tabular-nums">
                        ({group.count})
                      </span>
                    </Link>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedMobileIndustry((prev) =>
                          prev === group.slug ? '' : group.slug,
                        )
                      }
                      aria-expanded={isExpanded}
                      aria-label={`Mở danh mục con ${group.name}`}
                      className="px-3 py-2.5 text-zinc-600 border-l border-zinc-100"
                    >
                      <ChevronDown
                        className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                  {isExpanded && group.subcategories.length > 0 && (
                    <div className="bg-[#F8F8FA] border-t border-zinc-100 py-1.5 px-2 space-y-0.5">
                      {group.subcategories.map((sub) => (
                        <Link
                          key={sub.slug}
                          to={`/danh-muc/${sub.slug}`}
                          onClick={() => setMobileMenuOpen(false)}
                          className="flex items-center justify-between px-2.5 py-2 rounded-lg text-xs sm:text-sm text-zinc-700 hover:bg-white"
                        >
                          <span className="truncate">{sub.name}</span>
                          <span className="text-xs text-zinc-600 tabular-nums shrink-0">
                            {sub.count}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            <div className="pt-2 mt-2 border-t border-zinc-200/80 flex items-center gap-4 px-1">
              <Link
                to="/blog"
                onClick={() => setMobileMenuOpen(false)}
                className="text-sm font-semibold text-zinc-700"
              >
                Kinh nghiệm
              </Link>
              <Link
                to="/lien-he"
                onClick={() => setMobileMenuOpen(false)}
                className="text-sm font-semibold text-zinc-700"
              >
                Liên hệ
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

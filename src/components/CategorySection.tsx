import {
  BatteryCharging,
  Bike,
  Camera,
  HardHat,
  LayoutGrid,
  ShieldCheck,
  Smartphone,
  Tablet,
  Tag,
  Video,
} from 'lucide-react';
import { CategorySummary } from '../data/affiliateCatalog';

interface CategorySectionProps {
  categories: CategorySummary[];
  totalCount: number;
  selectedCategory: string;
  onSelectCategory: (categorySlug: string) => void;
}

function getCategoryIcon(slug: string) {
  if (slug.includes('ba-banh')) return ShieldCheck;
  if (slug.includes('xe-dap') || slug.includes('xe-dien')) return Bike;
  if (slug.includes('mu-bao-hiem')) return HardHat;
  if (slug.includes('dien-thoai')) return Smartphone;
  if (slug.includes('may-tinh-bang')) return Tablet;
  if (slug.includes('pin-du-phong')) return BatteryCharging;
  if (slug.includes('giam-sat')) return Video;
  if (slug.includes('may-anh') || slug.includes('quay-phim')) return Camera;
  return Tag;
}

export function CategorySection({
  categories,
  totalCount,
  selectedCategory,
  onSelectCategory,
}: CategorySectionProps) {
  const handleChoose = (categorySlug: string) => {
    onSelectCategory(categorySlug);
    const catalogEl = document.getElementById('catalog');
    if (catalogEl) {
      catalogEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <section id="categories" className="py-12 sm:py-16 bg-white">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
          <div>
            <h2 className="font-display text-2xl sm:text-[1.75rem] font-bold tracking-tight text-zinc-900">
              Danh mục sản phẩm
            </h2>
            <p className="mt-1.5 text-sm sm:text-base text-zinc-600">
              Chọn nhóm ngành hàng đồng bộ từ Google Sheets để lọc nhanh sản phẩm phù hợp.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
          {/* Card: All Categories */}
          <button
            type="button"
            onClick={() => handleChoose('all')}
            aria-pressed={selectedCategory === 'all'}
            className={`text-left p-4 sm:p-5 rounded-2xl border transition-all duration-200 flex flex-col justify-between min-h-[124px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EE4D2D] ${
              selectedCategory === 'all'
                ? 'bg-[#EE4D2D]/[0.04] border-[#EE4D2D] shadow-[0_6px_20px_-10px_rgba(238,77,45,0.3)]'
                : 'bg-white border-zinc-200/90 hover:border-zinc-300 hover:-translate-y-0.5 hover:shadow-sm'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div
                className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  selectedCategory === 'all'
                    ? 'bg-[#EE4D2D] text-white'
                    : 'bg-zinc-100 text-zinc-700'
                }`}
              >
                <LayoutGrid className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
              </div>
              <span className="text-xs font-medium text-zinc-500 tabular-nums whitespace-nowrap">
                {totalCount} SP
              </span>
            </div>

            <div className="mt-3.5">
              <h3 className="font-display text-sm sm:text-base font-semibold text-zinc-900 leading-snug">
                Tất cả danh mục
              </h3>
              <p className="mt-1 text-xs text-zinc-500 leading-snug hidden sm:block">
                Toàn bộ deal chọn lọc đang cập nhật
              </p>
            </div>
          </button>

          {/* Dynamic Category Cards from Sheet */}
          {categories.map((category) => {
            const Icon = getCategoryIcon(category.slug);
            const isSelected = selectedCategory === category.slug;

            return (
              <button
                key={category.slug}
                type="button"
                onClick={() => handleChoose(category.slug)}
                aria-pressed={isSelected}
                className={`text-left p-4 sm:p-5 rounded-2xl border transition-all duration-200 flex flex-col justify-between min-h-[124px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EE4D2D] ${
                  isSelected
                    ? 'bg-[#EE4D2D]/[0.04] border-[#EE4D2D] shadow-[0_6px_20px_-10px_rgba(238,77,45,0.3)]'
                    : 'bg-white border-zinc-200/90 hover:border-zinc-300 hover:-translate-y-0.5 hover:shadow-sm'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'bg-[#EE4D2D] text-white'
                        : 'bg-zinc-100 text-zinc-700'
                    }`}
                  >
                    <Icon className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                  </div>
                  <span className="text-xs font-medium text-zinc-500 tabular-nums whitespace-nowrap">
                    {category.count} SP
                  </span>
                </div>

                <div className="mt-3.5">
                  <h3 className="font-display text-sm sm:text-base font-semibold text-zinc-900 leading-snug line-clamp-2">
                    {category.name}
                  </h3>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

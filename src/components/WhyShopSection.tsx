import { REASONS_TO_BUY, SITE_CONFIG } from '../data/affiliateCatalog';

export function WhyShopSection() {
  return (
    <section
      id="why-us"
      className="py-12 sm:py-16 bg-[#F8F8FA] border-t border-zinc-200/70"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="max-w-2xl mb-8 sm:mb-10">
          <h2 className="font-display text-2xl sm:text-[1.75rem] font-bold tracking-tight text-zinc-900 [text-wrap:balance]">
            Lý do nên mua qua {SITE_CONFIG.brandName}
          </h2>
          <p className="mt-2 text-sm sm:text-base text-zinc-600">
            Tiết kiệm thời gian săn mã mỗi ngày mà vẫn yên tâm về xuất xứ và giá bán.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {REASONS_TO_BUY.map((reason) => (
            <div
              key={reason.number}
              className="bg-white border border-zinc-200/85 rounded-2xl p-6 flex flex-col justify-between"
            >
              <div>
                <span className="font-display text-sm font-bold text-[#EE4D2D] tabular-nums">
                  {reason.number}.
                </span>
                <h3 className="mt-2.5 font-display text-base sm:text-lg font-semibold text-zinc-900">
                  {reason.title}
                </h3>
                <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
                  {reason.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

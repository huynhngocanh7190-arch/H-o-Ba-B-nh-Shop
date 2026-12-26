import { ArrowLeft, ChevronRight, ShieldCheck, Store } from 'lucide-react';
import { CONTACT_INFO, SITE_CONFIG } from '../data/affiliateCatalog';
import { trackContactClick } from '../utils/tracking';

interface AboutPageProps {
  onNavigateHome: (sectionId?: string) => void;
  onOpenContact: () => void;
  onOpenReturnPolicy: () => void;
  onOpenPrivacyPolicy: () => void;
}

export function AboutPage({
  onNavigateHome,
  onOpenContact,
  onOpenReturnPolicy,
  onOpenPrivacyPolicy,
}: AboutPageProps) {
  return (
    <div className="bg-[#F8F8FA] min-h-[75vh] pb-16">
      {/* Breadcrumb */}
      <div className="bg-white border-b border-zinc-200/80">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-3 flex items-center gap-1.5 text-xs sm:text-sm text-zinc-500">
          <button
            type="button"
            onClick={() => onNavigateHome('top')}
            className="hover:text-[#EE4D2D] transition-colors font-medium text-zinc-700 whitespace-nowrap"
          >
            Trang chủ
          </button>
          <ChevronRight className="w-3.5 h-3.5 shrink-0 text-zinc-400" aria-hidden="true" />
          <span className="text-zinc-900 font-medium truncate">Giới thiệu Shop</span>
        </div>
      </div>

      <div className="max-w-[920px] mx-auto px-4 sm:px-6 pt-7 sm:pt-10">
        <button
          type="button"
          onClick={() => onNavigateHome('top')}
          className="mb-5 inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-zinc-600 hover:text-[#EE4D2D] transition-colors whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Quay lại trang chủ</span>
        </button>

        <article className="bg-white rounded-2xl border border-zinc-200/85 p-6 sm:p-10 text-zinc-700 leading-relaxed">
          <header className="pb-6 border-b border-zinc-200/80">
            <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#EE4D2D] mb-2.5">
              <Store className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Minh bạch thông tin &amp; Điều khoản hoạt động</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 tracking-tight leading-snug [text-wrap:balance]">
              Giới thiệu {SITE_CONFIG.brandName}
            </h1>
            <p className="mt-3 text-sm sm:text-base text-zinc-600">
              {SITE_CONFIG.brandName} là website tổng hợp, chọn lọc các dòng xe điện ba bánh, xe
              đạp điện, mũ bảo hiểm, điện thoại, máy tính bàn và đồ ăn vặt chính hãng được yêu thích
              tại Việt Nam.
            </p>
          </header>

          <div className="mt-7 space-y-7 text-[15px] sm:text-base">
            <section className="space-y-3">
              <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900">
                1. Sứ mệnh tuyển chọn sản phẩm dễ hiểu, đúng nhu cầu
              </h2>
              <p>
                Giữa hàng chục nghìn gian hàng trực tuyến với mức giá và chất lượng chênh lệch, người
                mua thường mất nhiều thời gian so sánh thông số kỹ thuật, đặc biệt với các dòng sản
                phẩm giá trị cao như xe điện ba bánh cho người lớn tuổi, xe đạp trợ lực hay máy tính
                bàn.
              </p>
              <p>
                Đội ngũ {SITE_CONFIG.brandName} lọc sẵn các sản phẩm có lượt bán thực tế cao, đánh
                giá tích cực và nguồn gốc rõ ràng từ các gian hàng chính hãng và nhà bán uy tín,
                trình bày đầy đủ hình ảnh, giá tham khảo và mô tả chi tiết để khách hàng xem nhanh
                trước khi đặt mua.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900">
                2. Mô hình giới thiệu sản phẩm minh bạch
              </h2>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong className="font-semibold text-zinc-900">Không nâng giá bán:</strong> Giá
                  sản phẩm được đồng bộ trực tiếp theo giá niêm yết của nhà bán, hoàn toàn không
                  cộng thêm phụ phí hay chi phí trung gian vào hóa đơn của khách hàng.
                </li>
                <li>
                  <strong className="font-semibold text-zinc-900">
                    Đặt mua trực tiếp tại gian hàng chính hãng:
                  </strong>{' '}
                  Mọi nút mua hàng đều dẫn thẳng tới trang sản phẩm chính thức của nhà bán để bạn
                  tự do áp dụng mã giảm giá, miễn phí vận chuyển và thanh toán an toàn.
                </li>
                <li>
                  <strong className="font-semibold text-zinc-900">Minh bạch đối tác:</strong>{' '}
                  Khi bạn hoàn tất đơn hàng thông qua đường dẫn giới thiệu, đối tác bán lẻ có thể
                  trích một phần hoa hồng giới thiệu để website duy trì chi phí vận hành mà không
                  làm ảnh hưởng tới giá bán hay quyền lợi của bạn.
                </li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900">
                3. Vận chuyển, bảo hành &amp; đổi trả 15 ngày
              </h2>
              <p>
                Các đơn hàng đặt qua liên kết trên {SITE_CONFIG.brandName} được hưởng chính sách{' '}
                <strong className="font-semibold text-zinc-900">
                  miễn phí vận chuyển toàn quốc
                </strong>{' '}
                theo chương trình ưu đãi hiện hành (thời gian giao dự kiến 1–5 ngày làm việc tùy
                khu vực) và được bảo vệ bởi{' '}
                <a
                  href="/chinh-sach-tra-hang-hoan-tien"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    onOpenReturnPolicy();
                  }}
                  className="font-semibold text-[#EE4D2D] hover:underline"
                >
                  Chính sách Trả hàng &amp; Hoàn tiền 15 ngày
                </a>{' '}
                minh bạch.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900">
                4. Thông tin quản trị &amp; Hỗ trợ trực tiếp
              </h2>
              <div className="p-5 rounded-xl bg-[#F8F8FA] border border-zinc-200/80 space-y-2 text-sm">
                <div className="flex items-center gap-2 text-zinc-900 font-semibold">
                  <ShieldCheck className="w-4 h-4 text-[#EE4D2D] shrink-0" aria-hidden="true" />
                  <span>{SITE_CONFIG.brandName} – Hỗ trợ khách hàng trực tiếp</span>
                </div>
                <p>
                  <span className="text-zinc-500">SĐT / Zalo:</span>{' '}
                  <a
                    href={CONTACT_INFO.phoneHref}
                    onClick={() =>
                      trackContactClick('phone', {
                        clickLocation: 'about_page',
                        label: `Gọi ${CONTACT_INFO.phone}`,
                      })
                    }
                    className="font-semibold text-zinc-900 hover:text-[#EE4D2D] tabular-nums"
                  >
                    {CONTACT_INFO.phone}
                  </a>
                </p>
                <p>
                  <span className="text-zinc-500">Email:</span>{' '}
                  <a
                    href={CONTACT_INFO.emailHref}
                    className="font-semibold text-zinc-900 hover:text-[#EE4D2D] break-all"
                  >
                    {CONTACT_INFO.email}
                  </a>
                </p>
                <p>
                  <span className="text-zinc-500">Địa chỉ:</span>{' '}
                  <span className="text-zinc-800">{CONTACT_INFO.address}</span>
                </p>
                <p>
                  <span className="text-zinc-500">Giờ làm việc:</span>{' '}
                  <span className="text-zinc-800 tabular-nums">{CONTACT_INFO.workingHours}</span>
                </p>
              </div>
            </section>
          </div>

          <div className="mt-9 pt-7 border-t border-zinc-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4 text-sm font-semibold">
              <a
                href="/lien-he"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  onOpenContact();
                }}
                className="text-zinc-800 hover:text-[#EE4D2D] transition-colors"
              >
                Liên hệ trực tiếp
              </a>
              <span aria-hidden="true" className="text-zinc-300">
                ·
              </span>
              <a
                href="/chinh-sach-bao-mat"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  onOpenPrivacyPolicy();
                }}
                className="text-zinc-800 hover:text-[#EE4D2D] transition-colors"
              >
                Chính sách bảo mật
              </a>
            </div>

            <button
              type="button"
              onClick={() => onNavigateHome('catalog')}
              className="min-h-[44px] px-6 py-2.5 bg-[#EE4D2D] hover:bg-[#D73211] text-white text-sm font-semibold rounded-xl transition-colors whitespace-nowrap"
            >
              Khám phá danh mục sản phẩm
            </button>
          </div>
        </article>
      </div>
    </div>
  );
}

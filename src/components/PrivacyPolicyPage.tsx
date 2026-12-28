import { ArrowLeft, ChevronRight, Lock } from 'lucide-react';
import { CONTACT_INFO, SITE_CONFIG } from '../data/affiliateCatalog';
import { trackContactClick } from '../utils/tracking';

interface PrivacyPolicyPageProps {
  onNavigateHome: (sectionId?: string) => void;
  onOpenContact: () => void;
  onOpenReturnPolicy: () => void;
}

export function PrivacyPolicyPage({
  onNavigateHome,
  onOpenContact,
  onOpenReturnPolicy,
}: PrivacyPolicyPageProps) {
  return (
    <div className="bg-[#F8F8FA] min-h-[75vh] pb-16">
      {/* Breadcrumb */}
      <div className="bg-white border-b border-zinc-200/80">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-3 flex items-center gap-1.5 text-xs sm:text-sm text-zinc-600">
          <button
            type="button"
            onClick={() => onNavigateHome('top')}
            className="hover:text-[#C63012] transition-colors font-medium text-zinc-700 whitespace-nowrap"
          >
            Trang chủ
          </button>
          <ChevronRight className="w-3.5 h-3.5 shrink-0 text-zinc-600" aria-hidden="true" />
          <span className="text-zinc-900 font-medium truncate">Chính sách bảo mật</span>
        </div>
      </div>

      <div className="max-w-[920px] mx-auto px-4 sm:px-6 pt-7 sm:pt-10">
        <button
          type="button"
          onClick={() => onNavigateHome('top')}
          className="mb-5 inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-zinc-600 hover:text-[#C63012] transition-colors whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Quay lại trang chủ</span>
        </button>

        <article className="bg-white rounded-2xl border border-zinc-200/85 p-6 sm:p-10 text-zinc-700 leading-relaxed">
          <header className="pb-6 border-b border-zinc-200/80">
            <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#C63012] mb-2.5">
              <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Cam kết bảo vệ quyền riêng tư</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 tracking-tight leading-snug [text-wrap:balance]">
              Chính sách Bảo mật Thông tin – {SITE_CONFIG.brandName}
            </h1>
            <p className="mt-3 text-sm sm:text-base text-zinc-600">
              {SITE_CONFIG.brandName} tôn trọng quyền riêng tư của mọi khách truy cập. Tài liệu này
              giải thích rõ ràng cách website vận hành, những dữ liệu không bao giờ bị thu thập và
              quyền kiểm soát của bạn khi sử dụng dịch vụ.
            </p>
          </header>

          <div className="mt-7 space-y-7 text-[15px] sm:text-base">
            <section className="space-y-3">
              <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900">
                1. Không yêu cầu đăng nhập &amp; không thu thập thông tin thanh toán
              </h2>
              <p>
                Bạn có thể xem toàn bộ danh mục sản phẩm, giá bán, hình ảnh và mô tả trên{' '}
                <strong className="font-semibold text-zinc-900">{SITE_CONFIG.brandName}</strong>{' '}
                mà không cần đăng ký tài khoản hay cung cấp mật khẩu. Khi bấm{' '}
                <strong className="font-semibold text-zinc-900">Mua trên Shopee</strong>, bạn
                sẽ được chuyển trực tiếp sang trang đặt hàng chính thức của nhà bán để hoàn tất đơn
                hàng. Chúng tôi tuyệt đối không lưu trữ số thẻ ngân hàng, ví điện tử hay địa chỉ
                nhận hàng của bạn.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900">
                2. Thông tin khi bạn chủ động liên hệ tư vấn
              </h2>
              <p>
                Nếu bạn gọi điện thoại, nhắn tin qua Zalo hoặc gửi email trực tiếp cho shop để hỏi
                thêm về sản phẩm, chính sách vận chuyển hoặc hướng dẫn đổi trả, các thông tin bạn tự
                nguyện cung cấp (họ tên, số điện thoại, nội dung câu hỏi) chỉ được sử dụng cho mục
                đích duy nhất là phản hồi yêu cầu hỗ trợ của bạn.
              </p>
              <p>
                {SITE_CONFIG.brandName} cam kết không bán, không cho thuê và không chia sẻ thông tin
                liên hệ của khách hàng cho bất kỳ bên thứ ba nào ngoài trường hợp có yêu cầu hợp pháp
                từ cơ quan chức năng.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900">
                3. Cookie đo lường &amp; Liên kết đối tác bán lẻ
              </h2>
              <p>
                Để đánh giá hiệu quả nội dung và cải thiện tốc độ tải trang, website sử dụng công cụ
                đo lường chuẩn của Google (Google Tag / Google Ads conversion) nhằm ghi nhận lượt
                truy cập và lượt bấm mua ở dạng số liệu tổng hợp ẩn danh.
              </p>
              <p>
                Các liên kết sản phẩm dẫn sang trang đặt hàng của đối tác bán lẻ chính hãng. Khi bạn
                chuyển sang nền tảng đặt hàng của đối tác, chính sách bảo mật và cookie của đối tác
                đó sẽ được áp dụng cho phiên mua sắm của bạn. Bạn hoàn toàn có thể tắt hoặc xóa
                cookie bất cứ lúc nào trong phần cài đặt trình duyệt.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900">
                4. An toàn đường truyền &amp; Quyền của người dùng
              </h2>
              <p>
                Toàn bộ lưu lượng truy cập tới <strong className="font-semibold text-zinc-900">www.haobabanh.com</strong>{' '}
                đều được mã hóa chuẩn HTTPS (SSL/TLS) nhằm đảm bảo an toàn trong quá trình duyệt web.
                Nếu bạn từng gửi email hoặc tin nhắn tư vấn và muốn yêu cầu xóa lịch sử trao đổi,
                vui lòng liên hệ trực tiếp để shop xử lý ngay trong vòng 24 giờ làm việc.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900">
                5. Đơn vị chịu trách nhiệm &amp; Liên hệ bảo mật
              </h2>
              <dl className="divide-y divide-zinc-100 border border-zinc-200/80 rounded-xl overflow-hidden text-sm">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-3 px-4 py-3 bg-[#F8F8FA]">
                  <dt className="text-zinc-600 font-medium">Đơn vị quản lý</dt>
                  <dd className="sm:col-span-2 font-semibold text-zinc-900">
                    {SITE_CONFIG.brandName}
                  </dd>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-3 px-4 py-3 bg-white">
                  <dt className="text-zinc-600 font-medium">Số điện thoại / Zalo</dt>
                  <dd className="sm:col-span-2 font-semibold text-zinc-900 tabular-nums">
                    <a
                      href={CONTACT_INFO.phoneHref}
                      onClick={() =>
                        trackContactClick('phone', {
                          clickLocation: 'privacy_policy',
                          label: `Gọi ${CONTACT_INFO.phone}`,
                        })
                      }
                      className="hover:text-[#C63012]"
                    >
                      {CONTACT_INFO.phone}
                    </a>
                  </dd>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-3 px-4 py-3 bg-[#F8F8FA]">
                  <dt className="text-zinc-600 font-medium">Email</dt>
                  <dd className="sm:col-span-2 font-semibold text-zinc-900 break-all">
                    <a href={CONTACT_INFO.emailHref} className="hover:text-[#C63012]">
                      {CONTACT_INFO.email}
                    </a>
                  </dd>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-3 px-4 py-3 bg-white">
                  <dt className="text-zinc-600 font-medium">Địa chỉ</dt>
                  <dd className="sm:col-span-2 text-zinc-800">{CONTACT_INFO.address}</dd>
                </div>
              </dl>
            </section>
          </div>

          <div className="mt-9 pt-7 border-t border-zinc-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4 text-sm font-semibold">
              <a
                href="/chinh-sach-tra-hang-hoan-tien"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  onOpenReturnPolicy();
                }}
                className="text-zinc-800 hover:text-[#C63012] transition-colors"
              >
                Chính sách trả hàng &amp; hoàn tiền
              </a>
              <span aria-hidden="true" className="text-zinc-300">
                ·
              </span>
              <a
                href="/lien-he"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  onOpenContact();
                }}
                className="text-zinc-800 hover:text-[#C63012] transition-colors"
              >
                Trang liên hệ
              </a>
            </div>

            <button
              type="button"
              onClick={() => onNavigateHome('catalog')}
              className="min-h-[44px] px-6 py-2.5 bg-[#C93818] hover:bg-[#A82D12] text-white text-sm font-semibold rounded-xl transition-colors whitespace-nowrap"
            >
              Xem sản phẩm ưu đãi
            </button>
          </div>
        </article>
      </div>
    </div>
  );
}

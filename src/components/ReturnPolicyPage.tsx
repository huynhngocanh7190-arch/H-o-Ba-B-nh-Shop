import { ArrowLeft, ChevronRight, ExternalLink, ShieldCheck } from 'lucide-react';

interface ReturnPolicyPageProps {
  onNavigateHome: (sectionId?: string) => void;
}

const SHOPEE_HELP_URL =
  'https://help.shopee.vn/portal/4/article/79258-Tr%E1%BA%A3-h%C3%A0ng%2FHo%C3%A0n-ti%E1%BB%81n]-C%E1%BA%A9m-nang-Tr%E1%BA%A3-h%C3%A0ng-ho%C3%A0n-ti%E1%BB%81n';

export function ReturnPolicyPage({ onNavigateHome }: ReturnPolicyPageProps) {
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
          <span className="text-zinc-900 font-medium truncate">
            Chính sách trả hàng &amp; hoàn tiền Shopee
          </span>
        </div>
      </div>

      <div className="max-w-[920px] mx-auto px-4 sm:px-6 pt-7 sm:pt-10">
        <button
          type="button"
          onClick={() => onNavigateHome('catalog')}
          className="mb-5 inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-zinc-600 hover:text-[#EE4D2D] transition-colors whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Quay lại danh sách sản phẩm</span>
        </button>

        <article className="bg-white rounded-2xl border border-zinc-200/85 p-6 sm:p-10 text-zinc-700 leading-relaxed">
          {/* Header */}
          <header className="pb-6 border-b border-zinc-200/80">
            <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#EE4D2D] mb-2.5">
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Quyền lợi người mua chính hãng</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 tracking-tight leading-snug [text-wrap:balance]">
              Chính sách Trả hàng &amp; Hoàn tiền Shopee: Cẩm nang hướng dẫn chi tiết
            </h1>
            <p className="mt-3 text-sm sm:text-base text-zinc-600">
              Khi đặt mua sản phẩm thông qua Hào Ba Bánh Shop, mọi giao dịch đều được thực hiện trực
              tiếp tại gian hàng chính thức trên Shopee Việt Nam và được bảo vệ đầy đủ theo Cẩm nang
              Trả hàng &amp; Hoàn tiền của Shopee.
            </p>
          </header>

          {/* Body Content (~1,200 - 1,350 words) */}
          <div className="mt-7 space-y-7 text-[15px] sm:text-base">
            <section className="space-y-3">
              <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900">
                1. Thời hạn gửi yêu cầu Trả hàng và Hoàn tiền
              </h2>
              <p>
                Theo Cẩm nang Trả hàng/Hoàn tiền từ Shopee Việt Nam, người mua có thể gửi yêu cầu
                trực tiếp trên ứng dụng tính từ lúc đơn hàng cập nhật trạng thái{' '}
                <strong className="font-semibold text-zinc-900">Giao hàng thành công</strong>:
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong className="font-semibold text-zinc-900">
                    Trong vòng 15 ngày (đơn hàng thông thường):
                  </strong>{' '}
                  Áp dụng cho xe đạp, xe điện, công nghệ, gia dụng, phụ kiện và các ngành hàng phổ
                  biến trên Shopee Mall lẫn shop thường. Ngay cả khi đã bấm &ldquo;Đã nhận được
                  hàng&rdquo;, bạn vẫn gửi được yêu cầu nếu còn trong hạn 15 ngày.
                </li>
                <li>
                  <strong className="font-semibold text-zinc-900">
                    Trong vòng 24 giờ (thực phẩm tươi sống &amp; đông lạnh):
                  </strong>{' '}
                  Người mua cần kiểm tra ngay khi nhận bưu kiện và gửi yêu cầu trong 24 giờ đầu.
                </li>
              </ul>
              <p>
                Lưu ý: Shopee chưa hỗ trợ đổi hàng trực tiếp trên cùng một đơn. Nếu muốn đổi màu sắc
                hoặc kích thước khác, bạn cần hoàn tất thủ tục trả hàng lấy lại tiền rồi đặt đơn
                mới.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900">
                2. Các trường hợp được hỗ trợ Trả hàng/Hoàn tiền
              </h2>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong className="font-semibold text-zinc-900">
                    Chưa nhận được hàng hoặc thiếu hàng:
                  </strong>{' '}
                  Đơn báo đã giao nhưng chưa tới tay người nhận, hoặc bưu kiện thiếu số lượng, thiếu
                  phụ kiện so với đơn đặt.
                </li>
                <li>
                  <strong className="font-semibold text-zinc-900">
                    Hàng bể vỡ, hư hỏng hoặc lỗi kỹ thuật:
                  </strong>{' '}
                  Sản phẩm móp méo, nứt vỡ do vận chuyển hoặc không hoạt động ngay khi mở hộp.
                </li>
                <li>
                  <strong className="font-semibold text-zinc-900">
                    Giao sai mẫu hoặc khác mô tả:
                  </strong>{' '}
                  Nhầm phân loại màu sắc, kích cỡ, thông số kỹ thuật hoặc chất liệu khác biệt so với
                  trang giới thiệu của nhà bán.
                </li>
                <li>
                  <strong className="font-semibold text-zinc-900">
                    Trả hàng do đổi ý (Không còn nhu cầu):
                  </strong>{' '}
                  Áp dụng cho đơn hàng thuộc gian hàng tham gia chương trình &ldquo;Đổi ý 15
                  ngày&rdquo;. Sản phẩm hoàn trả phải còn nguyên vẹn 100%, nguyên hộp, tem niêm
                  phong, chưa qua sử dụng và đầy đủ phụ kiện, quà tặng, hóa đơn kèm theo. Không áp
                  dụng với thực phẩm, cây cảnh hoặc hàng dễ hư hỏng.
                </li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900">
                3. Quy tắc quay video mở hộp làm bằng chứng
              </h2>
              <p>
                Bằng chứng video và hình ảnh rõ nét giúp Shopee thẩm định nhanh yêu cầu của bạn:
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>Quay liền mạch trong một lần, không cắt ghép hoặc chỉnh sửa khung hình.</li>
                <li>
                  Quay rõ sáu mặt hộp hàng còn nguyên vẹn và cận cảnh{' '}
                  <strong className="font-semibold text-zinc-900">mã vận đơn</strong> trước khi rạch
                  băng keo.
                </li>
                <li>
                  Ghi hình đầy đủ quá trình kiểm đếm số lượng, thử nguồn và quay cận chi tiết lỗi,
                  vết hư hỏng hoặc điểm sai lệch.
                </li>
                <li>Chụp thêm ảnh rõ nét dưới ánh sáng tốt để đính kèm cùng đơn khiếu nại.</li>
              </ul>
              <p>
                Ngoài ra, đối với các đơn hàng thuộc chương trình{' '}
                <strong className="font-semibold text-zinc-900">Đồng kiểm Shopee</strong>, người mua
                được phép kiểm tra ngoại quan, số lượng và tình trạng niêm phong bên ngoài ngay khi
                nhận hàng từ bưu tá (chưa bóc seal hoặc sử dụng thử sản phẩm). Nếu phát hiện dấu
                hiệu bể vỡ, sai mẫu hoặc thiếu số lượng trong lúc đồng kiểm, bạn có quyền từ chối
                nhận hàng ngay tại chỗ mà không phát sinh thêm chi phí. Trong suốt thời gian chờ
                Shopee thẩm định yêu cầu trả hàng, hãy giữ nguyên toàn bộ hộp giấy, tem mác, phụ
                kiện và quà tặng kèm theo để đảm bảo yêu cầu hoàn trả được chấp thuận thuận lợi.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900">
                4. Quy trình 4 bước gửi yêu cầu trên Shopee
              </h2>
              <ol className="list-decimal pl-5 space-y-2">
                <li>
                  <strong className="font-semibold text-zinc-900">Mở đơn hàng:</strong> Vào ứng
                  dụng Shopee, chọn <em className="italic">Tôi</em> &rarr;{' '}
                  <em className="italic">Đơn Mua</em> &rarr; <em className="italic">Đã giao</em> và
                  mở đơn hàng cần khiếu nại.
                </li>
                <li>
                  <strong className="font-semibold text-zinc-900">Chọn Trả hàng/Hoàn tiền:</strong>{' '}
                  Nhấn nút <strong className="font-semibold text-zinc-900">Trả hàng/Hoàn tiền</strong>{' '}
                  và chọn tình huống phù hợp.
                </li>
                <li>
                  <strong className="font-semibold text-zinc-900">Điền thông tin &amp; bằng chứng:</strong>{' '}
                  Chọn sản phẩm, số lượng, lý do hoàn trả, tải video mở hộp cùng hình ảnh minh họa
                  và mô tả ngắn gọn.
                </li>
                <li>
                  <strong className="font-semibold text-zinc-900">Chờ xét duyệt:</strong> Shopee
                  hoặc Người bán phản hồi trong{' '}
                  <strong className="font-semibold text-zinc-900">3–5 ngày làm việc</strong> (không
                  tính Chủ Nhật và ngày lễ). Nếu đơn chuyển trạng thái &ldquo;Shopee đang xem
                  xét&rdquo;, hãy theo dõi thông báo để bổ sung bằng chứng kịp thời.
                </li>
              </ol>
              <p>
                Với một số đơn giá trị nhỏ hoặc lỗi xác thực rõ ràng, Shopee có thể áp dụng cơ chế{' '}
                <strong className="font-semibold text-zinc-900">
                  Hoàn tiền ngay không cần trả hàng
                </strong>
                . Tuy vậy, bạn vẫn nên giữ lại video mở hộp đến khi nhận đủ tiền hoàn.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900">
                5. Phương thức gửi trả hàng và cước phí vận chuyển
              </h2>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong className="font-semibold text-zinc-900">
                    Đơn vị vận chuyển lấy tận nơi (Miễn phí 100%):
                  </strong>{' '}
                  Bưu tá SPX, GHN hoặc Viettel Post đến nhận hàng theo lịch hẹn đã đăng ký, hoàn
                  toàn không mất phí chiều trả.
                </li>
                <li>
                  <strong className="font-semibold text-zinc-900">
                    Gửi tại bưu cục chỉ định (Miễn phí 100%):
                  </strong>{' '}
                  Mang gói hàng kèm mã trả hàng ra bưu cục gần nhất theo hướng dẫn trên ứng dụng.
                </li>
                <li>
                  <strong className="font-semibold text-zinc-900">
                    Tự sắp xếp vận chuyển ngoài:
                  </strong>{' '}
                  Người mua trả cước trước, nhập mã vận đơn lên hệ thống và được Shopee xem xét hoàn
                  lại phí theo quy định khi giao trả thành công.
                </li>
              </ul>
              <p>
                Hãy đóng gói chắc chắn bằng thùng carton hoặc xốp chống sốc và ghi rõ mã trả hàng
                bên ngoài để tránh thất lạc hay hư hại khi vận chuyển ngược về kho shop.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900">
                6. Thời gian nhận lại tiền hoàn
              </h2>
              <p>
                Sau khi yêu cầu được duyệt hoặc hàng trả về đạt kiểm tra, tiền được hoàn tự động
                theo phương thức thanh toán ban đầu:
              </p>

              <div className="overflow-x-auto border border-zinc-200/80 rounded-xl">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="bg-[#F8F8FA] text-zinc-900 border-b border-zinc-200/80">
                      <th className="py-3 px-4 font-semibold">Phương thức thanh toán</th>
                      <th className="py-3 px-4 font-semibold">Nơi nhận tiền</th>
                      <th className="py-3 px-4 font-semibold">Thời gian dự kiến</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 tabular-nums">
                    <tr className="bg-white">
                      <td className="py-3 px-4 font-medium text-zinc-900">Ví ShopeePay</td>
                      <td className="py-3 px-4">Ví ShopeePay</td>
                      <td className="py-3 px-4 font-semibold text-[#EE4D2D]">Trong vòng 24 giờ</td>
                    </tr>
                    <tr className="bg-[#F8F8FA]/60">
                      <td className="py-3 px-4 font-medium text-zinc-900">SPayLater</td>
                      <td className="py-3 px-4">Hạn mức SPayLater</td>
                      <td className="py-3 px-4 font-semibold text-[#EE4D2D]">Trong vòng 24 giờ</td>
                    </tr>
                    <tr className="bg-white">
                      <td className="py-3 px-4 font-medium text-zinc-900">
                        COD / Tài khoản ngân hàng
                      </td>
                      <td className="py-3 px-4">Tài khoản ngân hàng hoặc Ví ShopeePay</td>
                      <td className="py-3 px-4">2 – 7 ngày làm việc</td>
                    </tr>
                    <tr className="bg-[#F8F8FA]/60">
                      <td className="py-3 px-4 font-medium text-zinc-900">
                        Thẻ Tín dụng / Ghi nợ / Apple Pay
                      </td>
                      <td className="py-3 px-4">Thẻ thanh toán ban đầu</td>
                      <td className="py-3 px-4">7 – 14 ngày làm việc</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900">
                7. Cam kết minh bạch từ Hào Ba Bánh Shop
              </h2>
              <p>
                Hào Ba Bánh Shop là kênh tổng hợp deal chính hãng từ Shopee Mall và các gian hàng uy
                tín, không nâng giá và không thu phí trung gian. Mọi quyền lợi thanh toán, vận
                chuyển, bảo hành, trả hàng và hoàn tiền đều được hệ thống Shopee Việt Nam bảo lãnh
                trực tiếp. Để xem chi tiết từng điều khoản mới nhất, bạn có thể mở tài liệu gốc tại
                Trung tâm Hỗ trợ Shopee hoặc liên hệ Chăm sóc Khách hàng 24/7 trên ứng dụng.
              </p>
            </section>
          </div>

          {/* Footer CTA Box */}
          <div className="mt-9 pt-7 border-t border-zinc-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <a
              href={SHOPEE_HELP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-800 hover:text-[#EE4D2D] transition-colors"
            >
              <span>Xem bài viết gốc tại Trung tâm Hỗ trợ Shopee</span>
              <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>

            <button
              type="button"
              onClick={() => onNavigateHome('catalog')}
              className="min-h-[44px] px-6 py-2.5 bg-[#EE4D2D] hover:bg-[#D73211] text-white text-sm font-semibold rounded-xl transition-colors whitespace-nowrap"
            >
              Xem sản phẩm ưu đãi hôm nay
            </button>
          </div>
        </article>
      </div>
    </div>
  );
}

import { FormEvent, useState } from 'react';
import { ArrowUpRight, FileSpreadsheet, X } from 'lucide-react';
import { SITE_CONFIG, SOCIAL_LINKS } from '../data/affiliateCatalog';

interface FooterProps {
  configuredSheetUrl: string;
  isLiveExternalSheet: boolean;
  onApplySheetUrl: (url: string) => void;
  onResetSheetUrl: () => void;
}

export function Footer({
  configuredSheetUrl,
  isLiveExternalSheet,
  onApplySheetUrl,
  onResetSheetUrl,
}: FooterProps) {
  const currentYear = new Date().getFullYear();
  const [modalOpen, setModalOpen] = useState(false);
  const [draftUrl, setDraftUrl] = useState(configuredSheetUrl);

  const openModal = () => {
    setDraftUrl(configuredSheetUrl);
    setModalOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onApplySheetUrl(draftUrl);
    setModalOpen(false);
  };

  return (
    <footer className="bg-white py-10 sm:py-12">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-8 pb-8 border-b border-zinc-200/80">
          <div className="max-w-lg">
            <a
              href="#top"
              className="font-display text-lg font-bold tracking-tight text-zinc-900"
            >
              {SITE_CONFIG.brandName}
            </a>
            <p className="mt-2.5 text-sm text-zinc-700 font-medium">
              {SITE_CONFIG.footerDisclaimer}
            </p>
            <p className="mt-1 text-xs sm:text-sm text-zinc-500">
              {SITE_CONFIG.footerPrivacyNote}
            </p>
          </div>

          <div className="flex flex-col items-start md:items-end gap-4">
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

            <button
              type="button"
              onClick={openModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200/80 rounded-lg transition-colors whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#EE4D2D]" aria-hidden="true" />
              <span>
                {isLiveExternalSheet
                  ? 'Đổi nguồn Google Sheets'
                  : 'Kết nối Google Sheets trực tuyến'}
              </span>
            </button>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-zinc-500">
          <span>
            © {currentYear} {SITE_CONFIG.brandName}. Tất cả liên kết mua hàng chuyển trực tiếp tới Shopee.
          </span>
          <span>Giá và tồn kho có thể thay đổi theo chương trình khuyến mãi của Shopee.</span>
        </div>
      </div>

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sheet-modal-title"
          className="fixed inset-0 z-50 bg-zinc-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="w-full max-w-lg bg-white rounded-2xl border border-zinc-200 shadow-xl p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="sheet-modal-title"
                  className="font-display text-lg font-bold text-zinc-900"
                >
                  Kết nối Google Sheets xuất bản lên web
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-zinc-600 leading-relaxed">
                  Dán link Google Sheets đã chọn{' '}
                  <strong className="font-semibold text-zinc-800">
                    Tệp → Chia sẻ → Xuất bản lên web
                  </strong>{' '}
                  (định dạng CSV hoặc Trang web) để website tự động đồng bộ sản phẩm mỗi 5 phút.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Đóng hộp thoại"
                className="p-1.5 text-zinc-400 hover:text-zinc-700 rounded-lg"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="sheet-url-input"
                  className="block text-xs font-semibold text-zinc-700 mb-1.5"
                >
                  Đường dẫn Google Sheets
                </label>
                <input
                  id="sheet-url-input"
                  type="url"
                  value={draftUrl}
                  onChange={(e) => setDraftUrl(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/e/.../pub?output=csv"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F7F7F8] border border-zinc-300 rounded-xl text-zinc-900 placeholder:text-zinc-400 focus:bg-white focus:border-[#EE4D2D] focus:outline-none"
                />
                <p className="mt-2 text-xs text-zinc-500">
                  Mẹo triển khai tĩnh: Bạn cũng có thể dán cố định đường dẫn này vào biến{' '}
                  <code className="px-1 py-0.5 bg-zinc-100 rounded text-zinc-800">
                    PUBLISHED_SHEET_CSV_URL
                  </code>{' '}
                  trong file{' '}
                  <code className="px-1 py-0.5 bg-zinc-100 rounded text-zinc-800">
                    src/data/affiliateCatalog.ts
                  </code>{' '}
                  để áp dụng cho mọi người truy cập.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                {isLiveExternalSheet && (
                  <button
                    type="button"
                    onClick={() => {
                      onResetSheetUrl();
                      setModalOpen(false);
                    }}
                    className="px-4 py-2.5 text-xs sm:text-sm font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-xl transition-colors mr-auto"
                  >
                    Khôi phục file mặc định
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 text-xs sm:text-sm font-medium text-zinc-700 hover:bg-zinc-100 rounded-xl transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#EE4D2D] hover:bg-[#D73211] rounded-xl transition-colors"
                >
                  Áp dụng nguồn dữ liệu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </footer>
  );
}

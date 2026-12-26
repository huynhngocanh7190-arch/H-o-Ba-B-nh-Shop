import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Copy,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { CONTACT_INFO, SITE_CONFIG } from '../data/affiliateCatalog';
import { trackContactClick } from '../utils/tracking';

interface ContactPageProps {
  onNavigateHome: (sectionId?: string) => void;
  onOpenReturnPolicy: () => void;
}

const INQUIRY_TOPICS = [
  'Tư vấn sản phẩm & cấu hình xe',
  'Hỏi giá ưu đãi / Link mua chính hãng',
  'Hỗ trợ bảo hành & đổi trả 15 ngày',
  'Hợp tác & góp ý khác',
];

export function ContactPage({ onNavigateHome, onOpenReturnPolicy }: ContactPageProps) {
  const [name, setName] = useState('');
  const [senderContact, setSenderContact] = useState('');
  const [topic, setTopic] = useState(INQUIRY_TOPICS[0]);
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState('');
  const [actionStatus, setActionStatus] = useState<'idle' | 'email' | 'zalo'>('idle');
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const handleCopy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      window.setTimeout(() => {
        setCopiedField((prev) => (prev === label ? null : prev));
      }, 2000);
    } catch {
      // Ignore clipboard permission errors silently
    }
  };

  const buildMessageBody = () => {
    const cleanName = name.trim();
    const cleanContact = senderContact.trim();
    const cleanMsg = message.trim();
    return [
      `Chủ đề: ${topic}`,
      `Người gửi: ${cleanName}`,
      `SĐT / Email liên hệ lại: ${cleanContact}`,
      '',
      'Nội dung:',
      cleanMsg,
    ].join('\n');
  };

  const validateForm = (): boolean => {
    if (!name.trim()) {
      setFormError('Vui lòng nhập họ tên của bạn.');
      return false;
    }
    if (!senderContact.trim()) {
      setFormError('Vui lòng nhập số điện thoại hoặc email để shop phản hồi.');
      return false;
    }
    if (!message.trim()) {
      setFormError('Vui lòng nhập nội dung cần hỗ trợ.');
      return false;
    }
    setFormError('');
    return true;
  };

  const handleSendEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    const subject = `[${SITE_CONFIG.brandName}] ${topic} - ${name.trim()}`;
    const body = buildMessageBody();
    const mailtoUrl = `mailto:${CONTACT_INFO.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.location.href = mailtoUrl;
    setActionStatus('email');
  };

  const handleSendViaZalo = async () => {
    if (!validateForm()) return;
    trackContactClick('zalo', {
      clickLocation: 'contact_form',
      label: `Form Zalo: ${topic}`,
    });
    try {
      await navigator.clipboard.writeText(buildMessageBody());
    } catch {
      // Ignore clipboard failure if blocked by browser
    }
    setActionStatus('zalo');
    window.location.assign(CONTACT_INFO.zaloHref);
  };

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
          <span className="text-zinc-900 font-medium truncate">Liên hệ</span>
        </div>
      </div>

      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-7 sm:pt-10">
        <button
          type="button"
          onClick={() => onNavigateHome('top')}
          className="mb-5 inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-zinc-600 hover:text-[#EE4D2D] transition-colors whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Quay lại trang chủ</span>
        </button>

        {/* Page Title Block */}
        <header className="mb-8 max-w-2xl">
          <p className="text-xs sm:text-sm font-semibold text-[#EE4D2D] mb-2">
            Hỗ trợ khách hàng trực tiếp
          </p>
          <h1 className="font-display text-2xl sm:text-4xl font-bold text-zinc-900 tracking-tight leading-tight [text-wrap:balance]">
            Liên hệ {SITE_CONFIG.brandName}
          </h1>
          <p className="mt-3 text-sm sm:text-base text-zinc-600 leading-relaxed">
            Cần tư vấn chọn mẫu xe điện, đồ gia dụng, kiểm tra link mua hàng chính hãng hoặc hướng
            dẫn trả hàng hoàn tiền 15 ngày? Bạn có thể gọi điện, nhắn Zalo hoặc gửi email trực tiếp
            theo thông tin bên dưới.
          </p>
        </header>

        {/* Two-column Balanced Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left Column: Direct Contact Details */}
          <section
            aria-label="Thông tin liên hệ trực tiếp"
            className="lg:col-span-5 bg-white rounded-2xl border border-zinc-200/85 p-6 sm:p-7"
          >
            <h2 className="font-display text-lg font-bold text-zinc-900 pb-4 border-b border-zinc-100">
              Thông tin liên hệ
            </h2>

            <dl className="divide-y divide-zinc-100 text-sm">
              <div className="py-4 flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <Phone className="w-4 h-4 text-[#EE4D2D] shrink-0 mt-1" aria-hidden="true" />
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-zinc-500">Số điện thoại</dt>
                    <dd className="mt-0.5 font-semibold text-zinc-900 tabular-nums">
                      <a
                        href={CONTACT_INFO.phoneHref}
                        onClick={() =>
                          trackContactClick('phone', {
                            clickLocation: 'contact_info',
                            label: `Gọi ${CONTACT_INFO.phone}`,
                          })
                        }
                        className="hover:text-[#EE4D2D] transition-colors"
                      >
                        {CONTACT_INFO.phone}
                      </a>
                    </dd>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('phone', CONTACT_INFO.phone)}
                  aria-label="Sao chép số điện thoại"
                  className="shrink-0 inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-[#EE4D2D] px-2.5 py-1.5 rounded-lg border border-zinc-200/80 transition-colors"
                >
                  {copiedField === 'phone' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#EE4D2D]" aria-hidden="true" />
                      <span className="text-[#EE4D2D]">Đã chép</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Sao chép</span>
                    </>
                  )}
                </button>
              </div>

              <div className="py-4 flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <MessageCircle
                    className="w-4 h-4 text-[#EE4D2D] shrink-0 mt-1"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-zinc-500">Zalo tư vấn nhanh</dt>
                    <dd className="mt-0.5 font-semibold text-zinc-900 tabular-nums">
                      <a
                        href={CONTACT_INFO.zaloHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          trackContactClick('zalo', {
                            clickLocation: 'contact_info',
                            label: `Zalo ${CONTACT_INFO.zalo}`,
                          })
                        }
                        className="hover:text-[#EE4D2D] transition-colors inline-flex items-center gap-1"
                      >
                        <span>{CONTACT_INFO.zalo}</span>
                        <ExternalLink className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
                      </a>
                    </dd>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('zalo', CONTACT_INFO.zalo)}
                  aria-label="Sao chép số Zalo"
                  className="shrink-0 inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-[#EE4D2D] px-2.5 py-1.5 rounded-lg border border-zinc-200/80 transition-colors"
                >
                  {copiedField === 'zalo' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#EE4D2D]" aria-hidden="true" />
                      <span className="text-[#EE4D2D]">Đã chép</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Sao chép</span>
                    </>
                  )}
                </button>
              </div>

              <div className="py-4 flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <Mail className="w-4 h-4 text-[#EE4D2D] shrink-0 mt-1" aria-hidden="true" />
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-zinc-500">Email</dt>
                    <dd className="mt-0.5 font-semibold text-zinc-900 break-all">
                      <a
                        href={CONTACT_INFO.emailHref}
                        className="hover:text-[#EE4D2D] transition-colors"
                      >
                        {CONTACT_INFO.email}
                      </a>
                    </dd>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('email', CONTACT_INFO.email)}
                  aria-label="Sao chép địa chỉ email"
                  className="shrink-0 inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-[#EE4D2D] px-2.5 py-1.5 rounded-lg border border-zinc-200/80 transition-colors"
                >
                  {copiedField === 'email' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#EE4D2D]" aria-hidden="true" />
                      <span className="text-[#EE4D2D]">Đã chép</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Sao chép</span>
                    </>
                  )}
                </button>
              </div>

              <div className="py-4 flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#EE4D2D] shrink-0 mt-1" aria-hidden="true" />
                <div className="min-w-0">
                  <dt className="text-xs font-medium text-zinc-500">Địa chỉ</dt>
                  <dd className="mt-0.5 font-medium text-zinc-900 leading-relaxed">
                    {CONTACT_INFO.address}
                  </dd>
                  <a
                    href={CONTACT_INFO.mapsHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#EE4D2D] hover:underline"
                  >
                    <span>Xem chỉ đường Google Maps</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </dl>

            <div className="pt-4 border-t border-zinc-100 text-xs text-zinc-500 flex items-center justify-between gap-2">
              <span>Giờ phản hồi</span>
              <span className="font-medium text-zinc-800 tabular-nums">
                {CONTACT_INFO.workingHours}
              </span>
            </div>

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <a
                href={CONTACT_INFO.zaloHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  trackContactClick('zalo', {
                    clickLocation: 'contact_cta',
                    label: 'Nhắn Zalo ngay',
                  })
                }
                className="min-h-[44px] px-4 py-2.5 bg-[#EE4D2D] hover:bg-[#D73211] text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Nhắn Zalo ngay</span>
              </a>
              <a
                href={CONTACT_INFO.phoneHref}
                onClick={() =>
                  trackContactClick('phone', {
                    clickLocation: 'contact_cta',
                    label: `Gọi ${CONTACT_INFO.phone}`,
                  })
                }
                className="min-h-[44px] px-4 py-2.5 bg-zinc-100 hover:bg-zinc-200/80 text-zinc-900 text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap tabular-nums"
              >
                <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Gọi {CONTACT_INFO.phone}</span>
              </a>
            </div>
          </section>

          {/* Right Column: Interactive Quick Inquiry Composer */}
          <section
            aria-label="Gửi tin nhắn liên hệ"
            className="lg:col-span-7 bg-white rounded-2xl border border-zinc-200/85 p-6 sm:p-8"
          >
            <h2 className="font-display text-lg font-bold text-zinc-900 pb-4 border-b border-zinc-100">
              Gửi yêu cầu hỗ trợ nhanh
            </h2>

            <form onSubmit={handleSendEmail} className="mt-5 space-y-4" noValidate>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="contact-name"
                    className="block text-xs font-semibold text-zinc-700 mb-1.5"
                  >
                    Họ và tên
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ví dụ: Nguyễn Văn A"
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm text-zinc-900 bg-[#F8F8FA] border border-zinc-200 rounded-xl focus:outline-none focus:border-[#EE4D2D] focus:bg-white transition-colors"
                  />
                </div>
                <div>
                  <label
                    htmlFor="contact-sender"
                    className="block text-xs font-semibold text-zinc-700 mb-1.5"
                  >
                    Số điện thoại hoặc Email
                  </label>
                  <input
                    id="contact-sender"
                    type="text"
                    value={senderContact}
                    onChange={(e) => setSenderContact(e.target.value)}
                    placeholder="Ví dụ: 09xx xxx xxx"
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm text-zinc-900 bg-[#F8F8FA] border border-zinc-200 rounded-xl focus:outline-none focus:border-[#EE4D2D] focus:bg-white transition-colors"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="contact-topic"
                  className="block text-xs font-semibold text-zinc-700 mb-1.5"
                >
                  Chủ đề cần hỗ trợ
                </label>
                <select
                  id="contact-topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm text-zinc-900 bg-[#F8F8FA] border border-zinc-200 rounded-xl focus:outline-none focus:border-[#EE4D2D] focus:bg-white transition-colors"
                >
                  {INQUIRY_TOPICS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="contact-message"
                  className="block text-xs font-semibold text-zinc-700 mb-1.5"
                >
                  Nội dung tin nhắn
                </label>
                <textarea
                  id="contact-message"
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Nhập tên sản phẩm bạn quan tâm hoặc câu hỏi cần giải đáp..."
                  className="w-full px-3.5 py-2.5 text-sm text-zinc-900 bg-[#F8F8FA] border border-zinc-200 rounded-xl focus:outline-none focus:border-[#EE4D2D] focus:bg-white transition-colors resize-y"
                />
              </div>

              {formError && (
                <p role="alert" className="text-xs sm:text-sm font-medium text-[#B91C1C]">
                  {formError}
                </p>
              )}

              {actionStatus === 'email' && (
                <p className="text-xs sm:text-sm font-medium text-zinc-700 bg-[#F8F8FA] border border-zinc-200/80 rounded-xl px-4 py-3">
                  Đã tạo thư gửi tới <strong className="text-zinc-900">{CONTACT_INFO.email}</strong>.
                  Nếu ứng dụng mail chưa tự mở, bạn có thể bấm nút Zalo hoặc sao chép địa chỉ email bên
                  trái.
                </p>
              )}

              {actionStatus === 'zalo' && (
                <p className="text-xs sm:text-sm font-medium text-zinc-700 bg-[#F8F8FA] border border-zinc-200/80 rounded-xl px-4 py-3">
                  Đã sao chép nội dung tin nhắn và mở Zalo <strong className="text-zinc-900">{CONTACT_INFO.zalo}</strong> — bạn chỉ cần dán để gửi ngay.
                </p>
              )}

              <div className="pt-2 flex flex-col sm:flex-row gap-3">
                <button
                  type="submit"
                  className="flex-1 min-h-[46px] px-5 py-2.5 bg-[#EE4D2D] hover:bg-[#D73211] text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Gửi qua Email</span>
                </button>
                <button
                  type="button"
                  onClick={handleSendViaZalo}
                  className="min-h-[46px] px-5 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Sao chép &amp; Mở Zalo</span>
                </button>
              </div>
            </form>

            <div className="mt-7 pt-5 border-t border-zinc-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm text-zinc-600">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#EE4D2D] shrink-0" aria-hidden="true" />
                <span>Đơn đặt hàng qua liên kết chính hãng được bảo vệ trả hàng &amp; hoàn tiền 15 ngày.</span>
              </div>
              <a
                href="/chinh-sach-tra-hang-hoan-tien"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  onOpenReturnPolicy();
                }}
                className="font-semibold text-[#EE4D2D] hover:underline whitespace-nowrap shrink-0"
              >
                Xem chính sách hoàn tiền
              </a>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

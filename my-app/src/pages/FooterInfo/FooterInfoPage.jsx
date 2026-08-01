import { useEffect, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Header from '../../components/Header/Header';
import Footer from '../../components/Footer/Footer';
import { useTranslation } from '../../hooks/useTranslation';
import './FooterInfoPage.css';

const PAGE_CONTENT = {
    vi: {
        privacy: {
            eyebrow: 'HỖ TRỢ KHÁCH HÀNG',
            title: 'Chính sách bảo mật',
            intro:
                'Elly Beauty tôn trọng quyền riêng tư và chỉ sử dụng thông tin khách hàng cho các mục đích phục vụ mua sắm, thanh toán, giao hàng và chăm sóc khách hàng.',
            sections: [
                {
                    title: '1. Thông tin được thu thập',
                    paragraphs: [
                        'Thông tin tài khoản như họ tên, email, số điện thoại và mật khẩu đã được mã hóa.',
                        'Thông tin giao hàng, lịch sử đơn hàng, sản phẩm đã xem, mã giảm giá đã lưu và dữ liệu cần thiết để xử lý thanh toán.',
                    ],
                },
                {
                    title: '2. Mục đích sử dụng',
                    paragraphs: [
                        'Xác thực tài khoản, tạo và theo dõi đơn hàng, tính phí giao hàng, xử lý thanh toán và hỗ trợ sau bán hàng.',
                        'Gửi thông báo ưu đãi chỉ khi khách hàng chủ động đăng ký tại Footer. Khách hàng có thể yêu cầu ngừng nhận bất cứ lúc nào.',
                    ],
                },
                {
                    title: '3. Bảo vệ và chia sẻ dữ liệu',
                    paragraphs: [
                        'Elly Beauty áp dụng các biện pháp kỹ thuật phù hợp để hạn chế truy cập trái phép. Dữ liệu chỉ được chia sẻ với đơn vị vận chuyển hoặc cổng thanh toán trong phạm vi cần thiết để hoàn thành giao dịch.',
                        'Elly Beauty không bán thông tin cá nhân của khách hàng cho bên thứ ba.',
                    ],
                },
                {
                    title: '4. Quyền của khách hàng',
                    paragraphs: [
                        'Khách hàng có thể cập nhật thông tin tài khoản, đổi mật khẩu hoặc liên hệ Elly Beauty để yêu cầu kiểm tra, chỉnh sửa hay xóa dữ liệu phù hợp với quy định áp dụng.',
                    ],
                },
            ],
        },
        return: {
            eyebrow: 'HỖ TRỢ KHÁCH HÀNG',
            title: 'Chính sách đổi trả',
            intro:
                'Elly Beauty hỗ trợ đổi trả sản phẩm khi giao sai, thiếu, hư hỏng hoặc có lỗi được xác nhận, nhằm bảo đảm quyền lợi mua sắm của khách hàng.',
            sections: [
                {
                    title: '1. Thời hạn yêu cầu',
                    paragraphs: [
                        'Khách hàng nên thông báo trong vòng 48 giờ kể từ khi nhận hàng nếu đơn hàng bị giao sai, thiếu hoặc hư hỏng.',
                        'Yêu cầu đổi trả thông thường được tiếp nhận trong vòng 7 ngày kể từ ngày nhận hàng.',
                    ],
                },
                {
                    title: '2. Điều kiện đổi trả',
                    paragraphs: [
                        'Sản phẩm còn nguyên bao bì, tem niêm phong, quà tặng và phụ kiện đi kèm; chưa qua sử dụng và không bị tác động bởi khách hàng.',
                        'Đối với hàng hư hỏng hoặc giao sai, vui lòng cung cấp ảnh hoặc video mở kiện hàng để Elly Beauty kiểm tra nhanh hơn.',
                    ],
                },
                {
                    title: '3. Trường hợp không hỗ trợ',
                    paragraphs: [
                        'Mỹ phẩm đã mở nắp, đã sử dụng, sản phẩm bị hư hỏng do bảo quản sai hoặc sản phẩm thuộc chương trình thanh lý có thông báo không đổi trả.',
                    ],
                },
                {
                    title: '4. Quy trình xử lý',
                    paragraphs: [
                        'Liên hệ hotline hoặc email, cung cấp mã đơn hàng và bằng chứng liên quan. Sau khi xác minh, Elly Beauty sẽ hướng dẫn gửi lại sản phẩm, đổi sản phẩm hoặc hoàn tiền theo phương thức phù hợp.',
                    ],
                },
            ],
        },
        payment: {
            eyebrow: 'THANH TOÁN AN TOÀN',
            title: 'Chính sách thanh toán',
            intro:
                'Website hiện hỗ trợ ba phương thức thanh toán phù hợp với hệ thống đang triển khai: QR ngân hàng, VNPAY và thanh toán khi nhận hàng.',
            sections: [
                {
                    id: 'bank',
                    title: 'QR ngân hàng',
                    badge: 'BANK QR',
                    paragraphs: [
                        'Sau khi tạo đơn, hệ thống hiển thị mã QR, số tiền và nội dung chuyển khoản tương ứng. Khách hàng cần chuyển đúng số tiền và nội dung để hệ thống đối chiếu.',
                        'Đơn chỉ được ghi nhận đã thanh toán sau khi giao dịch được xác nhận. Không gửi mật khẩu, mã OTP hoặc thông tin đăng nhập ngân hàng cho bất kỳ ai.',
                    ],
                },
                {
                    id: 'vnpay',
                    title: 'Thanh toán VNPAY',
                    badge: 'VNPAY',
                    paragraphs: [
                        'Khách hàng được chuyển đến cổng VNPAY để chọn ngân hàng và hoàn tất giao dịch. Elly Beauty không lưu số thẻ, mật khẩu hay OTP của khách hàng.',
                        'Nếu giao dịch bị hủy hoặc thất bại, trạng thái đơn vẫn chưa thanh toán và khách hàng có thể thực hiện lại theo hướng dẫn trên trang thanh toán.',
                    ],
                },
                {
                    id: 'cod',
                    title: 'Thanh toán khi nhận hàng',
                    badge: 'COD',
                    paragraphs: [
                        'Khách hàng thanh toán cho đơn vị giao hàng khi nhận sản phẩm. Vui lòng chuẩn bị đúng số tiền và kiểm tra tình trạng kiện hàng trước khi xác nhận nhận hàng.',
                    ],
                },
                {
                    title: 'Bảo mật và đối soát',
                    paragraphs: [
                        'Mọi trạng thái thanh toán được Laravel kiểm tra lại trước khi tạo hoặc cập nhật đơn hàng. Khi có sai lệch, vui lòng cung cấp mã đơn hàng và mã giao dịch để được hỗ trợ.',
                    ],
                },
            ],
        },
        stores: {
            eyebrow: 'ELLY BEAUTY',
            title: 'Hệ thống cửa hàng',
            intro:
                'Thông tin địa điểm liên hệ và nhận hỗ trợ trực tiếp của Elly Beauty.',
            sections: [],
        },
    },
    en: {
        privacy: {
            eyebrow: 'CUSTOMER SUPPORT',
            title: 'Privacy Policy',
            intro:
                'Elly Beauty respects customer privacy and uses personal information only for shopping, payment, delivery and customer-care purposes.',
            sections: [
                {
                    title: '1. Information we collect',
                    paragraphs: [
                        'Account details such as name, email, phone number and securely protected password data.',
                        'Delivery details, order history, viewed products, saved vouchers and information required to process payments.',
                    ],
                },
                {
                    title: '2. How information is used',
                    paragraphs: [
                        'To authenticate accounts, process orders, calculate shipping, manage payments and provide after-sales support.',
                        'Promotional messages are sent only after the customer actively subscribes through the Footer.',
                    ],
                },
                {
                    title: '3. Data protection and sharing',
                    paragraphs: [
                        'Information is shared with delivery or payment providers only when required to complete a transaction. Elly Beauty does not sell customer data.',
                    ],
                },
                {
                    title: '4. Customer rights',
                    paragraphs: [
                        'Customers may update account information or contact Elly Beauty to request appropriate access, correction or deletion of their data.',
                    ],
                },
            ],
        },
        return: {
            eyebrow: 'CUSTOMER SUPPORT',
            title: 'Return Policy',
            intro:
                'Elly Beauty supports returns for incorrect, missing, damaged or verified defective products.',
            sections: [
                {
                    title: '1. Request period',
                    paragraphs: [
                        'Report incorrect, missing or damaged deliveries within 48 hours. Standard return requests should be submitted within 7 days of receipt.',
                    ],
                },
                {
                    title: '2. Return conditions',
                    paragraphs: [
                        'Products must remain unused, sealed and complete with packaging, gifts and accessories. Photos or an unboxing video may be requested.',
                    ],
                },
                {
                    title: '3. Non-returnable products',
                    paragraphs: [
                        'Opened or used cosmetics, products damaged by improper storage and clearance products marked as non-returnable are excluded.',
                    ],
                },
                {
                    title: '4. Process',
                    paragraphs: [
                        'Contact Elly Beauty with the order code and supporting evidence. After verification, we will provide return, replacement or refund instructions.',
                    ],
                },
            ],
        },
        payment: {
            eyebrow: 'SECURE PAYMENT',
            title: 'Payment Policy',
            intro:
                'The website currently supports bank QR, VNPAY and cash on delivery, matching the implemented checkout system.',
            sections: [
                {
                    id: 'bank',
                    title: 'Bank QR',
                    badge: 'BANK QR',
                    paragraphs: [
                        'The system displays the QR code, amount and transfer description for each order. Payment is confirmed only after successful reconciliation.',
                    ],
                },
                {
                    id: 'vnpay',
                    title: 'VNPAY',
                    badge: 'VNPAY',
                    paragraphs: [
                        'Customers are redirected to VNPAY to complete payment. Elly Beauty does not store card passwords or OTP codes.',
                    ],
                },
                {
                    id: 'cod',
                    title: 'Cash on delivery',
                    badge: 'COD',
                    paragraphs: [
                        'Customers pay the delivery partner when receiving the order and should inspect the parcel condition before acceptance.',
                    ],
                },
                {
                    title: 'Security and reconciliation',
                    paragraphs: [
                        'Laravel verifies totals and payment status before creating or updating an order. Contact support with the order and transaction codes if a mismatch occurs.',
                    ],
                },
            ],
        },
        stores: {
            eyebrow: 'ELLY BEAUTY',
            title: 'Store System',
            intro:
                'Contact and in-person support location for Elly Beauty.',
            sections: [],
        },
    },
};

function FooterInfoPage({ pageType }) {
    const { language } = useTranslation();
    const location = useLocation();

    const locale = language === 'en' ? 'en' : 'vi';
    const page = PAGE_CONTENT[locale][pageType] || PAGE_CONTENT[locale].privacy;

    const storeAddress =
        import.meta.env.VITE_STORE_ADDRESS ||
        '1168 Lê Văn Lương, Nhà Bè, TP. Hồ Chí Minh';
    const hotline = import.meta.env.VITE_HOTLINE || '0352048502';
    const contactEmail =
        import.meta.env.VITE_CONTACT_EMAIL ||
        'tronnguyen2305@gmail.com';
    const storeHours =
        import.meta.env.VITE_STORE_HOURS ||
        (locale === 'en'
            ? '08:00 - 21:00, Monday - Sunday'
            : '08:00 - 21:00, Thứ Hai - Chủ Nhật');

    const mapUrl = useMemo(
        () =>
            `https://www.openstreetmap.org/search?query=${encodeURIComponent(
                storeAddress
            )}`,
        [storeAddress]
    );

    useEffect(() => {
        if (!location.hash) {
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
        }

        const timer = window.setTimeout(() => {
            const target = document.querySelector(location.hash);
            target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);

        return () => window.clearTimeout(timer);
    }, [location.hash, pageType]);

    return (
        <div className="footer-info-page">
            <Header />

            <main className="footer-info-main">
                <div className="footer-info-breadcrumb">
                    <Link to="/">{locale === 'en' ? 'Home' : 'Trang chủ'}</Link>
                    <span>/</span>
                    <span>{page.title}</span>
                </div>

                <section className="footer-info-hero">
                    <span>{page.eyebrow}</span>
                    <h1>{page.title}</h1>
                    <p>{page.intro}</p>
                </section>

                {pageType === 'stores' ? (
                    <section className="store-detail-grid">
                        <article className="store-detail-card">
                            <div className="store-detail-icon">📍</div>
                            <div>
                                <span className="store-label">
                                    {locale === 'en'
                                        ? 'Main store'
                                        : 'Cửa hàng chính'}
                                </span>
                                <h2>Elly Beauty</h2>
                                <p>{storeAddress}</p>
                            </div>
                        </article>

                        <article className="store-detail-card">
                            <div className="store-detail-icon">🕘</div>
                            <div>
                                <span className="store-label">
                                    {locale === 'en'
                                        ? 'Opening hours'
                                        : 'Giờ hoạt động'}
                                </span>
                                <h2>{storeHours}</h2>
                                <p>
                                    {locale === 'en'
                                        ? 'Please call before visiting for product availability.'
                                        : 'Vui lòng gọi trước khi đến để kiểm tra tình trạng sản phẩm.'}
                                </p>
                            </div>
                        </article>

                        <article className="store-detail-card">
                            <div className="store-detail-icon">☎️</div>
                            <div>
                                <span className="store-label">
                                    {locale === 'en' ? 'Contact' : 'Liên hệ'}
                                </span>
                                <h2>
                                    <a href={`tel:${hotline}`}>{hotline}</a>
                                </h2>
                                <p>
                                    <a href={`mailto:${contactEmail}`}>
                                        {contactEmail}
                                    </a>
                                </p>
                            </div>
                        </article>

                        <article className="store-map-card">
                            <div>
                                <span className="store-label">
                                    OpenStreetMap
                                </span>
                                <h2>
                                    {locale === 'en'
                                        ? 'View directions'
                                        : 'Xem đường đi'}
                                </h2>
                                <p>
                                    {locale === 'en'
                                        ? 'Open the store location on the free OpenStreetMap service.'
                                        : 'Mở vị trí cửa hàng trên bản đồ OpenStreetMap miễn phí.'}
                                </p>
                            </div>
                            <a
                                href={mapUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="footer-info-primary-link"
                            >
                                {locale === 'en'
                                    ? 'Open map'
                                    : 'Mở bản đồ'}
                            </a>
                        </article>
                    </section>
                ) : (
                    <section className="footer-policy-list">
                        {page.sections.map((section, index) => (
                            <article
                                className="footer-policy-card"
                                id={section.id || undefined}
                                key={`${section.title}-${index}`}
                            >
                                <div className="footer-policy-heading">
                                    {section.badge && (
                                        <span>{section.badge}</span>
                                    )}
                                    <h2>{section.title}</h2>
                                </div>

                                {section.paragraphs.map(
                                    (paragraph, paragraphIndex) => (
                                        <p key={paragraphIndex}>
                                            {paragraph}
                                        </p>
                                    )
                                )}
                            </article>
                        ))}
                    </section>
                )}

                <section className="footer-info-contact-strip">
                    <div>
                        <h2>
                            {locale === 'en'
                                ? 'Need more support?'
                                : 'Bạn cần hỗ trợ thêm?'}
                        </h2>
                        <p>
                            {locale === 'en'
                                ? 'Contact Elly Beauty and include your order code when the request concerns an order.'
                                : 'Liên hệ Elly Beauty và cung cấp mã đơn hàng nếu yêu cầu liên quan đến đơn hàng.'}
                        </p>
                    </div>
                    <div className="footer-info-contact-actions">
                        <a href={`tel:${hotline}`}>
                            {locale === 'en' ? 'Call now' : 'Gọi ngay'}
                        </a>
                        <a href={`mailto:${contactEmail}`}>
                            {locale === 'en' ? 'Send email' : 'Gửi email'}
                        </a>
                    </div>
                </section>
            </main>

            <Footer />
        </div>
    );
}

export default FooterInfoPage;

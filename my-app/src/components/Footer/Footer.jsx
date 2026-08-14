import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import './Footer.css';
import { useTranslation } from '../../hooks/useTranslation';
import { subscribeNewsletter } from '../../services/footerService';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Footer() {
    const { t, language, tr } = useTranslation();
    const f = t.footer;

    const [email, setEmail] = useState('');
    const [newsletterState, setNewsletterState] = useState({
        type: '',
        message: '',
    });
    const [submitting, setSubmitting] = useState(false);
    const [socialNotice, setSocialNotice] = useState('');
    const [showBackToTop, setShowBackToTop] = useState(false);

    const storeAddress =
        import.meta.env.VITE_STORE_ADDRESS ||
        f.address ||
        '1168 Lê Văn Lương, Nhà Bè, Thành phố Hồ Chí Minh, Việt Nam';

    const hotline =
        import.meta.env.VITE_HOTLINE ||
        '0352048502';

    const contactEmail =
        import.meta.env.VITE_CONTACT_EMAIL ||
        'tronnguyen2305@gmail.com';

    const zaloPhone =
        import.meta.env.VITE_ZALO_PHONE ||
        '0352048502';

    const phoneDigits = String(hotline).replace(/\D/g, '');
    const zaloDigits = String(zaloPhone).replace(/\D/g, '');

    const mapUrl = useMemo(
        () =>
            `https://www.openstreetmap.org/search?query=${encodeURIComponent(
                storeAddress
            )}`,
        [storeAddress]
    );

    const socialLinks = [
        {
            key: 'facebook',
            label: 'Facebook',
            icon: 'fab fa-facebook-f',
            href:
                import.meta.env.VITE_FACEBOOK_URL ||
                'https://www.facebook.com/elly.nguyen.112931',
        },
        {
            key: 'instagram',
            label: 'Instagram',
            icon: 'fab fa-instagram',
            href: import.meta.env.VITE_INSTAGRAM_URL || '',
        },
        {
            key: 'youtube',
            label: 'YouTube',
            icon: 'fab fa-youtube',
            href: import.meta.env.VITE_YOUTUBE_URL || '',
        },
        {
            key: 'tiktok',
            label: 'TikTok',
            icon: 'fab fa-tiktok',
            href:
                import.meta.env.VITE_TIKTOK_URL ||
                'https://www.tiktok.com/@ellynguyen2305?is_from_webapp=1&sender_device=pc',
        },
    ];

    useEffect(() => {
        const handleScroll = () => {
            setShowBackToTop(window.scrollY > 450);
        };

        handleScroll();
        window.addEventListener('scroll', handleScroll, { passive: true });

        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    const handleNewsletterSubmit = async (event) => {
        event.preventDefault();

        const cleanEmail = email.trim().toLowerCase();

        if (!EMAIL_PATTERN.test(cleanEmail)) {
            setNewsletterState({
                type: 'error',
                message:
                    f.newsletter_invalid || tr('Vui lòng nhập email hợp lệ.', 'Please enter a valid email address.'),
            });
            return;
        }

        setSubmitting(true);
        setNewsletterState({ type: '', message: '' });

        try {
            const result = await subscribeNewsletter({
                email: cleanEmail,
                locale: language,
            });

            setNewsletterState({
                type: 'success',
                message: result?.already_subscribed
                    ? f.newsletter_already || tr('Email này đã đăng ký trước đó.', 'This email is already subscribed.')
                    : f.newsletter_success || tr('Đăng ký nhận ưu đãi thành công.', 'Subscription completed successfully.'),
            });

            setEmail('');
        } catch (error) {
            setNewsletterState({
                type: 'error',
                message:
                    error?.message ||
                    f.newsletter_error || tr('Không thể đăng ký. Vui lòng thử lại.', 'Unable to subscribe. Please try again.'),
            });
        } finally {
            setSubmitting(false);
        }
    };

    const handleUnavailableSocial = (label) => {
        setSocialNotice(
            language === 'en'
                ? `${label} channel is being updated.`
                : `Kênh ${label} đang được cập nhật.`
        );
    };

    return (
        <>
            <footer className="footer">
                <div className="footer-top">
                    <div className="footer-newsletter">
                        <div className="footer-newsletter-text">
                            <h2>{f.newsletter_title}</h2>
                            <p>
                                {f.newsletter_desc ||
                                    tr('Nhận ngay cẩm nang chăm sóc da và thông báo khuyến mãi mới nhất từ Elly Beauty.', 'Get skincare tips and the latest Elly Beauty promotion updates.')}
                            </p>
                        </div>

                        <form
                            className="footer-newsletter-form"
                            onSubmit={handleNewsletterSubmit}
                            noValidate
                        >
                            <div className="newsletter-box">
                                <input
                                    type="email"
                                    value={email}
                                    onChange={(event) => {
                                        setEmail(event.target.value);
                                        if (newsletterState.message) {
                                            setNewsletterState({
                                                type: '',
                                                message: '',
                                            });
                                        }
                                    }}
                                    placeholder={f.newsletter_placeholder}
                                    aria-label={f.newsletter_placeholder}
                                    autoComplete="email"
                                    disabled={submitting}
                                />

                                <button
                                    type="submit"
                                    disabled={submitting}
                                >
                                    {submitting
                                        ? f.newsletter_loading || tr('ĐANG GỬI...', 'SENDING...')
                                        : f.newsletter_btn}
                                </button>
                            </div>

                            {newsletterState.message && (
                                <p
                                    className={`newsletter-message ${newsletterState.type}`}
                                    role="status"
                                    aria-live="polite"
                                >
                                    {newsletterState.message}
                                </p>
                            )}
                        </form>
                    </div>
                </div>

                <div className="footer-content">
                    <section className="footer-col footer-company" id="footer-about">
                        <h3>{f.company}</h3>
                        <p>
                            {f.company_desc ||
                                tr('Mang đến vẻ đẹp dịu thuần qua các sản phẩm mỹ phẩm chất lượng. Chăm sóc và bảo vệ làn da Việt theo cách riêng.', 'Bringing gentle beauty through quality cosmetics and dedicated skincare.')}
                        </p>
                        <Link className="footer-column-link" to="/about">
                            {language === 'en' ? 'Learn more about Elly Beauty' : 'Tìm hiểu thêm về Elly Beauty'}
                        </Link>
                    </section>

                    <section className="footer-col" id="footer-contact">
                        <h3>{f.contact}</h3>
                        <ul className="footer-contact-list">
                            <li>
                                <span
                                    className="footer-contact-icon"
                                    aria-hidden="true"
                                >
                                    📍
                                </span>
                                <a
                                    href={mapUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    {storeAddress}
                                </a>
                            </li>

                            <li>
                                <span
                                    className="footer-contact-icon"
                                    aria-hidden="true"
                                >
                                    📞
                                </span>
                                <a href={`tel:${phoneDigits}`}>
                                    {f.hotline} {hotline}
                                </a>
                            </li>

                            <li>
                                <span
                                    className="footer-contact-icon"
                                    aria-hidden="true"
                                >
                                    ✉️
                                </span>
                                <a href={`mailto:${contactEmail}`}>
                                    {contactEmail}
                                </a>
                            </li>
                        </ul>
                        <Link className="footer-column-link" to="/contact">
                            {language === 'en' ? 'View full contact information' : 'Xem đầy đủ thông tin liên hệ'}
                        </Link>
                    </section>

                    <nav
                        className="footer-col"
                        aria-label={f.support || tr('Hỗ trợ khách hàng', 'Customer support')}
                    >
                        <h3>{f.support || tr('Hỗ trợ khách hàng', 'Customer support')}</h3>
                        <ul className="footer-support-links">
                            <li>
                                <Link to="/privacy-policy">
                                    {f.privacy_policy}
                                </Link>
                            </li>
                            <li>
                                <Link to="/return-policy">
                                    {f.return_policy}
                                </Link>
                            </li>
                            <li>
                                <Link to="/payment-policy">
                                    {f.payment_policy}
                                </Link>
                            </li>
                            <li>
                                <Link to="/stores">
                                    {f.stores || tr('Hệ thống cửa hàng', 'Store locations')}
                                </Link>
                            </li>
                        </ul>
                    </nav>

                    <section className="footer-col footer-payment-social">
                        <h3>{f.payments || tr('Thanh toán', 'Payment')}</h3>

                        <div className="payment-list">
                            <Link
                                to="/payment-policy#bank"
                                className="payment-badge"
                            >
                                {f.bank_qr || tr('QR ngân hàng', 'Bank QR')}
                            </Link>
                            <Link
                                to="/payment-policy#vnpay"
                                className="payment-badge"
                            >
                                VNPAY
                            </Link>
                            <Link
                                to="/payment-policy#cod"
                                className="payment-badge"
                            >
                                COD
                            </Link>
                        </div>

                        <h3 className="footer-follow-title">
                            {f.follow || tr('Theo dõi chúng tôi', 'Follow us')}
                        </h3>

                        <div className="socials">
                            {socialLinks.map((social) =>
                                social.href ? (
                                    <a
                                        key={social.key}
                                        href={social.href}
                                        target="_blank"
                                        rel="noreferrer"
                                        aria-label={social.label}
                                        title={social.label}
                                    >
                                        <i className={social.icon} />
                                    </a>
                                ) : (
                                    <button
                                        key={social.key}
                                        type="button"
                                        className="social-button-unavailable"
                                        aria-label={social.label}
                                        title={tr(`${social.label} - đang cập nhật`, `${social.label} - coming soon`)}
                                        onClick={() =>
                                            handleUnavailableSocial(
                                                social.label
                                            )
                                        }
                                    >
                                        <i className={social.icon} />
                                    </button>
                                )
                            )}
                        </div>

                        {socialNotice && (
                            <p className="footer-social-notice" role="status">
                                {socialNotice}
                            </p>
                        )}
                    </section>
                </div>

                <div className="footer-bottom">
                    © {new Date().getFullYear()} Elly Beauty.{' '}
                    {f.copyright || tr('Đã đăng ký bản quyền.', 'All rights reserved.')}
                </div>
            </footer>

            <div className="floating-buttons">
                <a
                    href={`https://zalo.me/${zaloDigits}`}
                    target="_blank"
                    rel="noreferrer"
                    className="float-btn zalo-btn"
                    aria-label="Zalo"
                    title={tr('Liên hệ Zalo', 'Contact via Zalo')}
                >
                    <img
                        src="https://upload.wikimedia.org/wikipedia/commons/9/91/Icon_of_Zalo.svg"
                        alt="Zalo"
                    />
                </a>

                <a
                    href={`tel:${phoneDigits}`}
                    className="float-btn call-btn"
                    aria-label={`${f.hotline} ${hotline}`}
                    title={`${f.hotline} ${hotline}`}
                >
                    <i className="fas fa-phone-alt" />
                </a>

                <button
                    type="button"
                    className={`float-btn top-btn ${
                        showBackToTop ? 'visible' : ''
                    }`}
                    onClick={() =>
                        window.scrollTo({
                            top: 0,
                            behavior: 'smooth',
                        })
                    }
                    aria-label={
                        language === 'en'
                            ? 'Back to top'
                            : 'Lên đầu trang'
                    }
                    title={
                        language === 'en'
                            ? 'Back to top'
                            : 'Lên đầu trang'
                    }
                >
                    ↑
                </button>
            </div>
        </>
    );
}

export default Footer;

import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import Header from '../../components/Header/Header';
import Footer from '../../components/Footer/Footer';
import { useTranslation } from '../../hooks/useTranslation';
import './ContactPage.css';

function ContactPage() {
    const { t, language } = useTranslation();
    const locale = language === 'en' ? 'en' : 'vi';
    const f = t.footer;

    const storeAddress =
        import.meta.env.VITE_STORE_ADDRESS ||
        f.address ||
        '1168 Lê Văn Lương, Nhà Bè, Thành phố Hồ Chí Minh, Việt Nam';
    const hotline = import.meta.env.VITE_HOTLINE || '0352048502';
    const contactEmail =
        import.meta.env.VITE_CONTACT_EMAIL || 'tronnguyen2305@gmail.com';
    const storeHours =
        import.meta.env.VITE_STORE_HOURS ||
        (locale === 'en'
            ? '08:00 - 21:00, Monday - Sunday'
            : '08:00 - 21:00, Thứ Hai - Chủ Nhật');

    const phoneDigits = String(hotline).replace(/\D/g, '');
    const mapUrl = useMemo(
        () =>
            `https://www.openstreetmap.org/search?query=${encodeURIComponent(
                storeAddress
            )}`,
        [storeAddress]
    );

    const contacts = [
        {
            icon: '📍',
            label: locale === 'en' ? 'Address' : 'Địa chỉ',
            value: storeAddress,
            href: mapUrl,
            external: true,
        },
        {
            icon: '📞',
            label: locale === 'en' ? 'Hotline' : 'Hotline',
            value: hotline,
            href: `tel:${phoneDigits}`,
        },
        {
            icon: '✉️',
            label: 'Email',
            value: contactEmail,
            href: `mailto:${contactEmail}`,
        },
        {
            icon: '🕘',
            label: locale === 'en' ? 'Working hours' : 'Thời gian hỗ trợ',
            value: storeHours,
        },
    ];

    return (
        <div className="contact-page">
            <Header />

            <main className="contact-main">
                <div className="contact-breadcrumb">
                    <Link to="/">{locale === 'en' ? 'Home' : 'Trang chủ'}</Link>
                    <span>/</span>
                    <span>{locale === 'en' ? 'Contact' : 'Liên hệ'}</span>
                </div>

                <section className="contact-hero">
                    <span>ELLY BEAUTY</span>
                    <h1>{locale === 'en' ? 'Contact us' : 'Liên hệ với chúng tôi'}</h1>
                    <p>
                        {locale === 'en'
                            ? 'The complete contact information below is synchronized with the Contact column in the website footer.'
                            : 'Toàn bộ thông tin dưới đây được đồng bộ với cột Liên hệ tại Footer của website.'}
                    </p>
                </section>

                <section className="contact-grid">
                    {contacts.map((contact) => {
                        const content = (
                            <>
                                <span className="contact-card-icon" aria-hidden="true">
                                    {contact.icon}
                                </span>
                                <div>
                                    <span className="contact-card-label">{contact.label}</span>
                                    <strong>{contact.value}</strong>
                                </div>
                            </>
                        );

                        return contact.href ? (
                            <a
                                key={contact.label}
                                className="contact-card"
                                href={contact.href}
                                target={contact.external ? '_blank' : undefined}
                                rel={contact.external ? 'noreferrer' : undefined}
                            >
                                {content}
                            </a>
                        ) : (
                            <article className="contact-card" key={contact.label}>
                                {content}
                            </article>
                        );
                    })}
                </section>

                <section className="contact-action-panel">
                    <div>
                        <span>{locale === 'en' ? 'NEED QUICK SUPPORT?' : 'CẦN HỖ TRỢ NHANH?'}</span>
                        <h2>
                            {locale === 'en'
                                ? 'Elly Beauty is ready to assist you'
                                : 'Elly Beauty luôn sẵn sàng hỗ trợ bạn'}
                        </h2>
                        <p>
                            {locale === 'en'
                                ? 'Contact us about products, orders, payments or after-sales support.'
                                : 'Liên hệ khi bạn cần tư vấn sản phẩm, đơn hàng, thanh toán hoặc hỗ trợ sau mua.'}
                        </p>
                    </div>
                    <div className="contact-actions">
                        <a href={`tel:${phoneDigits}`}>
                            {locale === 'en' ? 'Call now' : 'Gọi ngay'}
                        </a>
                        <a href={`mailto:${contactEmail}`} className="outline">
                            {locale === 'en' ? 'Send email' : 'Gửi email'}
                        </a>
                    </div>
                </section>
            </main>

            <Footer />
        </div>
    );
}

export default ContactPage;

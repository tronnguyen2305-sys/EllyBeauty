import { Link } from 'react-router-dom';
import Header from '../../components/Header/Header';
import Footer from '../../components/Footer/Footer';
import { useTranslation } from '../../hooks/useTranslation';
import './AboutPage.css';

function AboutPage() {
    const { t, language } = useTranslation();
    const locale = language === 'en' ? 'en' : 'vi';
    const f = t.footer;
    const h = t.home;

    const values = [
        {
            icon: '✓',
            title: h.why_authentic,
            description: h.why_authentic_desc,
        },
        {
            icon: '♡',
            title: h.why_support,
            description: h.why_support_desc,
        },
        {
            icon: '✦',
            title: h.why_promo,
            description: h.why_promo_desc,
        },
    ];

    return (
        <div className="about-page">
            <Header />

            <main className="about-main">
                <div className="about-breadcrumb">
                    <Link to="/">{locale === 'en' ? 'Home' : 'Trang chủ'}</Link>
                    <span>/</span>
                    <span>{locale === 'en' ? 'About' : 'Giới thiệu'}</span>
                </div>

                <section className="about-hero">
                    <div className="about-hero-copy">
                        <span>{locale === 'en' ? 'ABOUT ELLY BEAUTY' : 'ĐÔI NÉT VỀ ELLY BEAUTY'}</span>
                        <h1>{f.company}</h1>
                        <p>{f.company_desc}</p>
                        <div className="about-hero-actions">
                            <Link to="/products/all">
                                {locale === 'en' ? 'Explore products' : 'Khám phá sản phẩm'}
                            </Link>
                            <Link to="/contact" className="outline">
                                {locale === 'en' ? 'Contact us' : 'Liên hệ với chúng tôi'}
                            </Link>
                        </div>
                    </div>

                    <div className="about-mark" aria-hidden="true">
                        <span>EB</span>
                        <small>BEAUTY & CARE</small>
                    </div>
                </section>

                <section className="about-story">
                    <div className="about-story-heading">
                        <span>{locale === 'en' ? 'OUR STORY' : 'CÂU CHUYỆN CỦA CHÚNG TÔI'}</span>
                        <h2>
                            {locale === 'en'
                                ? 'Gentle beauty, thoughtful care'
                                : 'Vẻ đẹp dịu thuần, chăm sóc tận tâm'}
                        </h2>
                    </div>
                    <div className="about-story-copy">
                        <p>
                            {locale === 'en'
                                ? 'Elly Beauty was built with the desire to make quality cosmetics easier to discover and choose. We focus on a clear, convenient shopping experience and products suitable for Vietnamese skin.'
                                : 'Elly Beauty được xây dựng với mong muốn giúp khách hàng dễ dàng tiếp cận và lựa chọn mỹ phẩm chất lượng. Chúng tôi chú trọng trải nghiệm mua sắm rõ ràng, tiện lợi và những sản phẩm phù hợp với làn da Việt.'}
                        </p>
                        <p>
                            {locale === 'en'
                                ? 'Alongside online shopping, Elly Beauty develops skin analysis, lipstick try-on and personalized recommendations to make every beauty journey more confident.'
                                : 'Bên cạnh hoạt động mua sắm trực tuyến, Elly Beauty phát triển các tiện ích phân tích da, thử màu son và gợi ý sản phẩm cá nhân hóa để mỗi hành trình làm đẹp trở nên tự tin hơn.'}
                        </p>
                    </div>
                </section>

                <section className="about-values">
                    {values.map((item) => (
                        <article key={item.title}>
                            <span>{item.icon}</span>
                            <h3>{item.title}</h3>
                            <p>{item.description}</p>
                        </article>
                    ))}
                </section>

                {f.company_cert && (
                    <section className="about-legal">
                        <span aria-hidden="true">i</span>
                        <p>{f.company_cert}</p>
                    </section>
                )}
            </main>

            <Footer />
        </div>
    );
}

export default AboutPage;

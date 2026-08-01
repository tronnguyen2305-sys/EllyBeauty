import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Header from '../../components/Header/Header';
import Footer from '../../components/Footer/Footer';
import { fetchPublicPromotions } from '../../services/promotionService';
import { useTranslation } from '../../hooks/useTranslation';
import './PromotionsPage.css';

const getPromotionStatus = (promotion) => {
    if (promotion?.status) return String(promotion.status).toLowerCase();

    const now = Date.now();
    const start = promotion?.start_date
        ? new Date(promotion.start_date).getTime()
        : null;
    const end = promotion?.end_date
        ? new Date(promotion.end_date).getTime()
        : null;

    if (start && now < start) return 'upcoming';
    if (end && now > end) return 'ended';
    return 'active';
};

const getProductCount = (promotion) => {
    const value =
        promotion?.product_count ??
        promotion?.products_count ??
        promotion?.products?.length ??
        0;

    return Number(value) || 0;
};

function PromotionsPage() {
    const { language } = useTranslation();
    const locale = language === 'en' ? 'en' : 'vi';
    const [promotions, setPromotions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [filter, setFilter] = useState('all');

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setError('');

        fetchPublicPromotions(locale, controller.signal)
            .then(setPromotions)
            .catch((requestError) => {
                if (requestError?.name !== 'AbortError') {
                    setError(
                        requestError?.message ||
                            (locale === 'en'
                                ? 'Unable to load promotions.'
                                : 'Không thể tải danh sách khuyến mãi.')
                    );
                }
            })
            .finally(() => setLoading(false));

        return () => controller.abort();
    }, [locale]);

    const filteredPromotions = useMemo(() => {
        if (filter === 'all') return promotions;
        return promotions.filter(
            (promotion) => getPromotionStatus(promotion) === filter
        );
    }, [filter, promotions]);

    const formatMoney = (value) =>
        `${Number(value || 0).toLocaleString(
            locale === 'en' ? 'en-US' : 'vi-VN'
        )}đ`;

    const formatDate = (value) => {
        if (!value) return locale === 'en' ? 'Updating' : 'Đang cập nhật';
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return String(value);
        return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'vi-VN', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
        }).format(date);
    };

    const statusText = {
        active: locale === 'en' ? 'In progress' : 'Đang diễn ra',
        upcoming: locale === 'en' ? 'Coming soon' : 'Sắp diễn ra',
        ended: locale === 'en' ? 'Ended' : 'Đã kết thúc',
    };

    const filters = [
        { key: 'all', label: locale === 'en' ? 'All' : 'Tất cả' },
        { key: 'active', label: statusText.active },
        { key: 'upcoming', label: statusText.upcoming },
        { key: 'ended', label: statusText.ended },
    ];

    return (
        <div className="promotions-page">
            <Header />

            <main className="promotions-main">
                <div className="promotions-breadcrumb">
                    <Link to="/">{locale === 'en' ? 'Home' : 'Trang chủ'}</Link>
                    <span>/</span>
                    <span>{locale === 'en' ? 'Promotions' : 'Khuyến mãi'}</span>
                </div>

                <section className="promotions-hero">
                    <div className="promotions-hero-content">
                        <span className="promotions-eyebrow">
                            {locale === 'en' ? 'ELLY BEAUTY OFFERS' : 'ƯU ĐÃI ELLY BEAUTY'}
                        </span>
                        <h1>
                            {locale === 'en'
                                ? 'Promotions for your beauty routine'
                                : 'Khuyến mãi dành riêng cho hành trình làm đẹp'}
                        </h1>
                        
                    </div>
                    <div className="promotions-hero-badge" aria-hidden="true">
                        <strong>SALE</strong>
                        <span>ELLY BEAUTY</span>
                    </div>
                </section>

                <div className="promotions-toolbar" role="tablist">
                    {filters.map((item) => (
                        <button
                            key={item.key}
                            type="button"
                            className={filter === item.key ? 'active' : ''}
                            onClick={() => setFilter(item.key)}
                        >
                            {item.label}
                        </button>
                    ))}
                </div>

                {loading && (
                    <div className="promotions-grid" aria-label="Đang tải khuyến mãi">
                        {[1, 2, 3].map((item) => (
                            <div className="promotion-card promotion-skeleton" key={item}>
                                <div />
                                <div />
                                <div />
                            </div>
                        ))}
                    </div>
                )}

                {!loading && error && (
                    <section className="promotions-state promotions-state-error">
                        <span>!</span>
                        <h2>{locale === 'en' ? 'Unable to load data' : 'Không tải được dữ liệu'}</h2>
                        <p>{error}</p>
                        <button type="button" onClick={() => window.location.reload()}>
                            {locale === 'en' ? 'Try again' : 'Thử lại'}
                        </button>
                    </section>
                )}

                {!loading && !error && filteredPromotions.length === 0 && (
                    <section className="promotions-state">
                        <span>🏷️</span>
                        <h2>
                            {locale === 'en'
                                ? 'No matching promotions'
                                : 'Chưa có chương trình phù hợp'}
                        </h2>
                        <p>
                            {locale === 'en'
                                ? 'Please check back later for new Elly Beauty offers.'
                                : 'Bạn hãy quay lại sau để xem các ưu đãi mới từ Elly Beauty.'}
                        </p>
                    </section>
                )}

                {!loading && !error && filteredPromotions.length > 0 && (
                    <section className="promotions-grid">
                        {filteredPromotions.map((promotion, index) => {
                            const status = getPromotionStatus(promotion);
                            const productCount = getProductCount(promotion);

                            return (
                                <article className="promotion-card" key={promotion.id || index}>
                                    <div className="promotion-card-top">
                                        <span className={`promotion-status promotion-status--${status}`}>
                                            {statusText[status] || statusText.active}
                                        </span>
                                        <span className="promotion-number">
                                            #{String(index + 1).padStart(2, '0')}
                                        </span>
                                    </div>

                                    <div className="promotion-value">
                                        <span>{locale === 'en' ? 'Discount' : 'Giảm trực tiếp'}</span>
                                        <strong>{formatMoney(promotion.discount_value)}</strong>
                                    </div>

                                    <h2>{promotion.name || (locale === 'en' ? 'Elly Beauty Promotion' : 'Khuyến mãi Elly Beauty')}</h2>

                                    <div className="promotion-meta">
                                        <div>
                                            <span>{locale === 'en' ? 'Start date' : 'Bắt đầu'}</span>
                                            <strong>{formatDate(promotion.start_date)}</strong>
                                        </div>
                                        <div>
                                            <span>{locale === 'en' ? 'End date' : 'Kết thúc'}</span>
                                            <strong>{formatDate(promotion.end_date)}</strong>
                                        </div>
                                    </div>

                                    <div className="promotion-card-footer">
                                        <span>
                                            {productCount}{' '}
                                            {locale === 'en' ? 'applicable products' : 'sản phẩm áp dụng'}
                                        </span>
                                        <Link to={`/promotions/${promotion.id}/products`}>
                                            {locale === 'en' ? 'View products' : 'Xem sản phẩm'}
                                            <span aria-hidden="true">→</span>
                                        </Link>
                                    </div>
                                </article>
                            );
                        })}
                    </section>
                )}
            </main>

            <Footer />
        </div>
    );
}

export default PromotionsPage;

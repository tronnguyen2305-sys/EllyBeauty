import './Home.css';
import Header from '../../components/Header/Header';
import Footer from '../../components/Footer/Footer';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from '../../hooks/useTranslation';
import { Link, useNavigate } from "react-router-dom";
import VoucherDetailModal from '../../components/VoucherList/VoucherDetailModal';
import RatingStars from '../../components/RatingStars/RatingStars';
import {
    getMyVouchersApi,
    getVoucherDetailApi,
    saveVoucherApi,
} from '../../services/authApi';


const API_URL = (
    import.meta.env.VITE_API_URL
    || 'http://127.0.0.1:8000/api'
).replace(/\/+$/, '');


const normalizeLanguage = (value) => (
    String(value || 'vi').toLowerCase().startsWith('en') ? 'en' : 'vi'
);

/**
 * Đồng bộ ngôn ngữ dữ liệu với chính bộ bản dịch đang hiển thị.
 *
 * Một số phiên bản useTranslation trả về `t` đã đổi sang VI nhưng biến
 * `language` vẫn giữ EN. Khi đó chữ cố định là tiếng Việt, còn API và
 * name/name_en vẫn bị chọn theo tiếng Anh. Ưu tiên nhận diện từ `t` để
 * navbar, danh mục và sản phẩm luôn dùng cùng một ngôn ngữ.
 */
const resolveCurrentLanguage = (language, translations) => {
    const header = translations?.header || {};
    const productLabel = String(
        header.product
        || header.products
        || ''
    ).trim().toLowerCase();

    if (
        productLabel === 'sản phẩm'
        || productLabel === 'san pham'
    ) {
        return 'vi';
    }

    if (
        productLabel === 'product'
        || productLabel === 'products'
    ) {
        return 'en';
    }

    return normalizeLanguage(language);
};

const buildLocalizedApiUrl = (path, language) => {
    const separator = path.includes('?') ? '&' : '?';

    return `${API_URL}${path}${separator}lang=${encodeURIComponent(language)}`;
};

/**
 * Luôn ưu tiên dữ liệu đúng với nút VI/EN đang chọn.
 * VI: name_vi -> name -> name_en
 * EN: name_en -> name -> name_vi
 */
const getLocalizedField = (item, field, language) => {
    if (!item) return '';

    const currentLanguage = normalizeLanguage(language);
    const nestedValue = item?.translations?.[currentLanguage]?.[field];

    if (typeof nestedValue === 'string' && nestedValue.trim()) {
        return nestedValue.trim();
    }

    const candidates = currentLanguage === 'en'
        ? [
            `${field}_en`,
            `${field}En`,
            field,
            `original_${field}`,
            `${field}_original`,
            `${field}_vi`,
            `${field}Vi`,
        ]
        : [
            `${field}_vi`,
            `${field}Vi`,
            `original_${field}`,
            `${field}_original`,
            field,
            `${field}_en`,
            `${field}En`,
        ];

    for (const key of candidates) {
        const value = item?.[key];
        if (value !== null && value !== undefined && String(value).trim()) {
            return String(value).trim();
        }
    }

    return '';
};

function Home() {
    const [products, setProducts] = useState([]);
    const [brands, setBrands] = useState([]);
    const [menu, setMenu] = useState([]);
    const [vouchers, setVouchers] = useState([]);
    const [selectedVoucher, setSelectedVoucher] = useState(null);
    const [savedVoucherIds, setSavedVoucherIds] = useState(new Set());
    const [savingVoucherId, setSavingVoucherId] = useState(null);
    const [voucherMessage, setVoucherMessage] = useState('');
    const [recommendedProducts, setRecommendedProducts] = useState([]);
    const [recommendPage, setRecommendPage] = useState(1);
    const [currentTime, setCurrentTime] = useState(new Date().getTime());

    const flashSliderRef = useRef(null);
    const brandSliderRef = useRef(null);

    const { t, language, tr } = useTranslation();
    const currentLanguage = resolveCurrentLanguage(language, t);
    const navigate = useNavigate();
    const h = t?.home || {};
    const v = t?.voucher || {};

    const homeText = {
        skin_test: h.skin_test || (currentLanguage === 'en' ? 'Skin analysis' : 'Phân tích da'),
        lipstick_test: h.lipstick_test || (currentLanguage === 'en' ? 'Lipstick try-on' : 'Thử son'),
        flash_sale: h.flash_sale || 'FLASH SALE',
        see_all: h.see_all || h.view_all || (currentLanguage === 'en' ? 'View all' : 'Xem tất cả'),
        days: h.days || (currentLanguage === 'en' ? 'Days' : 'Ngày'),
        hours: h.hours || (currentLanguage === 'en' ? 'Hours' : 'Giờ'),
        minutes: h.minutes || (currentLanguage === 'en' ? 'Minutes' : 'Phút'),
        seconds: h.seconds || (currentLanguage === 'en' ? 'Seconds' : 'Giây'),
        buy_now: h.buy_now || (currentLanguage === 'en' ? 'Buy now' : 'Mua ngay'),
        hot_categories: h.hot_categories || (currentLanguage === 'en' ? 'Popular categories' : 'Danh mục nổi bật'),
        featured_brands: h.featured_brands || (currentLanguage === 'en' ? 'Featured brands' : 'Thương hiệu nổi bật'),
        why_us: h.why_us || (currentLanguage === 'en' ? 'Why choose us?' : 'Tại sao chọn chúng tôi?'),
        why_us_sub: h.why_us_sub || '',
        why_authentic: h.why_authentic || (currentLanguage === 'en' ? 'Authentic products' : 'Sản phẩm chính hãng'),
        why_authentic_desc: h.why_authentic_desc || '',
        why_ship: h.why_ship || (currentLanguage === 'en' ? 'Fast shipping' : 'Giao hàng nhanh'),
        why_ship_desc: h.why_ship_desc || '',
        why_promo: h.why_promo || (currentLanguage === 'en' ? 'Great promotions' : 'Ưu đãi hấp dẫn'),
        why_promo_desc: h.why_promo_desc || '',
        why_support: h.why_support || (currentLanguage === 'en' ? 'Customer support' : 'Hỗ trợ khách hàng'),
        why_support_desc: h.why_support_desc || '',
    };

    const voucherText = {
        save: v.save || (currentLanguage === 'en' ? 'Save' : 'Lưu'),
    };

    const heroImage = '/images/banner.png';

    useEffect(() => {
        fetch(buildLocalizedApiUrl('/flashsale/products', currentLanguage), {
            cache: 'no-store',
            headers: {
                'Accept': 'application/json',
                'Accept-Language': currentLanguage,
            },
        })
            .then(res => res.json())
            .then(data => {
                const list = Array.isArray(data)
                    ? data
                    : (Array.isArray(data?.data) ? data.data : []);

                setProducts(list);
            })
            .catch(err => console.log(err));
    }, [currentLanguage]);

    useEffect(() => {
        fetch(buildLocalizedApiUrl('/menu', currentLanguage), {
            cache: 'no-store',
            headers: {
                'Accept': 'application/json',
                'Accept-Language': currentLanguage,
            },
        })
            .then(res => res.json())
            .then(data => {
                const list = Array.isArray(data)
                    ? data
                    : (Array.isArray(data?.data) ? data.data : []);

                setMenu(list);
            })
            .catch(() => { });
    }, [currentLanguage]);

    useEffect(() => {
        fetch(`${API_URL}/vouchers`)
            .then(res => res.json())
            .then(data => setVouchers(Array.isArray(data) ? data : []))
            .catch(err => console.log(err));
    }, []);

    useEffect(() => {
        const token = localStorage.getItem('token');
        if (!token) return;

        getMyVouchersApi()
            .then((res) => {
                const list = Array.isArray(res.data) ? res.data : [];
                const ids = list
                    .map((item) => Number(item.voucher_id || item.voucher?.id))
                    .filter(Boolean);
                setSavedVoucherIds(new Set(ids));
            })
            .catch(() => {});
    }, []);

    useEffect(() => {
        fetch(`${API_URL}/brands`)
            .then(res => res.json())
            .then(data => setBrands(data))
            .catch(err => console.log(err));
    }, []);
    useEffect(() => {
        const token =
            localStorage.getItem('token') ||
            localStorage.getItem('api_token') ||
            localStorage.getItem('auth_token');

        fetch(buildLocalizedApiUrl('/recommendations?limit=90', currentLanguage), {
            cache: 'no-store',
            headers: {
                'Accept': 'application/json',
                'Accept-Language': currentLanguage,
                ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
            },
        })
            .then(res => res.json())
            .then(data => {
                if (Array.isArray(data)) {
                    setRecommendedProducts(data);
                    setRecommendPage(1);
                } else {
                    setRecommendedProducts([]);
                    setRecommendPage(1);
                }
            })
            .catch(err => {
                console.log('Lỗi lấy gợi ý sản phẩm:', err);
                setRecommendedProducts([]);
            });
    }, [currentLanguage]);
    useEffect(() => {
        const timer = setInterval(() => setCurrentTime(new Date().getTime()), 1000);
        return () => clearInterval(timer);
    }, []);

    const calculateTimeLeft = (endDate) => {
        const difference = new Date(endDate).getTime() - currentTime;
        if (difference <= 0) return { days: '00', hours: '00', minutes: '00', seconds: '00' };
        return {
            days: String(Math.floor(difference / (1000 * 60 * 60 * 24))).padStart(2, '0'),
            hours: String(Math.floor((difference / (1000 * 60 * 60)) % 24)).padStart(2, '0'),
            minutes: String(Math.floor((difference / 1000 / 60) % 60)).padStart(2, '0'),
            seconds: String(Math.floor((difference / 1000) % 60)).padStart(2, '0'),
        };
    };

    // Văn bản hiển thị trên thẻ voucher, ghép từ dữ liệu API giống mẫu thiết kế
    const getVoucherText = (voucher) => {
        const locale = currentLanguage === 'en' ? 'en-US' : 'vi-VN';
        if (voucher.discount_type === 'percent') {
            return tr(
                `Giảm ${parseInt(voucher.discount_value)}% cho đơn hàng đầu tiên`,
                `${parseInt(voucher.discount_value)}% off your first order`
            );
        }
        const minOrder = parseInt(voucher.min_order_value || 0).toLocaleString(locale);
        const discount = parseInt(voucher.discount_value || 0).toLocaleString(locale);
        return tr(
            `Giảm ${discount}đ cho hóa đơn từ ${minOrder}đ`,
            `${discount}đ off orders from ${minOrder}đ`
        );
    };


    const openVoucherDetail = async (voucher) => {
        setSelectedVoucher(voucher);

        try {
            const res = await getVoucherDetailApi(voucher.id);
            const detail = res.data?.data || res.data?.voucherDetail || res.data?.voucher;
            if (detail) setSelectedVoucher(detail);
        } catch (error) {
            console.error('LOAD VOUCHER DETAIL ERROR:', error);
        }
    };

    const showVoucherMessage = (message) => {
        setVoucherMessage(message);
        window.clearTimeout(window.__ellyVoucherMessageTimer);
        window.__ellyVoucherMessageTimer = window.setTimeout(
            () => setVoucherMessage(''),
            3000
        );
    };

    const handleSaveVoucher = async (event, voucher) => {
        event.stopPropagation();

        if (!localStorage.getItem('token')) {
            navigate('/login', {
                state: {
                    message: tr('Vui lòng đăng nhập để lưu mã giảm giá.', 'Please log in to save this voucher.'),
                    from: '/',
                },
            });
            return;
        }

        if (savedVoucherIds.has(Number(voucher.id))) {
            showVoucherMessage(tr('Mã giảm giá này đã được lưu trước đó.', 'This voucher has already been saved.'));
            return;
        }

        try {
            setSavingVoucherId(voucher.id);
            const res = await saveVoucherApi(voucher.id);
            setSavedVoucherIds((current) => {
                const next = new Set(current);
                next.add(Number(voucher.id));
                return next;
            });
            showVoucherMessage(
                res.data?.message || tr('Đã lưu mã giảm giá vào Mã giảm giá của tôi.', 'Voucher saved to My Vouchers.')
            );
        } catch (error) {
            showVoucherMessage(
                error.response?.data?.message
                || tr('Không thể lưu mã giảm giá. Vui lòng thử lại.', 'Unable to save voucher. Please try again.')
            );
        } finally {
            setSavingVoucherId(null);
        }
    };

    // Badge giảm giá % hiển thị ở góc ảnh sản phẩm
    const getDiscountBadge = (product) => {
        const promotion = product?.promotions?.[0];
        if (!promotion) return null;
        const price = parseFloat(product?.price || 0);
        const discount = parseFloat(promotion?.discount_value || 0);
        if (!price) return null;
        const percent = Math.round((discount / price) * 100);
        return percent > 0 ? `-${percent}%` : null;
    };

    // Cuộn đúng 1 khung sản phẩm (chiều rộng thẻ + khoảng cách) mỗi lần bấm nút
    const scrollFlashSale = (direction) => {
        const container = flashSliderRef.current;
        if (!container) return;
        const firstCard = container.querySelector('.product-card');
        const gap = 20;
        const cardWidth = firstCard ? firstCard.getBoundingClientRect().width : 240;
        container.scrollBy({ left: direction * (cardWidth + gap), behavior: 'smooth' });
    };
    const scrollBrands = (direction) => {
        const container = brandSliderRef.current;
        if (!container) return;

        const firstCard = container.querySelector('.brand-link');
        const gap = 28;
        const cardWidth = firstCard ? firstCard.getBoundingClientRect().width : 132;

        container.scrollBy({
            left: direction * ((cardWidth + gap) * 3),
            behavior: 'smooth',
        });
    };
    // Thanh "đã bán" hiển thị dưới giá. Ưu tiên dữ liệu thật từ API (sold_count/stock_count
    // hoặc sold_percent), nếu chưa có thì dùng giá trị mặc định để không vỡ giao diện.
    const getSoldInfo = (product) => {
        let percent = 45;
        if (typeof product.sold_percent === 'number') {
            percent = product.sold_percent;
        } else if (product.sold_count != null && product.stock_count != null) {
            const total = Number(product.sold_count) + Number(product.stock_count);
            if (total > 0) percent = Math.round((Number(product.sold_count) / total) * 100);
        }
        percent = Math.min(100, Math.max(0, percent));

        let label = tr(`Đã bán ${percent}%`, `${percent}% sold`);
        if (product.sold_count != null) {
            label = tr(`Đã bán ${product.sold_count}`, `${product.sold_count} sold`);
        } else if (percent >= 90) {
            label = tr('Sắp cháy hàng', 'Almost sold out');
        } else if (percent <= 10) {
            label = tr('Vừa mở bán', 'Just launched');
        }

        return { percent, label };
    };
    const fallbackProductImage = 'https://i.pinimg.com/736x/9d/25/23/9d2523bfcc3ac4b9274111b99e0e68ee.jpg';

    const getProductImage = (product) => {
        return product?.images?.length > 0
            ? product.images[0].image_url
            : fallbackProductImage;
    };

    const formatPrice = (price) => {
        return Number(price || 0).toLocaleString(currentLanguage === 'en' ? 'en-US' : 'vi-VN') + 'đ';
    };

    const getFinalPrice = (product) => {
        const promotion = product?.promotions?.[0];
        const price = parseFloat(product?.price || 0);
        const discount = parseFloat(promotion?.discount_value || 0);

        if (!promotion) return price;

        return Math.max(0, price - discount);
    };
    const categoryIcons = ['🧴', '💄', '🧽', '💧', '🧪', '☀️'];
    const RECOMMEND_PAGE_SIZE = 15;

    const totalRecommendPages = Math.ceil(
        recommendedProducts.length / RECOMMEND_PAGE_SIZE
    );

    const safeRecommendPage = Math.min(
        recommendPage,
        totalRecommendPages || 1
    );

    const paginatedRecommendedProducts = recommendedProducts.slice(
        (safeRecommendPage - 1) * RECOMMEND_PAGE_SIZE,
        safeRecommendPage * RECOMMEND_PAGE_SIZE
    );

    const goToRecommendPage = (page) => {
        if (page < 1 || page > totalRecommendPages) return;
        setRecommendPage(page);
    };
    return (
        <>
            <Header />
            <main className="home-page">

                {/* ===== HERO BANNER ===== */}
                <section className="hero-banner">
                    <div className="hero-content">
                        <span className="hero-badge">{tr('Tháng 05 siêu deal', 'May super deals')}</span>
                        <h1 className="hero-title">{tr('Cưng chiều da yêu', 'Pamper your skin')}</h1>
                        <p className="hero-sale">SALE UP TO 28%</p>
                        <p className="hero-desc">
                            {tr(
                                'Khám phá bộ sưu tập chăm sóc da chuyên sâu từ Elly Beauty. Da sáng khoẻ, rạng ngời với các sản phẩm được bác sĩ da liễu tin dùng.',
                                'Discover Elly Beauty’s intensive skincare collection for healthy, radiant-looking skin with dermatologist-trusted products.'
                            )}
                        </p>
                        <div className="hero-actions">
                            <Link to="/skin-test" className="hero-btn primary">{homeText.skin_test}</Link>
                            <Link to="/lipstick-test" className="hero-btn outline">{homeText.lipstick_test}</Link>
                        </div>
                    </div>

                    <div className="hero-image">
                        <img src={heroImage} alt="Elly Beauty banner" />
                    </div>
                </section>

                {/* ===== VOUCHER 2 Ô LỚN ===== */}
                <section className="voucher-section">
                    <div className="voucher-grid">
                        {Array.isArray(vouchers) && vouchers.slice(0, 2).map((voucher) => {
                            const isSaved = savedVoucherIds.has(Number(voucher.id));
                            const isSaving = Number(savingVoucherId) === Number(voucher.id);

                            return (
                                <article
                                    className="voucher-banner"
                                    key={voucher.id}
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => openVoucherDetail(voucher)}
                                    onKeyDown={(event) => {
                                        if (event.key === 'Enter' || event.key === ' ') {
                                            event.preventDefault();
                                            openVoucherDetail(voucher);
                                        }
                                    }}
                                >
                                    <div className="voucher-banner-info">
                                        <h2>{tr('MÃ', 'CODE')}: {voucher.code}</h2>
                                        <p>{getVoucherText(voucher)}</p>
                                        <small>{tr('Nhấn vào voucher để xem chi tiết', 'Click the voucher to view details')}</small>
                                    </div>

                                    <button
                                        type="button"
                                        className={`voucher-save-btn ${isSaved ? 'saved' : ''}`}
                                        disabled={isSaving}
                                        onClick={(event) => handleSaveVoucher(event, voucher)}
                                    >
                                        {isSaving ? tr('Đang lưu...', 'Saving...') : isSaved ? tr('Đã lưu', 'Saved') : voucherText.save}
                                    </button>
                                </article>
                            );
                        })}
                    </div>

                    {voucherMessage && (
                        <div className="voucher-home-message" role="status">
                            {voucherMessage}
                        </div>
                    )}
                </section>

                {/* ===== FLASH SALE ===== */}
                <section className="flash-sale-section">
                    <div className="flash-sale-head">
                        <h2 className="flash-sale-title">{homeText.flash_sale}</h2>
                        <Link to="/products/flashsale" className="see-all-link">
                            {homeText.see_all}
                        </Link>
                    </div>

                    {products[0]?.promotions?.[0] && (() => {
                        const timer = calculateTimeLeft(products[0].promotions[0].end_date);
                        return (
                            <div className="countdown">
                                <div className="time-box"><span>{timer.days}</span><small>{homeText.days}</small></div>
                                <div className="time-box"><span>{timer.hours}</span><small>{homeText.hours}</small></div>
                                <div className="time-box"><span>{timer.minutes}</span><small>{homeText.minutes}</small></div>
                                <div className="time-box"><span>{timer.seconds}</span><small>{homeText.seconds}</small></div>
                            </div>
                        );
                    })()}

                    <div className="flash-sale-slider-wrap">
                        <button
                            type="button"
                            className="nav-btn left"
                            onClick={() => scrollFlashSale(-1)}
                            aria-label={currentLanguage === 'en' ? 'Previous products' : 'Xem sản phẩm trước'}
                        >
                            ❮
                        </button>

                        <div className="flash-sale-grid" ref={flashSliderRef}>
                            {Array.isArray(products) && products.map(product => {
                                const promotion = product?.promotions?.[0];
                                const finalPrice = parseFloat(product?.price || 0) - parseFloat(promotion?.discount_value || 0);
                                const badge = getDiscountBadge(product);
                                const sold = getSoldInfo(product);

                                return (
                                    <Link
                                        to={`/products/${product.id}`}
                                        className="product-card"
                                        key={product.id}
                                        style={{ textDecoration: 'none' }}
                                    >
                                        <div className="card">
                                            <div className="image-box">
                                                {badge && <span className="discount-badge">{badge}</span>}
                                                <img
                                                    src={product.images?.length > 0
                                                        ? product.images[0].image_url
                                                        : 'https://i.pinimg.com/736x/9d/25/23/9d2523bfcc3ac4b9274111b99e0e68ee.jpg'}
                                                    alt={getLocalizedField(product, 'name', currentLanguage)}
                                                />
                                            </div>
                                            <div className="content">
                                                {product.brand?.name && (
                                                    <span className="product-brand">{getLocalizedField(product.brand, 'name', currentLanguage)}</span>
                                                )}
                                                <h2>{getLocalizedField(product, 'name', currentLanguage)}</h2>
                                                <RatingStars
                                                    average={product.rating_avg}
                                                    count={product.rating_count}
                                                    size="sm"
                                                    className="product-card-rating"
                                                />
                                                <div className="price-row">
                                                    <span className="price-now">{finalPrice.toLocaleString(currentLanguage === 'en' ? 'en-US' : 'vi-VN')}đ</span>
                                                    {promotion && (
                                                        <span className="price-old">
                                                            {parseFloat(product.price).toLocaleString(currentLanguage === 'en' ? 'en-US' : 'vi-VN')}đ
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="sold-bar">
                                                    <div className="sold-bar-track">
                                                        <div className="sold-bar-fill" style={{ width: `${sold.percent}%` }} />
                                                    </div>
                                                    <span className="sold-bar-label">{sold.label}</span>
                                                </div>
                                                <button
                                                    className="buy-btn"
                                                    onClick={(e) => { e.preventDefault(); navigate(`/products/${product.id}`); }}
                                                >
                                                    {homeText.buy_now}
                                                </button>
                                            </div>
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>

                        <button
                            type="button"
                            className="nav-btn right"
                            onClick={() => scrollFlashSale(1)}
                            aria-label={currentLanguage === 'en' ? 'Next products' : 'Xem sản phẩm tiếp theo'}
                        >
                            ❯
                        </button>
                    </div>
                </section>

                {/* ===== DANH MỤC HOT ===== */}
                <section className="section-block">
                    <div className="section-header">
                        <h2>{homeText.hot_categories}</h2>
                    </div>

                    <div className="category-circle-grid">
                        {Array.isArray(menu) &&
                            menu.map((category) =>
                                category.children?.map((child, index) => (
                                    <Link
                                        key={`category-${child.id}`}
                                        to={`/products/category/${child.id}`}
                                        className="category-circle-link"
                                    >
                                        <div className="category-circle">
                                            {child.image ? (
                                                <img src={child.image} alt={getLocalizedField(child, 'name', currentLanguage)} />
                                            ) : (
                                                <span>{categoryIcons[index % categoryIcons.length]}</span>
                                            )}
                                        </div>
                                        <span className="category-circle-name">{getLocalizedField(child, 'name', currentLanguage)}</span>
                                    </Link>
                                ))
                            )}
                    </div>
                </section>

                {/* ===== THƯƠNG HIỆU NỔI BẬT ===== */}
                <section className="section-block brand-section">
                    <div className="section-header">
                        <h2>{homeText.featured_brands}</h2>
                    </div>

                    <div className="brand-slider-wrap">
                        <button
                            type="button"
                            className="nav-btn brand-nav-btn left"
                            onClick={() => scrollBrands(-1)}
                            aria-label={currentLanguage === 'en' ? 'Previous brands' : 'Xem thương hiệu trước'}
                        >
                            ❮
                        </button>

                        <div className="brand-slider" ref={brandSliderRef}>
                            {Array.isArray(brands) && brands.map(brand => (
                                <Link
                                    to={`/products/brand/${brand.id}`}
                                    key={brand.id}
                                    className="brand-link"
                                >
                                    <div className="brand-card">
                                        <div className="brand-image-wrap">
                                            <img
                                                src={brand.image || fallbackProductImage}
                                                alt={brand.name}
                                            />
                                        </div>
                                        <span className="brand-name">{brand.name}</span>
                                    </div>
                                </Link>
                            ))}
                        </div>

                        <button
                            type="button"
                            className="nav-btn brand-nav-btn right"
                            onClick={() => scrollBrands(1)}
                            aria-label={currentLanguage === 'en' ? 'Next brands' : 'Xem thương hiệu tiếp theo'}
                        >
                            ❯
                        </button>
                    </div>
                </section>
                {/* ===== GỢI Ý CỦA BẠN ===== */}
                {Array.isArray(recommendedProducts) && recommendedProducts.length > 0 && (
                    <section className="section-block recommendation-section">
                        <div className="section-header">
                            <h2>{currentLanguage === 'en' ? 'Recommended for you' : 'Gợi ý của bạn'}</h2>
                        </div>

                        <div className="recommendation-grid">
                            {paginatedRecommendedProducts.map(product => {
                                const promotion = product?.promotions?.[0];
                                const finalPrice = getFinalPrice(product);
                                const badge = getDiscountBadge(product);
                                const sold = getSoldInfo(product);

                                return (
                                    <Link
                                        to={`/products/${product.id}`}
                                        className="product-card recommendation-card"
                                        key={`recommend-${product.id}`}
                                        style={{ textDecoration: 'none' }}
                                    >
                                        <div className="card">
                                            <div className="image-box">
                                                {badge && <span className="discount-badge">{badge}</span>}

                                                <img
                                                    src={getProductImage(product)}
                                                    alt={getLocalizedField(product, 'name', currentLanguage)}
                                                />
                                            </div>

                                            <div className="content">
                                                {product.brand?.name && (
                                                    <span className="product-brand">
                                                        {getLocalizedField(product.brand, 'name', currentLanguage)}
                                                    </span>
                                                )}

                                                <h2>{getLocalizedField(product, 'name', currentLanguage)}</h2>

                                                <RatingStars
                                                    average={product.rating_avg}
                                                    count={product.rating_count}
                                                    size="sm"
                                                    className="product-card-rating"
                                                />

                                                <div className="price-row">
                                                    <span className="price-now">
                                                        {formatPrice(finalPrice)}
                                                    </span>

                                                    {promotion && (
                                                        <span className="price-old">
                                                            {formatPrice(product.price)}
                                                        </span>
                                                    )}
                                                </div>

                                                <div className="sold-bar">
                                                    <div className="sold-bar-track">
                                                        <div
                                                            className="sold-bar-fill"
                                                            style={{ width: `${sold.percent}%` }}
                                                        />
                                                    </div>
                                                    <span className="sold-bar-label">{sold.label}</span>
                                                </div>

                                                <button
                                                    className="buy-btn"
                                                    onClick={(e) => {
                                                        e.preventDefault();
                                                        navigate(`/products/${product.id}`);
                                                    }}
                                                >
                                                    {homeText.buy_now}
                                                </button>
                                            </div>
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                        {totalRecommendPages > 1 && (
                            <div className="recommendation-pagination">
                                <button
                                    type="button"
                                    className="recommend-page-btn"
                                    disabled={safeRecommendPage === 1}
                                    onClick={() => goToRecommendPage(safeRecommendPage - 1)}
                                >
                                    ❮
                                </button>

                                {Array.from({ length: totalRecommendPages }, (_, index) => {
                                    const page = index + 1;

                                    return (
                                        <button
                                            type="button"
                                            key={`recommend-page-${page}`}
                                            className={`recommend-page-btn ${safeRecommendPage === page ? 'active' : ''}`}
                                            onClick={() => goToRecommendPage(page)}
                                        >
                                            {page}
                                        </button>
                                    );
                                })}

                                <button
                                    type="button"
                                    className="recommend-page-btn"
                                    disabled={safeRecommendPage === totalRecommendPages}
                                    onClick={() => goToRecommendPage(safeRecommendPage + 1)}
                                >
                                    ❯
                                </button>
                            </div>
                        )}
                    </section>
                )}
                {/* ===== TẠI SAO CHỌN CHÚNG TÔI ===== */}
                <div className="why-choose-us">
                    <div className="section-header">
                        <h2>{homeText.why_us}</h2>
                        <p>{homeText.why_us_sub}</p>
                    </div>
                    <div className="why-grid">
                        <div className="why-card">
                            <div className="why-icon">
                                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                                    <path d="M12 3l7 3v6c0 5-3.5 7.5-7 9-3.5-1.5-7-4-7-9V6l7-3z" />
                                </svg>
                            </div>
                            <h3>{homeText.why_authentic}</h3>
                            <p>{homeText.why_authentic_desc}</p>
                        </div>
                        <div className="why-card">
                            <div className="why-icon">
                                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                                    <path d="M3 16V7a1 1 0 0 1 1-1h10v10" />
                                    <path d="M14 10h4l3 3v3h-7" />
                                    <circle cx="7" cy="18" r="1.8" />
                                    <circle cx="17.5" cy="18" r="1.8" />
                                </svg>
                            </div>
                            <h3>{homeText.why_ship}</h3>
                            <p>{homeText.why_ship_desc}</p>
                        </div>
                        <div className="why-card">
                            <div className="why-icon">
                                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                                    <path d="M20.6 12.4 12.7 4.5a2 2 0 0 0-1.4-.6H5a1 1 0 0 0-1 1v6.3c0 .5.2 1 .6 1.4l7.9 7.9a2 2 0 0 0 2.8 0l5.3-5.3a2 2 0 0 0 0-2.8Z" />
                                    <circle cx="8" cy="8" r="1.3" />
                                </svg>
                            </div>
                            <h3>{homeText.why_promo}</h3>
                            <p>{homeText.why_promo_desc}</p>
                        </div>
                        <div className="why-card">
                            <div className="why-icon">
                                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                                    <path d="M3 11a9 9 0 0 1 18 0" />
                                    <path d="M21 12v3a2 2 0 0 1-2 2h-1" />
                                    <rect x="3" y="11" width="4" height="6" rx="1.5" />
                                    <rect x="17" y="11" width="4" height="6" rx="1.5" />
                                </svg>
                            </div>
                            <h3>{homeText.why_support}</h3>
                            <p>{homeText.why_support_desc}</p>
                        </div>
                    </div>
                </div>
            </main>

            <VoucherDetailModal
                voucher={selectedVoucher}
                onClose={() => setSelectedVoucher(null)}
                onUseNow={(voucher) => {
                    setSelectedVoucher(null);
                    navigate(`/voucher/${voucher.id}/products`);
                }}
            />

            <Footer />
        </>
    );
}

export default Home;
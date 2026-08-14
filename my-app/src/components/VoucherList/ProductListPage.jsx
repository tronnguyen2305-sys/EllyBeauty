import { useEffect, useState, useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import "./ProductListPage.css";
import Header from "../Header/Header";
import Footer from "../Footer/Footer";
import { addToCart } from "../../services/cartService";
import { increaseCartCount } from "../../services/cartEvents";
import RatingStars from "../RatingStars/RatingStars";
import { API_URL, BACKEND_URL as API_ORIGIN } from '../../config/environment';
import { useTranslation } from '../../hooks/useTranslation';
import { useLocalizedField } from '../../hooks/useLocalizedField';
const PAGE_SIZE = 12;

function ProductListPage({ type }) {
    const { value } = useParams();
    const { language, tr } = useTranslation();
    const { getField } = useLocalizedField();
    const locale = language === 'en' ? 'en-US' : 'vi-VN';

    // Lấy trực tiếp field VI/EN từ dữ liệu database.
    // VI: name / description (hoặc alias name_vi / description_vi từ backend)
    // EN: name_en / description_en. Nếu EN rỗng thì fallback về VI.
    const getDbLocalizedField = (item, field) => {
        if (!item) return '';

        const viValue =
            item[`${field}_vi`] ??
            item[field] ??
            '';

        const enValue =
            item[`${field}_en`] ??
            '';

        if (language === 'en' && String(enValue || '').trim() !== '') {
            return enValue;
        }

        return viValue;
    };

    const getProductName = (product) =>
        getDbLocalizedField(product, 'name');

    const getProductDescription = (product) =>
        getDbLocalizedField(product, 'description');
    const [products, setProducts] = useState([]);
    const [allCategories, setAllCategories] = useState([]);
    const [voucherInfo, setVoucherInfo] = useState(null);
    const [promotionInfo, setPromotionInfo] = useState(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [filterOpen, setFilterOpen] = useState(false);

    // Filters – dùng Set để checkbox multi-select
    const [selectedBrands, setSelectedBrands] = useState(new Set());
    const [selectedCategories, setSelectedCategories] = useState(new Set());
    const [priceSort, setPriceSort] = useState("");
    const [selectedRating, setSelectedRating] = useState("");
    const [maxPrice, setMaxPrice] = useState(5000000);
    const [priceRange, setPriceRange] = useState(5000000);

    // Phân trang
    const [currentPage, setCurrentPage] = useState(1);

    const withLanguage = (url) => `${url}${url.includes('?') ? '&' : '?'}lang=${encodeURIComponent(language)}`;

    const getApiUrl = () => {
        if (type === "all") {
            return withLanguage(`${API_URL}/products/all?per_page=100`);
        }

        if (type === "voucher") {
            return withLanguage(`${API_URL}/vouchers/${value}/products`);
        }

        if (type === "flashsale") {
            return withLanguage(`${API_URL}/flashsale/products`);
        }

        if (type === "promotion") {
            return withLanguage(`${API_URL}/promotions/${value}/products`);
        }

        if (type === "category") {
            return withLanguage(`${API_URL}/categories/${value}/products`);
        }

        if (type === "brand") {
            return withLanguage(`${API_URL}/brands/${value}/products`);
        }

        if (type === "search") {
            return withLanguage(`${API_URL}/products/search/${value}`);
        }

        return withLanguage(`${API_URL}/products/all?per_page=100`);
    };
    const getPageTitle = () => {
        if (type === "flashsale") return "Flash Sale";
        if (type === "search") {
            return tr(`Kết quả tìm kiếm: "${value}"`, `Search results: "${value}"`);
        }
        if (type === "promotion") {
            const promoName = getField(promotionInfo, 'name');
            return promoName
                ? tr(`Sản phẩm khuyến mãi: ${promoName}`, `Promotion products: ${promoName}`)
                : tr('Sản phẩm thuộc chương trình khuyến mãi', 'Promotion products');
        }
        if (type === "voucher") {
            return voucherInfo?.code
                ? tr(`Sản phẩm áp dụng mã ${voucherInfo.code}`, `Products for code ${voucherInfo.code}`)
                : tr('Sản phẩm áp dụng voucher', 'Voucher products');
        }
        if (type === 'category') return tr('Sản phẩm theo danh mục', 'Products by category');
        if (type === 'brand') return tr('Sản phẩm theo thương hiệu', 'Products by brand');
        return tr('Tất cả sản phẩm', 'All products');
    };

    useEffect(() => {
        setLoading(true);
        setLoadError('');
        setVoucherInfo(null);
        setPromotionInfo(null);

        fetch(getApiUrl(), { headers: { 'Accept-Language': language, Accept: 'application/json' } })
            .then(async (res) => {
                const data = await res.json();

                if (!res.ok) {
                    throw new Error(data?.message || tr('Không tải được sản phẩm.', 'Unable to load products.'));
                }

                return data;
            })
            .then((data) => {
                const productData = Array.isArray(data)
                    ? data
                    : data.products || data.data || [];
                const safeProductData = Array.isArray(productData)
                    ? productData
                    : [];

                setProducts(safeProductData);
                setVoucherInfo(type === 'voucher' ? data.voucher || null : null);
                setPromotionInfo(type === 'promotion' ? data.promotion || null : null);

                const prices = safeProductData.map((p) => Number(p.price) || 0);
                const topPrice = prices.length ? Math.max(...prices) : 5000000;
                const rounded = Math.ceil(topPrice / 500000) * 500000;
                setMaxPrice(rounded);
                setPriceRange(rounded);
                setCurrentPage(1);
            })
            .catch((err) => {
                console.error(err);
                setProducts([]);
                setLoadError(err.message || tr('Không tải được sản phẩm.', 'Unable to load products.'));
            })
            .finally(() => setLoading(false));
    }, [type, value, language]);

    useEffect(() => {
        fetch(withLanguage(`${API_URL}/menu`), { headers: { 'Accept-Language': language, Accept: 'application/json' } })
            .then((res) => res.json())
            .then((data) => {
                const menuData = Array.isArray(data) ? data : data.data || [];
                const childCategories = menuData.flatMap((item) =>
                    item.children ? item.children : []
                );
                setAllCategories(childCategories);
            })
            .catch((err) => console.error(err));
    }, [language]);

    useEffect(() => {
        const mediaQuery = window.matchMedia('(max-width: 900px)');

        const closeFilterOnDesktop = (event) => {
            if (!event.matches) setFilterOpen(false);
        };

        const closeFilterOnEscape = (event) => {
            if (event.key === 'Escape') setFilterOpen(false);
        };

        document.body.classList.toggle(
            'product-filter-lock',
            filterOpen && mediaQuery.matches
        );

        mediaQuery.addEventListener?.('change', closeFilterOnDesktop);
        document.addEventListener('keydown', closeFilterOnEscape);

        return () => {
            document.body.classList.remove('product-filter-lock');
            mediaQuery.removeEventListener?.('change', closeFilterOnDesktop);
            document.removeEventListener('keydown', closeFilterOnEscape);
        };
    }, [filterOpen]);

    useEffect(() => {
        setFilterOpen(false);
    }, [type, value]);

    /* ──── Helpers ──── */
    const getProductBrandId = (p) => String(p.brand_id || p.brand?.id || "");
    const getProductCategoryId = (p) => String(p.category_id || p.category?.id || "");

    const getAverageRating = (product) => {
        if (!product.reviews?.length) return 0;
        return product.reviews.reduce((s, r) => s + Number(r.rating || 0), 0) / product.reviews.length;
    };

    const getImageUrl = (product) => {
        const image = product.image || product.images?.[0]?.image_url || product.images?.[0]?.image;
        if (!image) return "/no-image.png";
        if (image.startsWith("http")) return image;
        return `${API_ORIGIN}/storage/${String(image).replace(/^storage\//, "")}`;
    };

    const getFinalPrice = (product) => {
        const base = Number(product.price || 0);
        const promo = product.promotions?.[0];
        if (!promo) return base;
        if (promo.discount_type === "percent") return base * (1 - Number(promo.discount_value) / 100);
        return base - Number(promo.discount_value || 0);
    };

    const getDiscountBadge = (product) => {
        const promo = product.promotions?.[0];
        if (!promo) return null;
        if (promo.discount_type === "percent") return `-${parseInt(promo.discount_value)}%`;
        const base = Number(product.price || 1);
        return `-${Math.round((Number(promo.discount_value) / base) * 100)}%`;
    };

    /* ──── Sidebar filter lists ──── */
    const filterBrands = useMemo(() => [
        ...new Map(
            products
                .map((p) => {
                    const id = p.brand_id || p.brand?.id;
                    const name = getField(p.brand, 'name') || getField(p, 'brand_name') || p.brand_name || p.brand?.name;
                    return id && name ? [String(id), { id: String(id), name }] : null;
                })
                .filter(Boolean)
        ).values(),
    ], [products, language]);

    const productCategoryIds = useMemo(() =>
        [...new Set(products.map(getProductCategoryId).filter(Boolean))],
        [products]);

    const filterCategories = useMemo(() =>
        allCategories.filter((c) => productCategoryIds.includes(String(c.id))),
        [allCategories, productCategoryIds]);

    /* ──── Toggle helpers ──── */
    const toggleSet = (setter, key) =>
        setter((prev) => {
            const next = new Set(prev);
            next.has(key) ? next.delete(key) : next.add(key);
            return next;
        });

    /* ──── Filtered + sorted products ──── */
    const filteredProducts = useMemo(() => {
        return [...products]
            .filter((p) => !selectedBrands.size || selectedBrands.has(getProductBrandId(p)))
            .filter((p) => !selectedCategories.size || selectedCategories.has(getProductCategoryId(p)))
            .filter((p) => Number(p.price) <= priceRange)
            .filter((p) => {
                if (!selectedRating) return true;
                const avg = getAverageRating(p);
                const r = Number(selectedRating);
                return r === 5 ? avg === 5 : avg >= r && avg < r + 1;
            })
            .sort((a, b) => {
                if (priceSort === "asc") return Number(a.price) - Number(b.price);
                if (priceSort === "desc") return Number(b.price) - Number(a.price);
                return 0;
            });
    }, [products, selectedBrands, selectedCategories, priceRange, selectedRating, priceSort]);

    /* ──── Pagination ──── */
    const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
    const pagedProducts = filteredProducts.slice(
        (currentPage - 1) * PAGE_SIZE,
        currentPage * PAGE_SIZE
    );

    const goToPage = (p) => {
        if (p < 1 || p > totalPages) return;
        setCurrentPage(p);
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const clearFilters = () => {
        setSelectedBrands(new Set());
        setSelectedCategories(new Set());
        setPriceSort("");
        setSelectedRating("");
        setPriceRange(maxPrice);
        setCurrentPage(1);
    };

    const activeFilterCount =
        selectedBrands.size
        + selectedCategories.size
        + (selectedRating ? 1 : 0)
        + (priceRange < maxPrice ? 1 : 0);

    /* ──── Pagination numbers ──── */
    const pageNumbers = useMemo(() => {
        const nums = [];
        const delta = 2;
        for (let i = 1; i <= totalPages; i++) {
            if (i === 1 || i === totalPages || (i >= currentPage - delta && i <= currentPage + delta)) {
                nums.push(i);
            } else if (nums[nums.length - 1] !== "...") {
                nums.push("...");
            }
        }
        return nums;
    }, [totalPages, currentPage]);
    const handleAddToCart = async (productId) => {
        try {
            await addToCart(productId, 1);

            increaseCartCount(1);
        } catch (error) {
            alert(error.message || tr('Không thể thêm sản phẩm vào giỏ hàng.', 'Unable to add product to cart.'));
        }
    };
    return (
        <>
            <Header />

            <div className={`voucher-product-page ${filterOpen ? 'filter-open' : ''}`}>
                <button
                    type="button"
                    className={`product-filter-overlay ${filterOpen ? 'open' : ''}`}
                    onClick={() => setFilterOpen(false)}
                    aria-label={tr('Đóng bộ lọc sản phẩm', 'Close product filters')}
                    tabIndex={filterOpen ? 0 : -1}
                />

                {/* ──────────── SIDEBAR ──────────── */}
                <aside
                    id="product-filter-drawer"
                    className={`voucher-filter-sidebar ${filterOpen ? 'open' : ''}`}
                    aria-label={tr('Bộ lọc sản phẩm', 'Product filters')}
                >
                    <div className="sidebar-header">
                        <span className="sidebar-icon" aria-hidden="true">☰</span>
                        <div className="sidebar-header-copy">
                            <h3>{tr('BỘ LỌC TÌM KIẾM', 'SEARCH FILTERS')}</h3>
                            <p className="sidebar-sub">{tr('Tối ưu lựa chọn của bạn', 'Refine your selection')}</p>
                        </div>
                        <button
                            type="button"
                            className="filter-close-btn"
                            onClick={() => setFilterOpen(false)}
                            aria-label={tr('Đóng bộ lọc', 'Close filters')}
                        >
                            ×
                        </button>
                    </div>

                    {/* Danh mục */}
                    <div className="filter-section">
                        <h4>
                            <span className="filter-icon">🗂</span> {tr('Danh mục', 'Category')}
                        </h4>
                        {filterCategories.map((item) => (
                            <label key={`cat-${item.id}`} className="filter-label">
                                <input
                                    type="checkbox"
                                    checked={selectedCategories.has(String(item.id))}
                                    onChange={() => { toggleSet(setSelectedCategories, String(item.id)); setCurrentPage(1); }}
                                />
                                <span className="filter-custom-check" />
                                {getField(item, 'name') || item.category_name}
                            </label>
                        ))}
                    </div>

                    {/* Khoảng giá */}
                    <div className="filter-section">
                        <h4>
                            <span className="filter-icon">💰</span> {tr('Khoảng giá', 'Price range')}
                        </h4>
                        <div className="price-range-wrap">
                            <input
                                type="range"
                                min={0}
                                max={maxPrice}
                                step={50000}
                                value={priceRange}
                                className="price-slider"
                                onChange={(e) => { setPriceRange(Number(e.target.value)); setCurrentPage(1); }}
                            />
                            <div className="price-range-labels">
                                <span>0đ</span>
                                <span>{Number(priceRange).toLocaleString(locale)}đ</span>
                            </div>
                        </div>
                    </div>

                    {/* Thương hiệu */}
                    <div className="filter-section">
                        <h4>
                            <span className="filter-icon">🏷</span> {tr('Thương hiệu', 'Brand')}
                        </h4>
                        {filterBrands.map((item) => (
                            <label key={`brand-${item.id}`} className="filter-label">
                                <input
                                    type="checkbox"
                                    checked={selectedBrands.has(item.id)}
                                    onChange={() => { toggleSet(setSelectedBrands, item.id); setCurrentPage(1); }}
                                />
                                <span className="filter-custom-check" />
                                {item.name}
                            </label>
                        ))}
                    </div>

                    {/* Đánh giá */}
                    <div className="filter-section">
                        <h4>
                            <span className="filter-icon">⭐</span> {tr('Đánh giá', 'Rating')}
                        </h4>
                        {[5, 4, 3, 2, 1].map((star) => (
                            <label key={`rating-${star}`} className="filter-label">
                                <input
                                    type="radio"
                                    name="rating"
                                    value={star}
                                    checked={selectedRating === String(star)}
                                    onChange={(e) => { setSelectedRating(e.target.value); setCurrentPage(1); }}
                                />
                                <span className="filter-custom-radio" />
                                <span className="star-row">
                                    {"⭐".repeat(star)}
                                    {star < 5 && <span className="star-suffix"> {tr('trở lên', 'and up')}</span>}
                                </span>
                            </label>
                        ))}
                        <label className="filter-label">
                            <input
                                type="radio"
                                name="rating"
                                value=""
                                checked={selectedRating === ""}
                                onChange={(e) => { setSelectedRating(e.target.value); setCurrentPage(1); }}
                            />
                            <span className="filter-custom-radio" />
                            {tr('Tất cả đánh giá', 'All ratings')}
                        </label>
                    </div>

                    <button className="clear-filter-btn" onClick={clearFilters}>
                        {tr('Xóa bộ lọc', 'Clear filters')}
                    </button>

                    <button
                        type="button"
                        className="filter-apply-btn"
                        onClick={() => setFilterOpen(false)}
                    >
                        {tr(`Xem ${filteredProducts.length} sản phẩm`, `View ${filteredProducts.length} products`)}
                    </button>
                </aside>

                {/* ──────────── MAIN CONTENT ──────────── */}
                <main className="voucher-products-content">
                    {/* Breadcrumb */}
                    <nav className="breadcrumb">
                        <Link to="/">{tr('Trang chủ', 'Home')}</Link>
                        <span className="breadcrumb-sep">›</span>
                        <span>{tr('Sản phẩm', 'Products')}</span>
                    </nav>

                    <h1 className="page-title">{getPageTitle()}</h1>

                    {type === "voucher" && voucherInfo?.applicable_scope && (
                        <p className="voucher-products-description">
                            {getField(voucherInfo, 'applicable_scope') || voucherInfo.applicable_scope}
                        </p>
                    )}

                    <div className="product-mobile-filter-bar">
                        <button
                            type="button"
                            className="product-filter-toggle"
                            onClick={() => setFilterOpen(true)}
                            aria-controls="product-filter-drawer"
                            aria-expanded={filterOpen}
                        >
                            <span className="filter-hamburger" aria-hidden="true">
                                <i />
                                <i />
                                <i />
                            </span>
                            <span>{tr('Bộ lọc tìm kiếm', 'Search filters')}</span>
                            {activeFilterCount > 0 && (
                                <strong>{activeFilterCount}</strong>
                            )}
                        </button>
                    </div>

                    {loading && (
                        <div className="voucher-products-state">
                            {tr('Đang tải sản phẩm...', 'Loading products...')}
                        </div>
                    )}

                    {!loading && loadError && (
                        <div className="voucher-products-state error">
                            {loadError}
                        </div>
                    )}

                    {!loading && !loadError && products.length === 0 && (
                        <div className="voucher-products-state">
                            {tr('Chưa có sản phẩm phù hợp.', 'No matching products found.')}
                        </div>
                    )}

                    {/* Toolbar: đếm sản phẩm + sort */}
                    <div className="products-toolbar">
                        <p className="product-count">
                            {tr('Hiển thị', 'Showing')} <strong>{pagedProducts.length}</strong> {tr('trên', 'of')}{" "}
                            <strong>{filteredProducts.length}</strong> {tr('sản phẩm', 'products')}
                        </p>
                        <div className="sort-wrap">
                            <select
                                className="sort-select"
                                value={priceSort}
                                onChange={(e) => { setPriceSort(e.target.value); setCurrentPage(1); }}
                            >
                                <option value="">{tr('Phổ biến nhất', 'Most popular')}</option>
                                <option value="asc">{tr('Giá thấp đến cao', 'Price: low to high')}</option>
                                <option value="desc">{tr('Giá cao đến thấp', 'Price: high to low')}</option>
                            </select>
                        </div>
                    </div>

                    {/* Lưới sản phẩm */}
                    <div className="product-grid">
                        {pagedProducts.map((product) => {
                            const finalPrice = getFinalPrice(product);
                            const badge = getDiscountBadge(product);
                            const isHot = product.is_hot || product.hot || product.sold_count > 50;

                            return (
                                <Link
                                    to={`/products/${product.id}`}
                                    className="product-card"
                                    key={`product-${product.id}`}
                                    style={{ textDecoration: 'none' }}
                                >
                                    <div className="image-box">
                                        <img src={getImageUrl(product)} alt={getProductName(product) || product.name} />
                                        {badge && <span className="discount-badge">{badge}</span>}
                                        {isHot && <span className="hot-badge">{tr('Bán chạy', 'Best seller')}</span>}
                                    </div>

                                    <div className="content">
                                        {(product.brand_name || product.brand?.name) && (
                                            <span className="product-brand">
                                                {getField(product.brand, 'name') || getField(product, 'brand_name') || product.brand_name || product.brand?.name}
                                            </span>
                                        )}

                                        <div className="content-name">
                                            <h2>{getProductName(product) || product.name}</h2>
                                        </div>

                                        <RatingStars
                                            average={product.rating_avg}
                                            count={product.rating_count}
                                            size="sm"
                                            className="product-card-rating"
                                        />

                                        <div className="price-row">
                                            <span className="price-now">
                                                {finalPrice.toLocaleString(locale)}đ
                                            </span>
                                            {product.promotions?.[0] && (
                                                <span className="price-old">
                                                    {Number(product.price).toLocaleString(locale)}đ
                                                </span>
                                            )}
                                        </div>

                                        <div className="voucher-product-actions">
                                            <button
                                                type="button"
                                                className="buy-btn"
                                                onClick={(e) => e.stopPropagation()}
                                            >
                                                {tr('Mua ngay', 'Buy now')}
                                            </button>
                                            <button
                                                type="button"
                                                className="cart-btn"
                                                aria-label={tr('Thêm vào giỏ', 'Add to cart')}
                                                onClick={(e) => {
                                                    e.preventDefault();
                                                    e.stopPropagation();
                                                    handleAddToCart(product.id);
                                                }}
                                            >
                                                🛒
                                            </button>
                                        </div>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>

                    {/* Phân trang */}
                    {totalPages > 1 && (
                        <div className="pagination">
                            <button
                                className="page-btn prev"
                                onClick={() => goToPage(currentPage - 1)}
                                disabled={currentPage === 1}
                            >
                                ‹
                            </button>

                            {pageNumbers.map((num, i) =>
                                num === "..." ? (
                                    <span key={`ellipsis-${i}`} className="page-ellipsis">…</span>
                                ) : (
                                    <button
                                        key={`page-${num}`}
                                        className={`page-btn ${currentPage === num ? "active" : ""}`}
                                        onClick={() => goToPage(num)}
                                    >
                                        {num}
                                    </button>
                                )
                            )}

                            <button
                                className="page-btn next"
                                onClick={() => goToPage(currentPage + 1)}
                                disabled={currentPage === totalPages}
                            >
                                ›
                            </button>
                        </div>
                    )}
                </main>
            </div>

            <Footer />
        </>
    );
}

export default ProductListPage;
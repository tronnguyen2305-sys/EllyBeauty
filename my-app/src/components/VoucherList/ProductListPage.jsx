import { useEffect, useState, useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import "./ProductListPage.css";
import Header from "../Header/Header";
import Footer from "../Footer/Footer";
import { addToCart } from "../../services/cartService";
import { increaseCartCount } from "../../services/cartEvents";
import RatingStars from "../RatingStars/RatingStars";
const PAGE_SIZE = 12;
const API_URL = (
    import.meta.env.VITE_API_URL
    || 'http://127.0.0.1:8000/api'
).replace(/\/+$/, '');
const API_ORIGIN = API_URL.replace(/\/api$/, '');

function ProductListPage({ type }) {
    const { value } = useParams();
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

    const getApiUrl = () => {
        if (type === "all") {
            return `${API_URL}/products/all?per_page=100`;
        }

        if (type === "voucher") {
            return `${API_URL}/vouchers/${value}/products`;
        }

        if (type === "flashsale") {
            return `${API_URL}/flashsale/products`;
        }

        if (type === "promotion") {
            return `${API_URL}/promotions/${value}/products`;
        }

        if (type === "category") {
            return `${API_URL}/categories/${value}/products`;
        }

        if (type === "brand") {
            return `${API_URL}/brands/${value}/products`;
        }

        if (type === "search") {
            return `${API_URL}/products/search/${value}`;
        }

        return `${API_URL}/products/all?per_page=100`;
    };
    const getPageTitle = () => {
        if (type === "flashsale") return "Flash Sale";
        if (type === "search") return `Kết quả tìm kiếm: "${value}"`;
        if (type === "promotion") {
            return promotionInfo?.name
                ? `Sản phẩm khuyến mãi: ${promotionInfo.name}`
                : "Sản phẩm thuộc chương trình khuyến mãi";
        }
        if (type === "voucher") {
            return voucherInfo?.code
                ? `Sản phẩm áp dụng mã ${voucherInfo.code}`
                : "Sản phẩm áp dụng voucher";
        }
        return "Tất cả sản phẩm";
    };

    useEffect(() => {
        setLoading(true);
        setLoadError('');
        setVoucherInfo(null);
        setPromotionInfo(null);

        fetch(getApiUrl())
            .then(async (res) => {
                const data = await res.json();

                if (!res.ok) {
                    throw new Error(data?.message || 'Không tải được sản phẩm.');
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
                setLoadError(err.message || 'Không tải được sản phẩm.');
            })
            .finally(() => setLoading(false));
    }, [type, value]);

    useEffect(() => {
        fetch(`${API_URL}/menu`)
            .then((res) => res.json())
            .then((data) => {
                const menuData = Array.isArray(data) ? data : data.data || [];
                const childCategories = menuData.flatMap((item) =>
                    item.children ? item.children : []
                );
                setAllCategories(childCategories);
            })
            .catch((err) => console.error(err));
    }, []);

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
                    const name = p.brand_name || p.brand?.name;
                    return id && name ? [String(id), { id: String(id), name }] : null;
                })
                .filter(Boolean)
        ).values(),
    ], [products]);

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
            alert(error.message || "Không thể thêm sản phẩm vào giỏ hàng.");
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
                    aria-label="Đóng bộ lọc sản phẩm"
                    tabIndex={filterOpen ? 0 : -1}
                />

                {/* ──────────── SIDEBAR ──────────── */}
                <aside
                    id="product-filter-drawer"
                    className={`voucher-filter-sidebar ${filterOpen ? 'open' : ''}`}
                    aria-label="Bộ lọc sản phẩm"
                >
                    <div className="sidebar-header">
                        <span className="sidebar-icon" aria-hidden="true">☰</span>
                        <div className="sidebar-header-copy">
                            <h3>BỘ LỌC TÌM KIẾM</h3>
                            <p className="sidebar-sub">Tối ưu lựa chọn của bạn</p>
                        </div>
                        <button
                            type="button"
                            className="filter-close-btn"
                            onClick={() => setFilterOpen(false)}
                            aria-label="Đóng bộ lọc"
                        >
                            ×
                        </button>
                    </div>

                    {/* Danh mục */}
                    <div className="filter-section">
                        <h4>
                            <span className="filter-icon">🗂</span> Danh mục
                        </h4>
                        {filterCategories.map((item) => (
                            <label key={`cat-${item.id}`} className="filter-label">
                                <input
                                    type="checkbox"
                                    checked={selectedCategories.has(String(item.id))}
                                    onChange={() => { toggleSet(setSelectedCategories, String(item.id)); setCurrentPage(1); }}
                                />
                                <span className="filter-custom-check" />
                                {item.name || item.category_name}
                            </label>
                        ))}
                    </div>

                    {/* Khoảng giá */}
                    <div className="filter-section">
                        <h4>
                            <span className="filter-icon">💰</span> Khoảng giá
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
                                <span>{Number(priceRange).toLocaleString("vi-VN")}đ</span>
                            </div>
                        </div>
                    </div>

                    {/* Thương hiệu */}
                    <div className="filter-section">
                        <h4>
                            <span className="filter-icon">🏷</span> Thương hiệu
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
                            <span className="filter-icon">⭐</span> Đánh giá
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
                                    {star < 5 && <span className="star-suffix"> trở lên</span>}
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
                            Tất cả đánh giá
                        </label>
                    </div>

                    <button className="clear-filter-btn" onClick={clearFilters}>
                        Xóa bộ lọc
                    </button>

                    <button
                        type="button"
                        className="filter-apply-btn"
                        onClick={() => setFilterOpen(false)}
                    >
                        Xem {filteredProducts.length} sản phẩm
                    </button>
                </aside>

                {/* ──────────── MAIN CONTENT ──────────── */}
                <main className="voucher-products-content">
                    {/* Breadcrumb */}
                    <nav className="breadcrumb">
                        <Link to="/">Trang chủ</Link>
                        <span className="breadcrumb-sep">›</span>
                        <span>Sản phẩm</span>
                    </nav>

                    <h1 className="page-title">{getPageTitle()}</h1>

                    {type === "voucher" && voucherInfo?.applicable_scope && (
                        <p className="voucher-products-description">
                            {voucherInfo.applicable_scope}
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
                            <span>Bộ lọc tìm kiếm</span>
                            {activeFilterCount > 0 && (
                                <strong>{activeFilterCount}</strong>
                            )}
                        </button>
                    </div>

                    {loading && (
                        <div className="voucher-products-state">
                            Đang tải sản phẩm...
                        </div>
                    )}

                    {!loading && loadError && (
                        <div className="voucher-products-state error">
                            {loadError}
                        </div>
                    )}

                    {!loading && !loadError && products.length === 0 && (
                        <div className="voucher-products-state">
                            Chưa có sản phẩm nào được áp dụng voucher này.
                        </div>
                    )}

                    {/* Toolbar: đếm sản phẩm + sort */}
                    <div className="products-toolbar">
                        <p className="product-count">
                            Hiển thị <strong>{pagedProducts.length}</strong> trên{" "}
                            <strong>{filteredProducts.length}</strong> sản phẩm
                        </p>
                        <div className="sort-wrap">
                            <select
                                className="sort-select"
                                value={priceSort}
                                onChange={(e) => { setPriceSort(e.target.value); setCurrentPage(1); }}
                            >
                                <option value="">Phổ biến nhất</option>
                                <option value="asc">Giá thấp đến cao</option>
                                <option value="desc">Giá cao đến thấp</option>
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
                                        <img src={getImageUrl(product)} alt={product.name} />
                                        {badge && <span className="discount-badge">{badge}</span>}
                                        {isHot && <span className="hot-badge">Bán chạy</span>}
                                    </div>

                                    <div className="content">
                                        {(product.brand_name || product.brand?.name) && (
                                            <span className="product-brand">
                                                {product.brand_name || product.brand?.name}
                                            </span>
                                        )}

                                        <div className="content-name">
                                            <h2>{product.name}</h2>
                                        </div>

                                        <RatingStars
                                            average={product.rating_avg}
                                            count={product.rating_count}
                                            size="sm"
                                            className="product-card-rating"
                                        />

                                        <div className="price-row">
                                            <span className="price-now">
                                                {finalPrice.toLocaleString("vi-VN")}đ
                                            </span>
                                            {product.promotions?.[0] && (
                                                <span className="price-old">
                                                    {Number(product.price).toLocaleString("vi-VN")}đ
                                                </span>
                                            )}
                                        </div>

                                        <div className="voucher-product-actions">
                                            <button
                                                type="button"
                                                className="buy-btn"
                                                onClick={(e) => e.stopPropagation()}
                                            >
                                                Mua ngay
                                            </button>
                                            <button
                                                type="button"
                                                className="cart-btn"
                                                aria-label="Thêm vào giỏ"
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
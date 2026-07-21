import { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import "./ProductDetailPage.css";
import Header from "../../components/Header/Header";
import Footer from "../../components/Footer/Footer";
import { addToCart } from "../../services/cartService";  // ← kết nối giỏ hàng
import { increaseCartCount } from "../../services/cartEvents";
const TABS = [
    { key: "description", label: "Mô tả sản phẩm" },
    { key: "ingredients", label: "Thành phần" },
    { key: "usage", label: "Hướng dẫn sử dụng" },
];

function ProductDetailPage() {
    const { id } = useParams();
    const navigate = useNavigate();

    const [product, setProduct] = useState(null);
    const [related, setRelated] = useState([]);
    const [activeImage, setActiveImage] = useState(0);
    const [quantity, setQuantity] = useState(1);
    const [activeTab, setActiveTab] = useState("description");
    const [addedToCart, setAddedToCart] = useState(false);
    const [cartError, setCartError] = useState(null);   // ← lỗi khi thêm giỏ
    const [loading, setLoading] = useState(true);

    /* ── Fetch sản phẩm ── */
    useEffect(() => {
        setLoading(true);
        setActiveImage(0);
        setQuantity(1);
        setActiveTab("description");

        fetch(`https://ellybeauty-api.onrender.com/api/products/${id}`)
            .then((r) => r.json())
            .then((data) => {
                const p = data?.data || data;
                setProduct(p);
                setLoading(false);

                const catId = p?.category_id || p?.category?.id;
                const relUrl = catId
                    ? `https://ellybeauty-api.onrender.com/api/categories/${catId}/products`
                    : `https://ellybeauty-api.onrender.com/api/products`;

                fetch(relUrl)
                    .then((r) => r.json())
                    .then((d) => {
                        const list = Array.isArray(d) ? d : d.data || [];
                        setRelated(list.filter((x) => String(x.id) !== String(id)).slice(0, 6));
                    })
                    .catch(() => { });
            })
            .catch(() => setLoading(false));
    }, [id]);

    /* ── Helpers ── */
    const getImages = () => {
        if (!product) return [];
        const imgs = product.images || [];
        if (imgs.length) return imgs.map((i) => i.image_url || i.image);
        if (product.image) return [product.image];
        return ["/no-image.png"];
    };

    const resolveUrl = (src) => {
        if (!src) return "/no-image.png";
        if (src.startsWith("http")) return src;
        return `https://ellybeauty-api.onrender.com/storage/${src}`;
    };

    const getPromotion = () => product?.promotions?.[0] || null;
    const getFinalPrice = () => {
        const base = Number(product?.price || 0);
        const promo = getPromotion();
        if (!promo) return base;
        if (promo.discount_type === "percent")
            return base * (1 - Number(promo.discount_value) / 100);
        return base - Number(promo.discount_value || 0);
    };
    const getDiscountPercent = () => {
        const promo = getPromotion();
        if (!promo) return null;
        if (promo.discount_type === "percent") return parseInt(promo.discount_value);
        const base = Number(product?.price || 1);
        return Math.round((Number(promo.discount_value) / base) * 100);
    };
    const getRelatedFinalPrice = (p) => {
        const base = Number(p?.price || 0);
        const promo = p?.promotions?.[0];
        if (!promo) return base;
        if (promo.discount_type === "percent") return base * (1 - Number(promo.discount_value) / 100);
        return base - Number(promo.discount_value || 0);
    };
    const getRelatedImageUrl = (p) => {
        const img = p?.image || p?.images?.[0]?.image_url || p?.images?.[0]?.image;
        return resolveUrl(img);
    };

    const handleQty = (delta) => setQuantity((q) => Math.max(1, q + delta));

    /* ── Thêm vào giỏ hàng – gọi cartService ── */
    const handleAddToCart = async () => {
        setCartError(null);

        try {
            await addToCart(product.id, quantity);

            increaseCartCount(quantity);

            setAddedToCart(true);
            setTimeout(() => setAddedToCart(false), 2000);
        } catch (e) {
            setCartError(e.message || "Không thể thêm vào giỏ hàng.");
            setTimeout(() => setCartError(null), 3000);
        }
    };

    /* ── Mua ngay: thêm giỏ rồi chuyển trang ── */
    const handleBuyNow = async () => {
        setCartError(null);

        try {
            await addToCart(product.id, quantity);

            increaseCartCount(quantity);

            navigate("/cart");
        } catch (e) {
            setCartError(e.message || "Không thể thêm vào giỏ hàng.");
            setTimeout(() => setCartError(null), 3000);
        }
    };

    /* ── Breadcrumb ── */
    const breadcrumbs = [
        { label: "Trang chủ", href: "/" },
        product?.category?.name
            ? { label: product.category.name, href: `/products/category/${product?.category?.id}` }
            : null,
        { label: product?.name, href: null },
    ].filter(Boolean);

    /* ── Tab content ── */
    const renderTabContent = () => {
        if (activeTab === "description") {
            return (
                <div className="tab-content-inner">
                    <div className="tab-text">
                        <p className="tab-lead">
                            {product?.name} được thiết kế đặc biệt cho làn da đã quen với dưỡng chất chuyên sâu,
                            cung cấp một giải pháp chống lão hóa mạnh mẽ. Công thức giúp thúc
                            đẩy quá trình thay mới tế bào, kích thích sản sinh collagen tự nhiên.
                        </p>
                        <ul className="tab-list">
                            <li>Giảm thiểu nếp nhăn và rãnh nhăn sâu.</li>
                            <li>Cải thiện kết cấu da, giúp da mịn màng hơn.</li>
                            <li>Làm mờ các vết thâm nám, tàn nhang do ánh nắng.</li>
                            <li>Kiểm soát bã nhờn và se khít lỗ chân lông hiệu quả.</li>
                        </ul>
                        {product?.description && (
                            <div
                                className="tab-description-html"
                                dangerouslySetInnerHTML={{ __html: product.description }}
                            />
                        )}
                    </div>
                    <div className="tab-image-wrap">
                        <img
                            src={resolveUrl(getImages()[1] || getImages()[0])}
                            alt="Mô tả sản phẩm"
                        />
                    </div>
                </div>
            );
        }
        if (activeTab === "ingredients") {
            return (
                <div className="tab-content-simple">
                    {product?.ingredients ? (
                        <div dangerouslySetInnerHTML={{ __html: product.ingredients }} />
                    ) : (
                        <p className="tab-empty">Thông tin thành phần đang được cập nhật.</p>
                    )}
                </div>
            );
        }
        if (activeTab === "usage") {
            return (
                <div className="tab-content-simple">
                    {product?.usage ? (
                        <div dangerouslySetInnerHTML={{ __html: product.usage }} />
                    ) : (
                        <p className="tab-empty">Hướng dẫn sử dụng đang được cập nhật.</p>
                    )}
                </div>
            );
        }
        return null;
    };

    const TAG_COLORS = ["#0ea5e9", "#8b5cf6", "#10b981", "#f59e0b", "#e11d48", "#1d4ed8"];
    const tagColor = (idx) => TAG_COLORS[idx % TAG_COLORS.length];

    if (loading) {
        return (
            <>
                <Header />
                <div className="pdp-loading">
                    <div className="pdp-spinner" />
                    <p>Đang tải sản phẩm…</p>
                </div>
                <Footer />
            </>
        );
    }

    if (!product) {
        return (
            <>
                <Header />
                <div className="pdp-not-found">
                    <h2>Không tìm thấy sản phẩm</h2>
                    <Link to="/" className="pdp-back-link">← Quay về trang chủ</Link>
                </div>
                <Footer />
            </>
        );
    }

    const images = getImages();
    const finalPrice = getFinalPrice();
    const discountPct = getDiscountPercent();
    const promo = getPromotion();

    return (
        <>
            <Header />

            <div className="pdp-wrapper">

                {/* ── Breadcrumb ── */}
                <nav className="pdp-breadcrumb">
                    {breadcrumbs.map((crumb, i) => (
                        <span key={i} className="pdp-breadcrumb-item">
                            {i > 0 && <span className="pdp-breadcrumb-sep">›</span>}
                            {crumb.href
                                ? <Link to={crumb.href}>{crumb.label}</Link>
                                : <span className="pdp-breadcrumb-current">{crumb.label}</span>
                            }
                        </span>
                    ))}
                </nav>

                {/* ── Main product block ── */}
                <div className="pdp-main">

                    {/* Left: gallery */}
                    <div className="pdp-gallery">
                        <div className="pdp-main-image">
                            <img src={resolveUrl(images[activeImage])} alt={product.name} />
                            {discountPct && (
                                <span className="pdp-image-badge">-{discountPct}%</span>
                            )}
                        </div>
                        {images.length > 1 && (
                            <div className="pdp-thumbnails">
                                {images.map((img, i) => (
                                    <button
                                        key={i}
                                        className={`pdp-thumb ${activeImage === i ? "active" : ""}`}
                                        onClick={() => setActiveImage(i)}
                                    >
                                        <img src={resolveUrl(img)} alt={`Ảnh ${i + 1}`} />
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Right: info */}
                    <div className="pdp-info">

                        {(product.brand?.name || product.brand_name) && (
                            <span className="pdp-brand">
                                {product.brand?.name || product.brand_name}
                            </span>
                        )}

                        <h1 className="pdp-name">{product.name}</h1>

                        {/* Price row */}
                        <div className="pdp-price-row">
                            <span className="pdp-price-now">
                                {finalPrice.toLocaleString("vi-VN")}đ
                            </span>
                            {promo && (
                                <span className="pdp-price-old">
                                    {Number(product.price).toLocaleString("vi-VN")}đ
                                </span>
                            )}
                            {discountPct && (
                                <span className="pdp-discount-pill">-{discountPct}%</span>
                            )}
                        </div>

                        {/* Short description */}
                        {product.short_description ? (
                            <p className="pdp-short-desc">{product.short_description}</p>
                        ) : (
                            <p className="pdp-short-desc">
                                Kem dưỡng tái tạo da chuyên sâu chứa nồng độ tinh khiết, giúp cải
                                thiện rõ rệt các nếp nhăn, thu nhỏ lỗ chân lông và làm đều màu da.
                                Công thức độc quyền kết hợp Ceramide và Bisabolol giúp giảm thiểu
                                kích ứng, mang lại làn da rạng rỡ và khoẻ mạnh.
                            </p>
                        )}

                        {/* Quantity */}
                        <div className="pdp-qty-row">
                            <span className="pdp-qty-label">SỐ LƯỢNG:</span>
                            <div className="pdp-qty-control">
                                <button onClick={() => handleQty(-1)} disabled={quantity <= 1}>−</button>
                                <span>{quantity}</span>
                                <button onClick={() => handleQty(1)}>+</button>
                            </div>
                        </div>

                        {/* Lỗi giỏ hàng */}
                        {cartError && (
                            <p className="pdp-cart-error">{cartError}</p>
                        )}

                        {/* CTA buttons */}
                        <div className="pdp-actions">
                            <button className="pdp-btn-buy" onClick={handleBuyNow}>
                                ⚡ MUA NGAY
                            </button>
                            <button
                                className={`pdp-btn-cart ${addedToCart ? "added" : ""}`}
                                onClick={handleAddToCart}
                            >
                                🛒 {addedToCart ? "ĐÃ THÊM!" : "THÊM VÀO GIỎ HÀNG"}
                            </button>
                        </div>

                        {/* Trust badges */}
                        <div className="pdp-trust">
                            <div className="pdp-trust-item">
                                <span className="pdp-trust-icon">🛡</span>
                                Cam kết chính hãng 100%
                            </div>
                            <div className="pdp-trust-item">
                                <span className="pdp-trust-icon">🚚</span>
                                Giao hàng nhanh toàn quốc
                            </div>
                        </div>
                    </div>
                </div>

                {/* ── Tabs ── */}
                <div className="pdp-tabs-section">
                    <div className="pdp-tab-bar">
                        {TABS.map((tab) => (
                            <button
                                key={tab.key}
                                className={`pdp-tab-btn ${activeTab === tab.key ? "active" : ""}`}
                                onClick={() => setActiveTab(tab.key)}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                    <div className="pdp-tab-content">
                        {renderTabContent()}
                    </div>
                </div>

                {/* ── Sản phẩm tương tự ── */}
                {related.length > 0 && (
                    <div className="pdp-related">
                        <div className="pdp-related-head">
                            <h2>Sản phẩm tương tự</h2>
                            <Link
                                to={`/products/category/${product?.category?.id || ""}`}
                                className="pdp-see-all"
                            >
                                Xem tất cả →
                            </Link>
                        </div>

                        <div className="pdp-related-grid">
                            {related.map((p, idx) => {
                                const rPrice = getRelatedFinalPrice(p);
                                const hasPromo = !!p?.promotions?.[0];
                                const isHot = p.is_hot || p.hot || p.sold_count > 50;
                                const catTag = p.category?.name || p.category_name || "";

                                return (
                                    <Link
                                        to={`/products/${p.id}`}
                                        key={p.id}
                                        className="related-card"
                                    >
                                        <div className="related-image-box">
                                            <img src={getRelatedImageUrl(p)} alt={p.name} />
                                            {isHot && <span className="related-hot-badge">HOT</span>}
                                            <button
                                                type="button"
                                                className="related-wish-btn"
                                                onClick={(e) => { e.preventDefault(); }}
                                                aria-label="Yêu thích"
                                            >
                                                ♡
                                            </button>
                                        </div>
                                        <div className="related-content">
                                            {catTag && (
                                                <span
                                                    className="related-cat-tag"
                                                    style={{ color: tagColor(idx) }}
                                                >
                                                    {catTag.toUpperCase()}
                                                </span>
                                            )}
                                            <h3>{p.name}</h3>
                                            <div className="related-price-row">
                                                <span className="related-price-now">
                                                    {rPrice.toLocaleString("vi-VN")}đ
                                                </span>
                                                {hasPromo && (
                                                    <span className="related-price-old">
                                                        {Number(p.price).toLocaleString("vi-VN")}đ
                                                    </span>
                                                )}
                                            </div>
                                            {/* Mua ngay trực tiếp từ card sản phẩm tương tự */}
                                            <button
                                                type="button"
                                                className="related-buy-btn"
                                                onClick={async (e) => {
                                                    e.preventDefault();
                                                    try {
                                                        await addToCart(p.id, 1);

                                                        increaseCartCount(1);

                                                        navigate("/cart");
                                                    } catch { }
                                                }}
                                            >
                                                🛒 Mua ngay
                                            </button>
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>

            <Footer />
        </>
    );
}

export default ProductDetailPage;
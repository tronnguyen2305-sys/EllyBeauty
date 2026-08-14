import { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import "./ProductDetailPage.css";
import Header from "../../components/Header/Header";
import Footer from "../../components/Footer/Footer";
import { addToCart } from "../../services/cartService";  // ← kết nối giỏ hàng
import { increaseCartCount } from "../../services/cartEvents";
import RatingStars from "../../components/RatingStars/RatingStars";
import {
    getProductReviews,
    submitProductReview,
    getReviewEligibility,
} from "../../services/reviewService";
import { API_URL as API_BASE, BACKEND_URL as BACKEND_BASE } from '../../config/environment';
import { useTranslation } from '../../hooks/useTranslation';
import { useLocalizedField } from '../../hooks/useLocalizedField';
const TABS = [
    { key: "description" },
    { key: "ingredients" },
    { key: "usage" },
];


const normalizeContentText = (value) => {
    if (value === null || value === undefined) return "";

    const raw = String(value).trim();
    if (!raw) return "";

    if (typeof DOMParser === "undefined") {
        return raw
            .replace(/<br\s*\/?\s*>/gi, "\n")
            .replace(/<[^>]+>/g, "")
            .replace(/\r\n?/g, "\n")
            .trim();
    }

    const htmlWithBreaks = raw
        .replace(/<br\s*\/?\s*>/gi, "\n")
        .replace(/<\/(p|div|li|ul|ol|h[1-6]|section|article)>/gi, "\n");

    const documentValue = new DOMParser().parseFromString(
        htmlWithBreaks,
        "text/html"
    );

    return (documentValue.body.textContent || "")
        .replace(/\u00a0/g, " ")
        .replace(/\r\n?/g, "\n")
        .replace(/[ \t]+/g, " ")
        .replace(/\n[ \t]+/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
};

const buildContentBlocks = (content) => {
    const text = normalizeContentText(content);
    if (!text) return [];

    const lines = text.split("\n");
    const blocks = [];
    let bullets = [];

    const flushBullets = () => {
        if (!bullets.length) return;
        blocks.push({ type: "list", items: bullets });
        bullets = [];
    };

    lines.forEach((rawLine) => {
        const line = rawLine.trim();

        if (!line) {
            flushBullets();
            return;
        }

        const bulletMatch = line.match(
            /^(?:[-–—+•●▪◦°]|\d+[.)])\s*(.+)$/u
        );

        if (bulletMatch) {
            bullets.push(bulletMatch[1].trim());
            return;
        }

        flushBullets();

        const colonIndex = line.indexOf(":");
        const label = colonIndex > 0 ? line.slice(0, colonIndex).trim() : "";
        const value = colonIndex > 0 ? line.slice(colonIndex + 1).trim() : "";

        if (label && label.length <= 70 && value) {
            blocks.push({ type: "label", label, value });
            return;
        }

        if (
            line.length <= 90 &&
            (line.endsWith(":") || /^[A-ZÀ-Ỹ0-9][A-ZÀ-Ỹ0-9 \-/]+$/u.test(line))
        ) {
            blocks.push({ type: "heading", text: line.replace(/:$/, "") });
            return;
        }

        blocks.push({ type: "paragraph", text: line });
    });

    flushBullets();
    return blocks;
};

function ProductContent({ content, emptyMessage }) {
    const blocks = buildContentBlocks(content);

    if (!blocks.length) {
        return <p className="tab-empty">{emptyMessage}</p>;
    }

    return (
        <div className="product-detail-rich-text">
            {blocks.map((block, index) => {
                if (block.type === "list") {
                    return (
                        <ul key={`list-${index}`}>
                            {block.items.map((item, itemIndex) => (
                                <li key={`${index}-${itemIndex}`}>{item}</li>
                            ))}
                        </ul>
                    );
                }

                if (block.type === "heading") {
                    return <h4 key={`heading-${index}`}>{block.text}</h4>;
                }

                if (block.type === "label") {
                    return (
                        <p key={`label-${index}`} className="detail-labeled-line">
                            <strong>{block.label}:</strong> {block.value}
                        </p>
                    );
                }

                return <p key={`paragraph-${index}`}>{block.text}</p>;
            })}
        </div>
    );
}

function ProductDetailPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { language, tr } = useTranslation();
    const { getField } = useLocalizedField();
    const locale = language === 'en' ? 'en-US' : 'vi-VN';

    // Chọn trực tiếp dữ liệu song ngữ của products trong DB.
    // Ưu tiên alias *_vi do ProductController trả về, sau đó field gốc.
    // Khi chọn EN, dùng *_en; nếu chưa có dữ liệu EN thì fallback VI.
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

    const getProductName = (item) =>
        getDbLocalizedField(item, 'name');

    const getProductDescription = (item) =>
        getDbLocalizedField(item, 'description');

    const [product, setProduct] = useState(null);
    const [related, setRelated] = useState([]);
    const [activeImage, setActiveImage] = useState(0);
    const [quantity, setQuantity] = useState(1);
    const [activeTab, setActiveTab] = useState("description");
    const [addedToCart, setAddedToCart] = useState(false);
    const [cartError, setCartError] = useState(null);   // ← lỗi khi thêm giỏ
    const [loading, setLoading] = useState(true);

    /* ── Đánh giá sản phẩm (reviews) ── */
    const [reviews, setReviews] = useState([]); // 3 đánh giá mới nhất
    const [reviewSummary, setReviewSummary] = useState({ average: 0, total: 0, breakdown: {} });
    const [reviewsLoading, setReviewsLoading] = useState(true);
    const [showAllReviews, setShowAllReviews] = useState(false);
    const [allReviews, setAllReviews] = useState([]);
    const [allReviewsPage, setAllReviewsPage] = useState(1);
    const [allReviewsLastPage, setAllReviewsLastPage] = useState(1);
    const [allReviewsLoading, setAllReviewsLoading] = useState(false);
    const [reviewEligibility, setReviewEligibility] = useState({
        can_review: false,
        already_reviewed: false,
        has_purchased: false,
    });
    const [reviewForm, setReviewForm] = useState({ rating: 0, comment: "" });
    const [reviewHoverStar, setReviewHoverStar] = useState(0);
    const [reviewSubmitting, setReviewSubmitting] = useState(false);
    const [reviewFormError, setReviewFormError] = useState("");
    const [reviewFormSuccess, setReviewFormSuccess] = useState("");

    /* ── Fetch sản phẩm từ API đang cấu hình trong VITE_API_URL ── */
    useEffect(() => {
        const controller = new AbortController();

        const loadProduct = async () => {
            setLoading(true);
            setProduct(null);
            setRelated([]);
            setActiveImage(0);
            setQuantity(1);
            setActiveTab("description");

            try {
                const response = await fetch(`${API_BASE}/products/${id}?lang=${encodeURIComponent(language)}`, {
                    signal: controller.signal,
                    headers: {
                        Accept: "application/json",
                        "Accept-Language": language,
                    },
                });

                if (!response.ok) {
                    throw new Error(tr('Không thể tải thông tin sản phẩm.', 'Unable to load product information.'));
                }

                const payload = await response.json();
                const currentProduct = payload?.data || payload;
                setProduct(currentProduct);

                const categoryId =
                    currentProduct?.category_id || currentProduct?.category?.id;

                const relatedUrl = categoryId
                    ? `${API_BASE}/categories/${categoryId}/products?lang=${encodeURIComponent(language)}`
                    : `${API_BASE}/products/all?per_page=6&lang=${encodeURIComponent(language)}`;

                try {
                    const relatedResponse = await fetch(relatedUrl, {
                        signal: controller.signal,
                        headers: {
                            Accept: "application/json",
                            "Accept-Language": language,
                        },
                    });

                    if (relatedResponse.ok) {
                        const relatedPayload = await relatedResponse.json();
                        const list = Array.isArray(relatedPayload)
                            ? relatedPayload
                            : relatedPayload?.data || relatedPayload?.products || [];

                        setRelated(
                            list
                                .filter(
                                    (item) =>
                                        String(item.id) !== String(id)
                                )
                                .slice(0, 6)
                        );
                    }
                } catch (relatedError) {
                    if (relatedError?.name !== "AbortError") {
                        setRelated([]);
                    }
                }
            } catch (error) {
                if (error?.name !== "AbortError") {
                    setProduct(null);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        };

        loadProduct();

        return () => controller.abort();
    }, [id, language]);

    /* ── Tải 3 đánh giá mới nhất + tóm tắt số sao mỗi khi đổi sản phẩm ── */
    useEffect(() => {
        const controller = new AbortController();

        setReviews([]);
        setReviewSummary({ average: 0, total: 0, breakdown: {} });
        setShowAllReviews(false);
        setAllReviews([]);
        setAllReviewsPage(1);
        setAllReviewsLastPage(1);
        setReviewEligibility({ can_review: false, already_reviewed: false, has_purchased: false });
        setReviewForm({ rating: 0, comment: "" });
        setReviewFormError("");
        setReviewFormSuccess("");

        const loadReviews = async () => {
            setReviewsLoading(true);
            try {
                const payload = await getProductReviews(id);
                setReviews(Array.isArray(payload?.data) ? payload.data : []);
                setReviewSummary(
                    payload?.summary || { average: 0, total: 0, breakdown: {} }
                );
            } catch (error) {
                if (error?.name !== "AbortError") {
                    setReviews([]);
                }
            } finally {
                setReviewsLoading(false);
            }
        };

        const loadEligibility = async () => {
            const token = localStorage.getItem("token");
            if (!token) return;

            try {
                const payload = await getReviewEligibility(id);
                setReviewEligibility({
                    can_review: !!payload?.can_review,
                    already_reviewed: !!payload?.already_reviewed,
                    has_purchased: !!payload?.has_purchased,
                });
            } catch {
                // Không chặn trang nếu API kiểm tra điều kiện đánh giá lỗi
            }
        };

        loadReviews();
        loadEligibility();

        return () => controller.abort();
    }, [id]);

    /* ── Tải toàn bộ đánh giá (khi bấm "Xem tất cả") ── */
    const loadAllReviews = async (page = 1) => {
        setAllReviewsLoading(true);
        try {
            const payload = await getProductReviews(id, { all: true, page, perPage: 10 });
            const list = Array.isArray(payload?.data) ? payload.data : [];

            setAllReviews((prev) => (page === 1 ? list : [...prev, ...list]));
            setAllReviewsPage(payload?.current_page || page);
            setAllReviewsLastPage(payload?.last_page || 1);

            if (payload?.summary) {
                setReviewSummary(payload.summary);
            }
        } catch {
            if (page === 1) setAllReviews([]);
        } finally {
            setAllReviewsLoading(false);
        }
    };

    const handleShowAllReviews = () => {
        setShowAllReviews(true);
        if (allReviews.length === 0) {
            loadAllReviews(1);
        }
    };

    const handleSubmitReview = async (event) => {
        event.preventDefault();
        setReviewFormError("");
        setReviewFormSuccess("");

        if (!localStorage.getItem("token")) {
            setReviewFormError(tr('Bạn cần đăng nhập để đánh giá sản phẩm.', 'You need to log in to review this product.'));
            return;
        }

        if (!reviewForm.rating) {
            setReviewFormError(tr('Vui lòng chọn số sao đánh giá.', 'Please select a star rating.'));
            return;
        }

        setReviewSubmitting(true);
        try {
            const payload = await submitProductReview(id, {
                rating: reviewForm.rating,
                comment: reviewForm.comment.trim(),
            });

            setReviewFormSuccess(payload?.message || tr('Cảm ơn bạn đã đánh giá sản phẩm!', 'Thank you for reviewing this product!'));
            setReviewForm({ rating: 0, comment: "" });
            setReviewEligibility((prev) => ({ ...prev, can_review: false, already_reviewed: true }));

            // Cập nhật danh sách hiển thị + tóm tắt số sao ngay lập tức
            if (payload?.data) {
                setReviews((prev) => [payload.data, ...prev].slice(0, 3));
                if (showAllReviews) {
                    setAllReviews((prev) => [payload.data, ...prev]);
                }
            }
            if (payload?.summary) {
                setReviewSummary(payload.summary);
            }
        } catch (error) {
            setReviewFormError(error?.message || tr('Không thể gửi đánh giá, vui lòng thử lại.', 'Unable to submit your review. Please try again.'));
        } finally {
            setReviewSubmitting(false);
        }
    };

    const formatReviewDate = (value) => {
        if (!value) return "";
        try {
            return new Date(value).toLocaleDateString(locale);
        } catch {
            return "";
        }
    };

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

        const value = String(src).trim();
        if (!value) return "/no-image.png";
        if (/^https?:\/\//i.test(value)) return value;

        if (value.startsWith("/storage/")) {
            return `${BACKEND_BASE}${value}`;
        }

        if (value.startsWith("storage/")) {
            return `${BACKEND_BASE}/${value}`;
        }

        return `${BACKEND_BASE}/storage/${value.replace(/^\/+/, "")}`;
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

    const availableStock = Math.max(
        0,
        Number(
            product?.stock_count ??
            product?.quantity ??
            product?.stock ??
            0
        ) || 0
    );

    const isOutOfStock = availableStock <= 0;

    const handleQty = (delta) => {
        setQuantity((currentQuantity) => {
            const nextQuantity = Math.max(1, currentQuantity + delta);

            if (availableStock > 0) {
                return Math.min(nextQuantity, availableStock);
            }

            return 1;
        });
    };

    /* ── Thêm vào giỏ hàng – gọi cartService ── */
    const handleAddToCart = async () => {
        setCartError(null);

        try {
            await addToCart(product.id, quantity);

            increaseCartCount(quantity);

            setAddedToCart(true);
            setTimeout(() => setAddedToCart(false), 2000);
        } catch (e) {
            setCartError(e.message || tr('Không thể thêm vào giỏ hàng.', 'Unable to add to cart.'));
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
            setCartError(e.message || tr('Không thể thêm vào giỏ hàng.', 'Unable to add to cart.'));
            setTimeout(() => setCartError(null), 3000);
        }
    };

    /* ── Breadcrumb ── */
    const productName = getProductName(product) || product?.name || '';
    const categoryName = getField(product?.category, 'name') || getField(product, 'category_name') || product?.category_name || '';
    const brandName = getField(product?.brand, 'name') || getField(product, 'brand_name') || product?.brand_name || '';

    const breadcrumbs = [
        { label: tr('Trang chủ', 'Home'), href: "/" },
        categoryName
            ? { label: categoryName, href: `/products/category/${product?.category?.id || product?.category_id || ''}` }
            : null,
        { label: productName, href: null },
    ].filter(Boolean);

    /* ── Nội dung chi tiết lấy hoàn toàn từ response database ── */
    const detailSections = {
        description:
            // Yêu cầu chính: lấy description / description_en trực tiếp từ DB.
            getProductDescription(product) ||
            getField(product, 'detail_description') ||
            product?.detail_sections?.description ||
            product?.detail_description ||
            product?.description ||
            "",
        ingredients:
            getField(product, 'ingredients') ||
            product?.detail_sections?.ingredients ||
            product?.ingredients ||
            "",
        usage:
            getField(product, 'usage') ||
            getField(product, 'how_to_use') ||
            product?.detail_sections?.usage ||
            product?.usage ||
            "",
    };

    const tabConfig = {
        description: {
            eyebrow: tr('THÔNG TIN SẢN PHẨM', 'PRODUCT INFORMATION'),
            title: tr('Mô tả sản phẩm', 'Product description'),
            emptyMessage: tr('Sản phẩm chưa có mô tả trong database.', 'No product description is available yet.'),
        },
        ingredients: {
            eyebrow: tr('THÔNG TIN CÔNG THỨC', 'FORMULA INFORMATION'),
            title: tr('Thành phần', 'Ingredients'),
            emptyMessage: tr('Sản phẩm chưa có thông tin thành phần trong database.', 'No ingredient information is available yet.'),
        },
        usage: {
            eyebrow: tr('CÁCH DÙNG SẢN PHẨM', 'HOW TO USE'),
            title: tr('Hướng dẫn sử dụng', 'How to use'),
            emptyMessage: tr('Sản phẩm chưa có hướng dẫn sử dụng trong database.', 'No usage instructions are available yet.'),
        },
    };

    const renderTabContent = () => {
        const config = tabConfig[activeTab];
        const content = detailSections[activeTab];

        return (
            <div className="pdp-detail-layout">
                <article className="pdp-detail-card">
                    <div className="pdp-detail-card-head">
                        <span>{config.eyebrow}</span>
                        <h2>{config.title}</h2>
                    </div>

                    <ProductContent
                        content={content}
                        emptyMessage={config.emptyMessage}
                    />
                </article>

                <aside className="pdp-detail-aside">
                    <div className="pdp-detail-image">
                        <img
                            src={resolveUrl(getImages()[1] || getImages()[0])}
                            alt={`${config.title} - ${productName || tr('sản phẩm', 'product')}`}
                        />
                    </div>

                    <dl className="pdp-detail-meta">
                        <div>
                            <dt>{tr('Thương hiệu', 'Brand')}</dt>
                            <dd>{brandName || "—"}</dd>
                        </div>
                        <div>
                            <dt>{tr('Danh mục', 'Category')}</dt>
                            <dd>{categoryName || "—"}</dd>
                        </div>
                        <div>
                            <dt>{tr('Tình trạng', 'Availability')}</dt>
                            <dd className={isOutOfStock ? "is-empty" : "is-available"}>
                                {isOutOfStock ? tr('Hết hàng', 'Out of stock') : tr(`Còn ${availableStock} sản phẩm`, `${availableStock} in stock`)}
                            </dd>
                        </div>
                        <div>
                            <dt>{tr('Đã bán', 'Sold')}</dt>
                            <dd>{Number(product?.sold_count || 0).toLocaleString(locale)}</dd>
                        </div>
                    </dl>
                </aside>
            </div>
        );
    };

    const TAG_COLORS = ["#0ea5e9", "#8b5cf6", "#10b981", "#f59e0b", "#e11d48", "#1d4ed8"];
    const tagColor = (idx) => TAG_COLORS[idx % TAG_COLORS.length];

    if (loading) {
        return (
            <>
                <Header />
                <div className="pdp-loading">
                    <div className="pdp-spinner" />
                    <p>{tr('Đang tải sản phẩm…', 'Loading product…')}</p>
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
                    <h2>{tr('Không tìm thấy sản phẩm', 'Product not found')}</h2>
                    <Link to="/" className="pdp-back-link">← {tr('Quay về trang chủ', 'Back to home')}</Link>
                </div>
                <Footer />
            </>
        );
    }

    const images = getImages();
    const finalPrice = getFinalPrice();
    const discountPct = getDiscountPercent();
    const promo = getPromotion();
    const shortDescription = normalizeContentText(
        getDbLocalizedField(product, 'short_description') ||
        product?.short_description ||
        detailSections.description
    )
        .split(/\n\s*\n/)[0]
        ?.trim();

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
                            <img src={resolveUrl(images[activeImage])} alt={productName} />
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
                                        <img src={resolveUrl(img)} alt={tr(`Ảnh ${i + 1}`, `Image ${i + 1}`)} />
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Right: info */}
                    <div className="pdp-info">

                        {(product.brand?.name || product.brand_name) && (
                            <span className="pdp-brand">
                                {brandName}
                            </span>
                        )}

                        <h1 className="pdp-name">{productName}</h1>

                        {/* Số sao đánh giá trung bình — bấm để cuộn xuống khu vực đánh giá */}
                        <button
                            type="button"
                            className="pdp-rating-badge"
                            onClick={() =>
                                document
                                    .getElementById("pdp-reviews-section")
                                    ?.scrollIntoView({ behavior: "smooth", block: "start" })
                            }
                        >
                            <RatingStars
                                average={reviewSummary.average}
                                count={reviewSummary.total}
                                size="sm"
                                showEmpty
                            />
                        </button>

                        {/* Price row */}
                        <div className="pdp-price-row">
                            <span className="pdp-price-now">
                                {finalPrice.toLocaleString(locale)}đ
                            </span>
                            {promo && (
                                <span className="pdp-price-old">
                                    {Number(product.price).toLocaleString(locale)}đ
                                </span>
                            )}
                            {discountPct && (
                                <span className="pdp-discount-pill">-{discountPct}%</span>
                            )}
                        </div>

                        {/* Mô tả ngắn lấy từ database */}
                        {shortDescription && (
                            <p className="pdp-short-desc">
                                {shortDescription}
                            </p>
                        )}

                        {/* Thông tin nhanh lấy từ database */}
                        <div className="pdp-quick-meta">
                            <div className="pdp-quick-meta-item">
                                <span>{tr('Danh mục', 'Category')}</span>
                                <strong>
                                    {categoryName || "—"}
                                </strong>
                            </div>
                            <div className="pdp-quick-meta-item">
                                <span>{tr('Tồn kho', 'Stock')}</span>
                                <strong className={isOutOfStock ? "is-empty" : "is-available"}>
                                    {isOutOfStock ? tr('Hết hàng', 'Out of stock') : availableStock}
                                </strong>
                            </div>
                            <div className="pdp-quick-meta-item">
                                <span>{tr('Đã bán', 'Sold')}</span>
                                <strong>
                                    {Number(product?.sold_count || 0).toLocaleString(locale)}
                                </strong>
                            </div>
                        </div>

                        {/* Quantity */}
                        <div className="pdp-qty-row">
                            <span className="pdp-qty-label">{tr('SỐ LƯỢNG:', 'QUANTITY:')}</span>
                            <div className="pdp-qty-control">
                                <button onClick={() => handleQty(-1)} disabled={quantity <= 1}>−</button>
                                <span>{quantity}</span>
                                <button
                                    onClick={() => handleQty(1)}
                                    disabled={isOutOfStock || quantity >= availableStock}
                                >
                                    +
                                </button>
                            </div>
                        </div>

                        {/* Lỗi giỏ hàng */}
                        {cartError && (
                            <p className="pdp-cart-error">{cartError}</p>
                        )}

                        {/* CTA buttons */}
                        <div className="pdp-actions">
                            <button
                                className="pdp-btn-buy"
                                onClick={handleBuyNow}
                                disabled={isOutOfStock}
                            >
                                ⚡ {isOutOfStock ? tr('HẾT HÀNG', 'OUT OF STOCK') : tr('MUA NGAY', 'BUY NOW')}
                            </button>
                            <button
                                className={`pdp-btn-cart ${addedToCart ? "added" : ""}`}
                                onClick={handleAddToCart}
                                disabled={isOutOfStock}
                            >
                                🛒 {isOutOfStock
                                    ? tr('HẾT HÀNG', 'OUT OF STOCK')
                                    : addedToCart
                                        ? tr('ĐÃ THÊM!', 'ADDED!')
                                        : tr('THÊM VÀO GIỎ HÀNG', 'ADD TO CART')}
                            </button>
                        </div>

                        {/* Trust badges */}
                        <div className="pdp-trust">
                            <div className="pdp-trust-item">
                                <span className="pdp-trust-icon">🛡</span>
                                {tr('Cam kết chính hãng 100%', '100% authentic guarantee')}
                            </div>
                            <div className="pdp-trust-item">
                                <span className="pdp-trust-icon">🚚</span>
                                {tr('Giao hàng nhanh toàn quốc', 'Fast nationwide delivery')}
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
                                {tabConfig[tab.key].title}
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
                            <h2>{tr('Sản phẩm tương tự', 'Similar products')}</h2>
                            <Link
                                to={`/products/category/${product?.category?.id || ""}`}
                                className="pdp-see-all"
                            >
                                {tr('Xem tất cả →', 'View all →')}
                            </Link>
                        </div>

                        <div className="pdp-related-grid">
                            {related.map((p, idx) => {
                                const rPrice = getRelatedFinalPrice(p);
                                const hasPromo = !!p?.promotions?.[0];
                                const isHot = p.is_hot || p.hot || p.sold_count > 50;
                                const catTag = getField(p.category, 'name') || getField(p, 'category_name') || p.category_name || '';

                                return (
                                    <Link
                                        to={`/products/${p.id}`}
                                        key={p.id}
                                        className="related-card"
                                    >
                                        <div className="related-image-box">
                                            <img src={getRelatedImageUrl(p)} alt={getProductName(p) || p.name} />
                                            {isHot && <span className="related-hot-badge">HOT</span>}
                                            <button
                                                type="button"
                                                className="related-wish-btn"
                                                onClick={(e) => { e.preventDefault(); }}
                                                aria-label={tr('Yêu thích', 'Favorite')}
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
                                            <h3>{getProductName(p) || p.name}</h3>
                                            <div className="related-price-row">
                                                <span className="related-price-now">
                                                    {rPrice.toLocaleString(locale)}đ
                                                </span>
                                                {hasPromo && (
                                                    <span className="related-price-old">
                                                        {Number(p.price).toLocaleString(locale)}đ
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
                                                🛒 {tr('Mua ngay', 'Buy now')}
                                            </button>
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    </div>
                )}
                {/* ── Đánh giá sản phẩm ── */}
                <div className="pdp-reviews" id="pdp-reviews-section">
                    <div className="pdp-reviews-head">
                        <h2>{tr('Đánh giá sản phẩm', 'Product reviews')}</h2>
                    </div>

                    <div className="pdp-reviews-summary">
                        <div className="pdp-reviews-summary-score">
                            <strong>{Number(reviewSummary.average || 0).toFixed(1)}</strong>
                            <RatingStars
                                average={reviewSummary.average}
                                count={reviewSummary.total}
                                size="lg"
                                showEmpty
                                className="pdp-reviews-summary-stars"
                            />
                            <span className="pdp-reviews-summary-total">
                                {reviewSummary.total || 0} {tr('lượt đánh giá', 'reviews')}
                            </span>
                        </div>

                        <div className="pdp-reviews-summary-breakdown">
                            {[5, 4, 3, 2, 1].map((star) => {
                                const count = reviewSummary?.breakdown?.[star] || 0;
                                const total = reviewSummary.total || 0;
                                const percent = total > 0 ? Math.round((count / total) * 100) : 0;

                                return (
                                    <div className="pdp-breakdown-row" key={star}>
                                        <span className="pdp-breakdown-star">{star} ★</span>
                                        <div className="pdp-breakdown-track">
                                            <div
                                                className="pdp-breakdown-fill"
                                                style={{ width: `${percent}%` }}
                                            />
                                        </div>
                                        <span className="pdp-breakdown-count">{count}</span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Form gửi đánh giá */}
                    <div className="pdp-review-form-box">
                        {reviewEligibility.already_reviewed ? (
                            <p className="pdp-review-hint success">
                                ✓ {tr('Bạn đã đánh giá sản phẩm này. Cảm ơn bạn!', 'You have reviewed this product. Thank you!')}
                            </p>
                        ) : reviewEligibility.can_review ? (
                            <form className="pdp-review-form" onSubmit={handleSubmitReview}>
                                <p className="pdp-review-form-label">{tr('Chọn số sao và chia sẻ cảm nhận của bạn:', 'Choose a star rating and share your experience:')}</p>

                                <div className="pdp-star-input">
                                    {[1, 2, 3, 4, 5].map((star) => (
                                        <button
                                            type="button"
                                            key={star}
                                            className={`pdp-star-input-btn ${
                                                (reviewHoverStar || reviewForm.rating) >= star ? "filled" : ""
                                            }`}
                                            onMouseEnter={() => setReviewHoverStar(star)}
                                            onMouseLeave={() => setReviewHoverStar(0)}
                                            onClick={() =>
                                                setReviewForm((prev) => ({ ...prev, rating: star }))
                                            }
                                            aria-label={tr(`${star} sao`, `${star} stars`)}
                                        >
                                            ★
                                        </button>
                                    ))}
                                </div>

                                <textarea
                                    className="pdp-review-textarea"
                                    placeholder={tr('Nhận xét của bạn về sản phẩm (không bắt buộc)...', 'Your review (optional)...')}
                                    rows={3}
                                    maxLength={1000}
                                    value={reviewForm.comment}
                                    onChange={(e) =>
                                        setReviewForm((prev) => ({ ...prev, comment: e.target.value }))
                                    }
                                />

                                {reviewFormError && (
                                    <p className="pdp-review-hint error">{reviewFormError}</p>
                                )}

                                <button
                                    type="submit"
                                    className="pdp-review-submit-btn"
                                    disabled={reviewSubmitting}
                                >
                                    {reviewSubmitting ? tr('Đang gửi...', 'Submitting...') : tr('Gửi đánh giá', 'Submit review')}
                                </button>
                            </form>
                        ) : reviewEligibility.has_purchased === false && localStorage.getItem("token") ? (
                            <p className="pdp-review-hint">
                                {tr('Bạn cần mua và nhận sản phẩm thành công trước khi đánh giá.', 'You need to purchase and receive this product before reviewing it.')}
                            </p>
                        ) : !localStorage.getItem("token") ? (
                            <p className="pdp-review-hint">
                                <Link to="/login">{tr('Đăng nhập', 'Log in')}</Link> {tr('để đánh giá sản phẩm này.', 'to review this product.')}
                            </p>
                        ) : null}

                        {reviewFormSuccess && (
                            <p className="pdp-review-hint success">{reviewFormSuccess}</p>
                        )}
                    </div>

                    {/* Danh sách đánh giá */}
                    {reviewsLoading ? (
                        <p className="pdp-reviews-loading">{tr('Đang tải đánh giá...', 'Loading reviews...')}</p>
                    ) : (showAllReviews ? allReviews : reviews).length === 0 ? (
                        <p className="pdp-reviews-empty">
                            {tr('Chưa có đánh giá nào cho sản phẩm này. Hãy là người đầu tiên đánh giá!', 'There are no reviews yet. Be the first to review this product!')}
                        </p>
                    ) : (
                        <div className="pdp-review-list">
                            {(showAllReviews ? allReviews : reviews).map((review) => (
                                <div className="pdp-review-item" key={review.id}>
                                    <div className="pdp-review-avatar">
                                        {review.user?.avatar ? (
                                            <img src={review.user.avatar} alt={review.user.name} />
                                        ) : (
                                            <span>{(review.user?.name || "K").charAt(0).toUpperCase()}</span>
                                        )}
                                    </div>

                                    <div className="pdp-review-body">
                                        <div className="pdp-review-top">
                                            <strong className="pdp-review-name">
                                                {review.user?.name || tr('Khách hàng Elly', 'Elly customer')}
                                            </strong>
                                            {review.is_verified_purchase && (
                                                <span className="pdp-review-verified">✓ {tr('Đã mua hàng', 'Verified purchase')}</span>
                                            )}
                                        </div>

                                        <div className="pdp-review-meta">
                                            <RatingStars average={review.rating} count={1} size="sm" showEmpty />
                                            <span className="pdp-review-date">
                                                {formatReviewDate(review.created_at)}
                                            </span>
                                        </div>

                                        {review.comment && (
                                            <p className="pdp-review-comment">{review.comment}</p>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Nút "Xem tất cả" — chỉ hiện khi còn nhiều hơn 3 đánh giá và chưa mở rộng */}
                    {!showAllReviews && reviewSummary.total > reviews.length && (
                        <button
                            type="button"
                            className="pdp-reviews-viewall-btn"
                            onClick={handleShowAllReviews}
                        >
                            {tr(`Xem tất cả ${reviewSummary.total} đánh giá`, `View all ${reviewSummary.total} reviews`)}
                        </button>
                    )}

                    {/* Nút "Xem thêm" khi đã mở rộng và còn trang tiếp theo */}
                    {showAllReviews && allReviewsPage < allReviewsLastPage && (
                        <button
                            type="button"
                            className="pdp-reviews-loadmore-btn"
                            onClick={() => loadAllReviews(allReviewsPage + 1)}
                            disabled={allReviewsLoading}
                        >
                            {allReviewsLoading ? tr('Đang tải...', 'Loading...') : tr('Xem thêm đánh giá', 'Load more reviews')}
                        </button>
                    )}
                </div>
            </div>

            <Footer />
        </>
    );
}

export default ProductDetailPage;
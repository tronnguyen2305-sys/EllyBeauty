import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './LipstickTryOn.css';
import Header from '../../components/Header/Header';
import Footer from '../../components/Footer/Footer';
import CameraCaptureModal from '../../components/CameraCapture/CameraCaptureModal';
import { fetchLipstickCatalog } from '../../services/lipstickCatalogService';
import { analyzeLips } from '../../services/lipTryOnService';
import { addToCart } from '../../services/cartService';
import { increaseCartCount } from '../../services/cartEvents';
import { useTranslation } from '../../hooks/useTranslation';
import { useLocalizedField } from '../../hooks/useLocalizedField';

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALL_BRANDS_VALUE = '';


/**
 * Tô màu son lên đúng vùng môi (mask trắng/đen từ AI) bằng cách trộn màu
 * (blend) theo cường độ mask, giữ lại chi tiết bóng/tối tự nhiên của ảnh gốc.
 */
function applyLipTint(baseImageUrl, maskDataUrl, hexColor, opacity = 0.55) {
    return new Promise((resolve, reject) => {
        const baseImg = new Image();
        const maskImg = new Image();
        let loaded = 0;

        const onBothLoaded = () => {
            try {
                const w = baseImg.naturalWidth;
                const h = baseImg.naturalHeight;

                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(baseImg, 0, 0, w, h);
                const baseData = ctx.getImageData(0, 0, w, h);

                const maskCanvas = document.createElement('canvas');
                maskCanvas.width = w;
                maskCanvas.height = h;
                const mctx = maskCanvas.getContext('2d');
                mctx.drawImage(maskImg, 0, 0, w, h);
                const maskData = mctx.getImageData(0, 0, w, h);

                const r = parseInt(hexColor.slice(1, 3), 16);
                const g = parseInt(hexColor.slice(3, 5), 16);
                const b = parseInt(hexColor.slice(5, 7), 16);

                for (let i = 0; i < baseData.data.length; i += 4) {
                    // Mask là ảnh grayscale: 0 = không tô, 255 = vùng môi.
                    const strength = (maskData.data[i] / 255) * opacity;

                    if (strength > 0) {
                        baseData.data[i] = baseData.data[i] * (1 - strength) + r * strength;
                        baseData.data[i + 1] = baseData.data[i + 1] * (1 - strength) + g * strength;
                        baseData.data[i + 2] = baseData.data[i + 2] * (1 - strength) + b * strength;
                    }
                }

                ctx.putImageData(baseData, 0, 0);
                resolve(canvas.toDataURL('image/png'));
            } catch (err) {
                reject(err);
            }
        };

        const handleLoad = () => {
            loaded += 1;
            if (loaded === 2) onBothLoaded();
        };

        baseImg.crossOrigin = 'anonymous';
        maskImg.crossOrigin = 'anonymous';
        baseImg.onload = handleLoad;
        maskImg.onload = handleLoad;
        baseImg.onerror = reject;
        maskImg.onerror = reject;
        baseImg.src = baseImageUrl;
        maskImg.src = maskDataUrl;
    });
}

function LipstickTryOn() {
    const navigate = useNavigate();
    const { language, tr } = useTranslation();
    const { getField } = useLocalizedField();
    const locale = language === 'en' ? 'en-US' : 'vi-VN';
    const formatPrice = (value) => `${Math.round(Number(value) || 0).toLocaleString(locale)}đ`;
    const fileInputRef = useRef(null);

    const [catalog, setCatalog] = useState([]);
    const [catalogState, setCatalogState] = useState('loading'); // loading | ready | error
    const [catalogError, setCatalogError] = useState('');

    const [brandId, setBrandId] = useState(ALL_BRANDS_VALUE);
    const [typeName, setTypeName] = useState('');
    const [colorKey, setColorKey] = useState('');

    const [photo, setPhoto] = useState(null); // { file, url }
    const [photoError, setPhotoError] = useState('');
    const [cameraOpen, setCameraOpen] = useState(false);

    const [arState, setArState] = useState('idle'); // idle | processing | done | error | no-photo
    const [arError, setArError] = useState('');
    const [lipMaskUrl, setLipMaskUrl] = useState(null);
    const [resultImageUrl, setResultImageUrl] = useState(null);

    const [cartMessage, setCartMessage] = useState('');
    const [cartMessageType, setCartMessageType] = useState('success');

    // ---------- Tải danh mục son từ Laravel ----------
    useEffect(() => {
        let cancelled = false;

        fetchLipstickCatalog()
            .then((data) => {
                if (cancelled) return;
                setCatalog(data);
                setCatalogState('ready');
            })
            .catch((err) => {
                if (cancelled) return;
                setCatalogError(err.message || tr('Không thể tải danh mục son.', 'Unable to load the lipstick catalog.'));
                setCatalogState('error');
            });

        return () => {
            cancelled = true;
        };
    }, [language]);

    // ---------- Danh sách lựa chọn cho từng dropdown (phụ thuộc lẫn nhau) ----------
    const brands = useMemo(() => {
        const map = new Map();
        catalog.forEach((p) => {
            if (!map.has(p.brand_id)) {
                map.set(p.brand_id, getField(p, 'brand_name') || getField(p.brand, 'name') || p.brand_name);
            }
        });
        return Array.from(map, ([id, name]) => ({ id, name }));
    }, [catalog, getField]);

    const productsForBrand = useMemo(
        () => catalog.filter((p) => !brandId || String(p.brand_id) === String(brandId)),
        [catalog, brandId]
    );

    const types = useMemo(() => {
        const map = new Map();
        productsForBrand.forEach((p) => {
            const value = p.type || '';
            if (value && !map.has(value)) {
                map.set(value, getField(p, 'type') || value);
            }
        });
        return Array.from(map, ([value, label]) => ({ value, label }));
    }, [productsForBrand, getField]);

    const productsForType = useMemo(
        () => productsForBrand.filter((p) => !typeName || p.type === typeName),
        [productsForBrand, typeName]
    );

    const colorOptions = useMemo(
        () =>
            productsForType.flatMap((p) =>
                p.colors.map((c) => ({
                    key: `${p.id}:${c.id}`,
                    colorId: c.id,
                    colorName: getField(c, 'color_name') || c.color_name,
                    colorHex: c.color_hex,
                    productId: p.id,
                    productName: getField(p, 'name') || p.name,
                    brandName: getField(p, 'brand_name') || getField(p.brand, 'name') || p.brand_name,
                    type: getField(p, 'type') || p.type,
                    price: p.price,
                }))
            ),
        [productsForType, getField]
    );

    const selectedColorOption =
        colorOptions.find((o) => o.key === colorKey) || colorOptions[0] || null;

    // Giữ 3 dropdown luôn đồng bộ: đổi thương hiệu → tự chọn lại loại son hợp lệ,
    // đổi loại son → tự chọn lại màu son hợp lệ đầu tiên.
    useEffect(() => {
        if (types.length && !types.some((item) => item.value === typeName)) {
            setTypeName(types[0].value);
        } else if (!types.length) {
            setTypeName('');
        }
    }, [types]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        if (colorOptions.length && !colorOptions.some((o) => o.key === colorKey)) {
            setColorKey(colorOptions[0].key);
        } else if (!colorOptions.length) {
            setColorKey('');
        }
    }, [colorOptions]); // eslint-disable-line react-hooks/exhaustive-deps

    // Đổi màu khi đã có sẵn mask môi → tô lại ngay lập tức, không cần gọi AI lại.
    useEffect(() => {
        if (!lipMaskUrl || !photo || !selectedColorOption) return;

        applyLipTint(photo.url, lipMaskUrl, selectedColorOption.colorHex)
            .then(setResultImageUrl)
            .catch(() => {});
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedColorOption?.colorHex]);

    // ---------- Chọn / chụp ảnh ----------
    const openFilePicker = () => {
        fileInputRef.current?.click();
    };

    const setPhotoFromFile = (file) => {
        if (!file) return;

        setPhotoError('');
        setArState('idle');
        setResultImageUrl(null);
        setLipMaskUrl(null);

        if (!ALLOWED_MIME_TYPES.includes(file.type)) {
            setPhotoError(tr('Chỉ chấp nhận ảnh JPG, JPEG, PNG hoặc WEBP.', 'Only JPG, JPEG, PNG, or WEBP images are accepted.'));
            return;
        }
        if (file.size > MAX_FILE_SIZE) {
            setPhotoError(tr('Kích thước ảnh không được vượt quá 10 MB.', 'The image size must not exceed 10 MB.'));
            return;
        }

        setPhoto((prev) => {
            if (prev?.url) URL.revokeObjectURL(prev.url);
            return { file, url: URL.createObjectURL(file) };
        });
    };

    const handleFileChange = (event) => {
        const file = event.target.files?.[0];
        setPhotoFromFile(file);
        event.target.value = '';
    };

    const handleCameraCapture = (file) => {
        setPhotoFromFile(file);
    };

    useEffect(() => {
        return () => {
            if (photo?.url) URL.revokeObjectURL(photo.url);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // ---------- Thử son ----------
    const handleTryOn = async () => {
        if (!photo) {
            setArState('no-photo');
            return;
        }
        if (!selectedColorOption) return;

        setArState('processing');
        setArError('');

        try {
            const res = await analyzeLips(photo.file);
            const maskUrl = res.data.lip_mask_data_url;
            const tintedUrl = await applyLipTint(photo.url, maskUrl, selectedColorOption.colorHex);

            setLipMaskUrl(maskUrl);
            setResultImageUrl(tintedUrl);
            setArState('done');
        } catch (err) {
            setArError(err.message || tr('Không thể thử son lúc này.', 'Lipstick try-on is unavailable right now.'));
            setArState('error');
        }
    };

    // ---------- Mua hàng ----------
    const handleAddToCart = async () => {
        if (!selectedColorOption) return;
        setCartMessage('');

        try {
            await addToCart(selectedColorOption.productId, 1, selectedColorOption.colorId);
            increaseCartCount(1);
            setCartMessageType('success');
            setCartMessage(tr('Đã thêm vào giỏ hàng.', 'Added to cart.'));
            setTimeout(() => setCartMessage(''), 2500);
        } catch (err) {
            setCartMessageType('error');
            setCartMessage(err.message || tr('Không thể thêm vào giỏ hàng.', 'Unable to add to cart.'));
            setTimeout(() => setCartMessage(''), 3000);
        }
    };

    const handleBuyNow = async () => {
        if (!selectedColorOption) return;
        setCartMessage('');

        try {
            await addToCart(selectedColorOption.productId, 1, selectedColorOption.colorId);
            increaseCartCount(1);
            navigate('/cart');
        } catch (err) {
            setCartMessageType('error');
            setCartMessage(err.message || tr('Không thể thêm vào giỏ hàng.', 'Unable to add to cart.'));
            setTimeout(() => setCartMessage(''), 3000);
        }
    };

    const displayImageUrl = resultImageUrl || photo?.url || null;

    return (
        <>
            <Header />

            <main className="lt-page">
                <section className="lt-hero">
                    <h1>{tr('Thử son bằng AI', 'AI Lipstick Try-On')}</h1>
                    <p>
                        {tr(
                            'Khám phá sắc môi hoàn hảo dành cho bạn với công nghệ thực tế ảo tăng cường (AR). Trải nghiệm chân thực, nhanh chóng và chuyên nghiệp.',
                            'Discover your perfect lip shade with augmented reality (AR). Enjoy a realistic, fast, and professional try-on experience.'
                        )}
                    </p>
                </section>

                <section className="lt-grid">
                    {/* ---------- CỘT TRÁI: tùy chọn trang điểm ---------- */}
                    <div className="lt-left-col">
                    <div className="lt-card lt-options-card">
                        <h2>{tr('Tùy chọn trang điểm', 'Makeup options')}</h2>

                        {catalogState === 'error' && (
                            <p className="lt-inline-error">{catalogError}</p>
                        )}

                        <div className="lt-field">
                            <label>{tr('Thương hiệu son', 'Lipstick brand')}</label>
                            <select
                                value={brandId}
                                onChange={(e) => setBrandId(e.target.value)}
                                disabled={catalogState !== 'ready'}
                            >
                                <option value={ALL_BRANDS_VALUE}>{tr('Tất cả thương hiệu', 'All brands')}</option>
                                {brands.map((b) => (
                                    <option key={b.id} value={b.id}>
                                        {b.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="lt-field">
                            <label>{tr('Loại son', 'Lipstick type')}</label>
                            <select
                                value={typeName}
                                onChange={(e) => setTypeName(e.target.value)}
                                disabled={catalogState !== 'ready' || !types.length}
                            >
                                {types.map((item) => (
                                    <option key={item.value} value={item.value}>
                                        {item.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="lt-field">
                            <label>{tr('Màu son', 'Lip color')}</label>
                            <select
                                value={colorKey}
                                onChange={(e) => setColorKey(e.target.value)}
                                disabled={catalogState !== 'ready' || !colorOptions.length}
                            >
                                {colorOptions.map((o) => (
                                    <option key={o.key} value={o.key}>
                                        {o.colorName}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="lt-divider" />

                        <div className="lt-photo-actions">
                            <button type="button" className="lt-btn" onClick={() => setCameraOpen(true)}>
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                                    <path d="M4 8h3l1.6-2.4A1 1 0 0 1 9.4 5h5.2a1 1 0 0 1 .8.6L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />
                                    <circle cx="12" cy="13" r="3.4" />
                                </svg>
                                {tr('Chụp ảnh', 'Take photo')}
                            </button>

                            <button type="button" className="lt-btn" onClick={openFilePicker}>
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                                    <path d="M12 16V4M12 4 7.5 8.5M12 4l4.5 4.5" strokeLinecap="round" strokeLinejoin="round" />
                                    <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" strokeLinecap="round" />
                                </svg>
                                {tr('Tải ảnh', 'Upload photo')}
                            </button>

                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                hidden
                                onChange={handleFileChange}
                            />
                        </div>

                        {photoError && <p className="lt-inline-error">{photoError}</p>}
                    </div>

                    <CameraCaptureModal
                        open={cameraOpen}
                        title={tr('Chụp ảnh khuôn mặt', 'Take a face photo')}
                        onCapture={handleCameraCapture}
                        onClose={() => setCameraOpen(false)}
                    />

                    <div className="lt-tip-box">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                            <circle cx="12" cy="12" r="9" />
                            <path d="M12 8h.01M12 11v5" strokeLinecap="round" />
                        </svg>
                        <p>
                            <strong>{tr('Mẹo:', 'Tip:')}</strong>{' '}
                            {tr(
                                'Hãy đứng ở nơi có ánh sáng tốt để kết quả thử màu son đạt độ chính xác cao nhất.',
                                'Use good lighting for the most accurate lipstick try-on result.'
                            )}
                        </p>
                    </div>
                    </div>

                    {/* ---------- CỘT PHẢI: khung AR ---------- */}
                    <div className="lt-ar-frame">
                        <span className="lt-live-badge">
                            <span className="lt-live-dot" />
                            LIVE AR ACTIVE
                        </span>

                        <div className="lt-ar-visual">
                            {displayImageUrl ? (
                                <img src={displayImageUrl} alt={tr('Ảnh thử son', 'Lipstick try-on preview')} className="lt-ar-photo" />
                            ) : (
                                <div className="lt-ar-placeholder-art">
                                    <svg width="120" height="120" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
                                        <circle cx="12" cy="9" r="5.4" />
                                        <path d="M4 21c1.2-4 4-6 8-6s6.8 2 8 6" strokeLinecap="round" />
                                    </svg>
                                </div>
                            )}

                            {arState !== 'done' && (
                                <div className="lt-ar-overlay">
                                    {arState === 'processing' ? (
                                        <>
                                            <div className="lt-spinner" />
                                            <h3>{tr('Đang phân tích vùng môi…', 'Analyzing your lips…')}</h3>
                                            <p>{tr('AI đang xác định chính xác đường viền môi của bạn.', 'AI is detecting your lip contour precisely.')}</p>
                                        </>
                                    ) : arState === 'error' ? (
                                        <>
                                            <h3>{tr('Không thể thử son', 'Unable to try lipstick')}</h3>
                                            <p>{arError}</p>
                                        </>
                                    ) : arState === 'no-photo' ? (
                                        <>
                                            <h3>{tr('Chưa có ảnh để thử son', 'No photo selected')}</h3>
                                            <p>{tr('Vui lòng chụp ảnh hoặc tải ảnh lên trước khi nhấn "Thử son".', 'Please take or upload a photo before selecting “Try lipstick”.')}</p>
                                        </>
                                    ) : (
                                        <>
                                            <h3>{tr('Sẵn sàng để tỏa sáng?', 'Ready to shine?')}</h3>
                                            <p>{tr('Vui lòng cho phép truy cập camera hoặc tải ảnh lên để bắt đầu.', 'Allow camera access or upload a photo to get started.')}</p>
                                        </>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </section>

                <div className="lt-tryon-btn-wrap">
                    <button
                        type="button"
                        className="lt-tryon-btn"
                        onClick={handleTryOn}
                        disabled={arState === 'processing'}
                    >
                        {arState === 'processing' ? tr('ĐANG XỬ LÝ…', 'PROCESSING…') : tr('THỬ SON', 'TRY LIPSTICK')}
                    </button>
                </div>

                {/* ---------- KẾT QUẢ ---------- */}
                <section className="lt-result-card">
                    <div className="lt-result-head">
                        <h2>
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                                <circle cx="13.5" cy="6.5" r="2.5" />
                                <path d="M9 11c-3 0-5.5 2.5-5.5 5.5C3.5 19.5 6 21 9 21h1c3.5 0 6-2 6-5.5V13l3-3-3-3-3 3H9c-1.7 0-3 1.3-3 3" />
                            </svg>
                            {tr('Kết quả', 'Result')}
                        </h2>
                        <span className="lt-result-hint">{tr('Gợi ý dựa trên tone da của bạn', 'Suggestion based on your skin tone')}</span>
                    </div>

                    {catalogState === 'loading' ? (
                        <p className="lt-result-empty">{tr('Đang tải danh mục son…', 'Loading lipstick catalog…')}</p>
                    ) : !selectedColorOption ? (
                        <p className="lt-result-empty">
                            {tr('Chưa có màu son nào phù hợp với lựa chọn hiện tại.', 'No lipstick shade matches the current selection.')}
                        </p>
                    ) : (
                        <div className="lt-result-body">
                            <div className="lt-result-info">
                                <span
                                    className="lt-swatch"
                                    style={{ background: selectedColorOption.colorHex }}
                                />
                                <div>
                                    <div className="lt-result-name">
                                        {selectedColorOption.brandName} {selectedColorOption.productName}
                                    </div>
                                    <div className="lt-result-sub">
                                        {selectedColorOption.colorName} · {selectedColorOption.type}
                                    </div>
                                    <div className="lt-result-price">
                                        {formatPrice(selectedColorOption.price)}
                                    </div>
                                </div>
                            </div>

                            <div className="lt-result-actions">
                                {cartMessage && (
                                    <span className={`lt-cart-msg ${cartMessageType}`}>{cartMessage}</span>
                                )}
                                <button type="button" className="lt-buy-btn" onClick={handleBuyNow}>
                                    {tr('MUA NGAY', 'BUY NOW')}
                                </button>
                                <button type="button" className="lt-addcart-btn" onClick={handleAddToCart}>
                                    {tr('THÊM VÀO GIỎ HÀNG', 'ADD TO CART')}
                                </button>
                            </div>
                        </div>
                    )}
                </section>
            </main>

            <Footer />
        </>
    );
}

export default LipstickTryOn;
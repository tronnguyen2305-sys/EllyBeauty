import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './LipstickTryOn.css';
import Header from '../../components/Header/Header';
import Footer from '../../components/Footer/Footer';
import { fetchLipstickCatalog } from '../../services/Lipstickcatalogservice';
import { analyzeLips } from '../../services/Liptryonservice';
import { addToCart } from '../../services/cartService';
import { increaseCartCount } from '../../services/cartEvents';

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALL_BRANDS_VALUE = '';

function formatPrice(value) {
    return `${Math.round(Number(value) || 0).toLocaleString('vi-VN')}đ`;
}

function clamp(value, min = 0, max = 255) {
    return Math.max(min, Math.min(max, value));
}

function smoothStep(edge0, edge1, value) {
    const denominator = Math.max(edge1 - edge0, 0.000001);
    const x = Math.max(0, Math.min(1, (value - edge0) / denominator));
    return x * x * (3 - 2 * x);
}

function hexToRgb(hexColor) {
    const normalized = String(hexColor || '')
        .trim()
        .replace('#', '');

    if (!/^[0-9a-fA-F]{6}$/.test(normalized)) {
        throw new Error(`Mã màu son không hợp lệ: ${hexColor}`);
    }

    return {
        r: parseInt(normalized.slice(0, 2), 16),
        g: parseInt(normalized.slice(2, 4), 16),
        b: parseInt(normalized.slice(4, 6), 16),
    };
}

function loadCanvasImage(source) {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(
            new Error('Không thể tải ảnh để thử son.')
        );
        image.src = source;
    });
}

/**
 * Phủ màu son theo soft mask.
 * Có tăng cường độ màu để các màu Taupe/Nude vẫn nhìn thấy rõ,
 * nhưng vẫn giữ độ sáng và nếp môi của ảnh gốc.
 */
async function applyLipTint(
    baseImageUrl,
    maskDataUrl,
    hexColor,
    opacity = 0.58,
    finish = 'tint',
    glossStrength = 0
) {
    const [baseImage, maskImage] = await Promise.all([
        loadCanvasImage(baseImageUrl),
        loadCanvasImage(maskDataUrl),
    ]);

    const width = baseImage.naturalWidth;
    const height = baseImage.naturalHeight;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext('2d', {
        willReadFrequently: true,
    });

    if (!context) {
        throw new Error('Trình duyệt không hỗ trợ Canvas 2D.');
    }

    context.drawImage(baseImage, 0, 0, width, height);

    const imageData = context.getImageData(
        0,
        0,
        width,
        height
    );

    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = width;
    maskCanvas.height = height;

    const maskContext = maskCanvas.getContext('2d', {
        willReadFrequently: true,
    });

    if (!maskContext) {
        throw new Error('Không thể tạo Canvas cho mask môi.');
    }

    /*
     * Python đã trả soft mask. Blur rất nhẹ để viền không răng cưa,
     * nhưng không blur quá mạnh vì sẽ làm màu tràn ra da.
     */
    maskContext.filter = 'blur(0.8px)';
    maskContext.drawImage(maskImage, 0, 0, width, height);
    maskContext.filter = 'none';

    const maskData = maskContext.getImageData(
        0,
        0,
        width,
        height
    );

    const target = hexToRgb(hexColor);

    /*
     * Tăng saturation của mã màu khoảng 20%.
     * Những màu nude/taupe thường gần màu môi thật nên nếu không tăng,
     * kết quả rất khó nhìn thấy.
     */
    const targetGray =
        0.2126 * target.r +
        0.7152 * target.g +
        0.0722 * target.b;

    const saturationBoost = 1.20;

    const boostedTarget = {
        r: clamp(targetGray + (target.r - targetGray) * saturationBoost),
        g: clamp(targetGray + (target.g - targetGray) * saturationBoost),
        b: clamp(targetGray + (target.b - targetGray) * saturationBoost),
    };

    const settings = {
        matte: {
            opacityScale: 1.16,
            textureRetention: 0.34,
            highlightRetention: 0.30,
        },
        tint: {
            opacityScale: 1.08,
            textureRetention: 0.40,
            highlightRetention: 0.48,
        },
        satin: {
            opacityScale: 1.10,
            textureRetention: 0.38,
            highlightRetention: 0.62,
        },
        glossy: {
            opacityScale: 0.98,
            textureRetention: 0.44,
            highlightRetention: 0.82,
        },
    };

    const setting = settings[finish] || settings.tint;

    /*
     * Đảm bảo màu không bị quá nhạt.
     * Database có thể lưu 0.38–0.52, nhưng khi hiển thị thử son,
     * mức hiệu dụng tối thiểu là 0.58.
     */
    const requestedOpacity = Number(opacity);
    const baseOpacity = Number.isFinite(requestedOpacity)
        ? requestedOpacity
        : 0.58;

    const effectiveOpacity = Math.min(
        0.82,
        Math.max(0.58, baseOpacity * setting.opacityScale)
    );

    const pixels = imageData.data;
    const maskPixels = maskData.data;

    for (let index = 0; index < pixels.length; index += 4) {
        const rawMask =
            (
                maskPixels[index] +
                maskPixels[index + 1] +
                maskPixels[index + 2]
            ) / (3 * 255);

        /*
         * Soft mask thấp hơn 0.06 bị bỏ qua.
         * Vùng chắc chắn là môi được tăng rõ hơn từ mốc 0.28.
         */
        const softMask = smoothStep(
            0.06,
            0.72,
            rawMask
        );

        if (softMask <= 0.001) {
            continue;
        }

        const originalR = pixels[index];
        const originalG = pixels[index + 1];
        const originalB = pixels[index + 2];

        const originalLuminance =
            0.2126 * originalR +
            0.7152 * originalG +
            0.0722 * originalB;

        /*
         * Giữ độ sáng tự nhiên của môi nhưng không làm màu bị bạc.
         */
        const brightnessScale =
            0.48 +
            0.72 * (originalLuminance / 255);

        const coloredR = clamp(
            boostedTarget.r * brightnessScale
        );
        const coloredG = clamp(
            boostedTarget.g * brightnessScale
        );
        const coloredB = clamp(
            boostedTarget.b * brightnessScale
        );

        const brightness = originalLuminance / 255;
        const highlight = smoothStep(
            0.66,
            0.95,
            brightness
        );

        /*
         * Giữ một phần ảnh gốc để còn nếp môi.
         */
        const preserve =
            setting.textureRetention +
            highlight * setting.highlightRetention * 0.16;

        const texturedR =
            coloredR * (1 - preserve) +
            originalR * preserve;
        const texturedG =
            coloredG * (1 - preserve) +
            originalG * preserve;
        const texturedB =
            coloredB * (1 - preserve) +
            originalB * preserve;

        let alpha = softMask * effectiveOpacity;

        /*
         * Vùng highlight giảm độ phủ nhẹ để môi không thành mảng phẳng.
         */
        alpha *= (
            1 -
            highlight *
            setting.highlightRetention *
            0.24
        );

        alpha = Math.max(
            0,
            Math.min(0.84, alpha)
        );

        pixels[index] =
            originalR * (1 - alpha) +
            texturedR * alpha;

        pixels[index + 1] =
            originalG * (1 - alpha) +
            texturedG * alpha;

        pixels[index + 2] =
            originalB * (1 - alpha) +
            texturedB * alpha;
    }

    /*
     * Thêm độ bóng tự nhiên cho finish glossy/satin.
     */
    if (
        (finish === 'glossy' || finish === 'satin') &&
        Number(glossStrength) > 0
    ) {
        const glossAlpha = Math.min(
            finish === 'glossy' ? 0.18 : 0.10,
            Number(glossStrength) * 0.18
        );

        for (let index = 0; index < pixels.length; index += 4) {
            const maskStrength = maskPixels[index] / 255;

            if (maskStrength <= 0.08) {
                continue;
            }

            const luminance =
                (
                    0.2126 * pixels[index] +
                    0.7152 * pixels[index + 1] +
                    0.0722 * pixels[index + 2]
                ) / 255;

            const naturalHighlight =
                smoothStep(0.62, 0.94, luminance);

            const gloss =
                maskStrength *
                naturalHighlight *
                glossAlpha;

            pixels[index] =
                pixels[index] * (1 - gloss) +
                255 * gloss;
            pixels[index + 1] =
                pixels[index + 1] * (1 - gloss) +
                250 * gloss;
            pixels[index + 2] =
                pixels[index + 2] * (1 - gloss) +
                248 * gloss;
        }
    }

    context.putImageData(imageData, 0, 0);

    return canvas.toDataURL(
        'image/jpeg',
        0.95
    );
}

function LipstickTryOn() {
    const navigate = useNavigate();
    const fileInputRef = useRef(null);

    const [catalog, setCatalog] = useState([]);
    const [catalogState, setCatalogState] = useState('loading'); // loading | ready | error
    const [catalogError, setCatalogError] = useState('');

    const [brandId, setBrandId] = useState(ALL_BRANDS_VALUE);
    const [typeName, setTypeName] = useState('');
    const [colorKey, setColorKey] = useState('');

    const [photo, setPhoto] = useState(null); // { file, url }
    const [photoError, setPhotoError] = useState('');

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
                setCatalogError(err.message || 'Không thể tải danh mục son.');
                setCatalogState('error');
            });

        return () => {
            cancelled = true;
        };
    }, []);

    // ---------- Danh sách lựa chọn cho từng dropdown (phụ thuộc lẫn nhau) ----------
    const brands = useMemo(() => {
        const map = new Map();
        catalog.forEach((p) => {
            if (!map.has(p.brand_id)) map.set(p.brand_id, p.brand_name);
        });
        return Array.from(map, ([id, name]) => ({ id, name }));
    }, [catalog]);

    const productsForBrand = useMemo(
        () => catalog.filter((p) => !brandId || String(p.brand_id) === String(brandId)),
        [catalog, brandId]
    );

    const types = useMemo(
        () => Array.from(new Set(productsForBrand.map((p) => p.type))),
        [productsForBrand]
    );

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
                    colorName: c.color_name,
                    colorHex: c.color_hex,
                    opacity: Number(c.opacity ?? 0.58),
                    finish: c.finish || 'tint',
                    glossStrength: Number(c.gloss_strength ?? 0),
                    productId: p.id,
                    productName: p.name,
                    brandName: p.brand_name,
                    type: p.type,
                    price: p.price,
                }))
            ),
        [productsForType]
    );

    const selectedColorOption =
        colorOptions.find((o) => o.key === colorKey) || colorOptions[0] || null;

    // Giữ 3 dropdown luôn đồng bộ: đổi thương hiệu → tự chọn lại loại son hợp lệ,
    // đổi loại son → tự chọn lại màu son hợp lệ đầu tiên.
    useEffect(() => {
        if (types.length && !types.includes(typeName)) {
            setTypeName(types[0]);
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

        applyLipTint(
            photo.url,
            lipMaskUrl,
            selectedColorOption.colorHex,
            selectedColorOption.opacity,
            selectedColorOption.finish,
            selectedColorOption.glossStrength
        )
            .then(setResultImageUrl)
            .catch((error) => {
                console.error('LIP RENDER ERROR:', error);
            });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
        selectedColorOption?.colorHex,
        selectedColorOption?.opacity,
        selectedColorOption?.finish,
        selectedColorOption?.glossStrength,
    ]);

    // ---------- Chọn / chụp ảnh ----------
    const openPicker = (useFrontCamera) => {
        const input = fileInputRef.current;
        if (!input) return;
        if (useFrontCamera) input.setAttribute('capture', 'user');
        else input.removeAttribute('capture');
        input.click();
    };

    const handleFileChange = (event) => {
        const file = event.target.files?.[0];
        if (!file) return;

        setPhotoError('');
        setArState('idle');
        setResultImageUrl(null);
        setLipMaskUrl(null);

        if (!ALLOWED_MIME_TYPES.includes(file.type)) {
            setPhotoError('Chỉ chấp nhận ảnh JPG, JPEG, PNG hoặc WEBP.');
            return;
        }
        if (file.size > MAX_FILE_SIZE) {
            setPhotoError('Kích thước ảnh không được vượt quá 10 MB.');
            return;
        }

        if (photo?.url) URL.revokeObjectURL(photo.url);

        setPhoto({ file, url: URL.createObjectURL(file) });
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
            console.log('LIP TRY-ON SETTINGS:', selectedColorOption);

            const tintedUrl = await applyLipTint(
                photo.url,
                maskUrl,
                selectedColorOption.colorHex,
                selectedColorOption.opacity,
                selectedColorOption.finish,
                selectedColorOption.glossStrength
            );

            setLipMaskUrl(maskUrl);
            setResultImageUrl(tintedUrl);
            setArState('done');
        } catch (err) {
            setArError(err.message || 'Không thể thử son lúc này.');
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
            setCartMessage('Đã thêm vào giỏ hàng.');
            setTimeout(() => setCartMessage(''), 2500);
        } catch (err) {
            setCartMessageType('error');
            setCartMessage(err.message || 'Không thể thêm vào giỏ hàng.');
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
            setCartMessage(err.message || 'Không thể thêm vào giỏ hàng.');
            setTimeout(() => setCartMessage(''), 3000);
        }
    };

    const displayImageUrl = resultImageUrl || photo?.url || null;

    return (
        <>
            <Header />

            <main className="lt-page">
                <section className="lt-hero">
                    <h1>Thử son bằng AI</h1>
                    <p>
                        Khám phá sắc môi hoàn hảo dành cho bạn với công nghệ thực tế ảo tăng cường
                        (AR). Trải nghiệm chân thực, nhanh chóng và chuyên nghiệp.
                    </p>
                </section>

                <section className="lt-grid">
                    {/* ---------- CỘT TRÁI: tùy chọn trang điểm ---------- */}
                    <div className="lt-left-col">
                    <div className="lt-card lt-options-card">
                        <h2>Tùy chọn trang điểm</h2>

                        {catalogState === 'error' && (
                            <p className="lt-inline-error">{catalogError}</p>
                        )}

                        <div className="lt-field">
                            <label>Thương hiệu son</label>
                            <select
                                value={brandId}
                                onChange={(e) => setBrandId(e.target.value)}
                                disabled={catalogState !== 'ready'}
                            >
                                <option value={ALL_BRANDS_VALUE}>Tất cả thương hiệu</option>
                                {brands.map((b) => (
                                    <option key={b.id} value={b.id}>
                                        {b.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="lt-field">
                            <label>Loại son</label>
                            <select
                                value={typeName}
                                onChange={(e) => setTypeName(e.target.value)}
                                disabled={catalogState !== 'ready' || !types.length}
                            >
                                {types.map((t) => (
                                    <option key={t} value={t}>
                                        {t}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="lt-field">
                            <label>Màu son</label>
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
                            <button type="button" className="lt-btn" onClick={() => openPicker(true)}>
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                                    <path d="M4 8h3l1.6-2.4A1 1 0 0 1 9.4 5h5.2a1 1 0 0 1 .8.6L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />
                                    <circle cx="12" cy="13" r="3.4" />
                                </svg>
                                Chụp ảnh
                            </button>

                            <button type="button" className="lt-btn" onClick={() => openPicker(false)}>
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                                    <path d="M12 16V4M12 4 7.5 8.5M12 4l4.5 4.5" strokeLinecap="round" strokeLinejoin="round" />
                                    <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" strokeLinecap="round" />
                                </svg>
                                Tải ảnh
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

                    <div className="lt-tip-box">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                            <circle cx="12" cy="12" r="9" />
                            <path d="M12 8h.01M12 11v5" strokeLinecap="round" />
                        </svg>
                        <p>
                            <strong>Mẹo:</strong> Hãy đứng ở nơi có ánh sáng tốt để kết quả thử màu
                            son đạt độ chính xác cao nhất.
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
                                <img src={displayImageUrl} alt="Ảnh thử son" className="lt-ar-photo" />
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
                                            <h3>Đang phân tích vùng môi…</h3>
                                            <p>AI đang xác định chính xác đường viền môi của bạn.</p>
                                        </>
                                    ) : arState === 'error' ? (
                                        <>
                                            <h3>Không thể thử son</h3>
                                            <p>{arError}</p>
                                        </>
                                    ) : arState === 'no-photo' ? (
                                        <>
                                            <h3>Chưa có ảnh để thử son</h3>
                                            <p>Vui lòng chụp ảnh hoặc tải ảnh lên trước khi nhấn "Thử son".</p>
                                        </>
                                    ) : (
                                        <>
                                            <h3>Sẵn sàng để tỏa sáng?</h3>
                                            <p>Vui lòng cho phép truy cập camera hoặc tải ảnh lên để bắt đầu.</p>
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
                        {arState === 'processing' ? 'ĐANG XỬ LÝ…' : 'THỬ SON'}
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
                            Kết quả
                        </h2>
                        <span className="lt-result-hint">Gợi ý dựa trên tone da của bạn</span>
                    </div>

                    {catalogState === 'loading' ? (
                        <p className="lt-result-empty">Đang tải danh mục son…</p>
                    ) : !selectedColorOption ? (
                        <p className="lt-result-empty">
                            Chưa có màu son nào phù hợp với lựa chọn hiện tại.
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
                                    MUA NGAY
                                </button>
                                <button type="button" className="lt-addcart-btn" onClick={handleAddToCart}>
                                    THÊM VÀO GIỎ HÀNG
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
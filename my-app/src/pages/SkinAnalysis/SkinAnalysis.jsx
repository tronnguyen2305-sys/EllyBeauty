import {
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { useNavigate } from 'react-router-dom';

import './SkinAnalysis.css';
import Header from '../../components/Header/Header';
import Footer from '../../components/Footer/Footer';
import CameraCaptureModal from '../../components/CameraCapture/CameraCaptureModal';
import { useLanguage } from '../../context/LanguageContext';
import {
    analyzeAcneImages,
} from '../../services/acneAnalysisService';


const ZONES = [
    { key: 'tran', span: 3, icon: 'face' },
    { key: 'mui', span: 3, icon: 'scan' },
    { key: 'ma_trai', span: 2, icon: 'grid' },
    { key: 'cam', span: 2, icon: 'image' },
    { key: 'ma_phai', span: 2, icon: 'grid' },
];

const SKIN_TYPE_KEYS = [
    'oily',
    'dry',
    'combo',
    'normal',
    'sensitive',
];

const PRODUCTS_PER_PAGE = 8;

const TEXTS = {
    vi: {
        heroTitle: 'Phân tích da bằng AI',
        heroDesc:
            'Tải đủ 5 ảnh riêng biệt gồm trán, mũi, má trái, cằm và má phải. AI sẽ tổng hợp toàn bộ kết quả và gợi ý sản phẩm thật từ cơ sở dữ liệu.',
        skinTypeLabel: 'Loại da của bạn (nếu biết)',
        skinTypes: {
            oily: 'Da dầu',
            dry: 'Da khô',
            combo: 'Da hỗn hợp',
            normal: 'Da thường',
            sensitive: 'Da nhạy cảm',
        },
        takePhoto: 'Chụp ảnh',
        uploadPhoto: 'Tải ảnh',
        zoneLabels: {
            tran: 'Trán',
            mui: 'Mũi',
            ma_trai: 'Má trái',
            cam: 'Cằm',
            ma_phai: 'Má phải',
        },
        uploadedProgress: (count) =>
            `Đã tải ${count}/5 ảnh`,
        analyzeBtn: 'PHÂN TÍCH TỔNG THỂ',
        analyzingBtn: 'ĐANG PHÂN TÍCH 5 ẢNH…',
        reportTitle: 'Báo cáo tổng thể',
        emptyPlaceholder:
            'Vui lòng tải đủ 5 ảnh rồi nhấn “Phân tích tổng thể”.',
        missingPhotos:
            'Bạn phải tải đủ ảnh của cả 5 vùng trước khi phân tích.',
        analyzingText:
            'AI đang xử lý đồng thời 5 vùng da và tổng hợp kết quả…',
        errorPrefix: 'Không thể hoàn tất phân tích',
        requestFailed:
            'Phân tích thất bại. Hãy kiểm tra FastAPI, Laravel và kết nối database.',
        resultBasedOn:
            'Kết quả tổng hợp từ trán, mũi, hai má và cằm',
        activeAcne: 'mụn đang hoạt động',
        darkSpots: 'vết thâm',
        dominantType: 'Loại mụn chính',
        details: 'Chi tiết từng loại',
        annotatedImages: 'Kết quả từng vùng',
        warning: 'Lưu ý',
        noWarning:
            'Không có cảnh báo bổ sung. Tiếp tục duy trì chu trình chăm sóc dịu nhẹ.',
        productsTitle: 'Sản phẩm gợi ý từ cửa hàng',
        productsSubtitle:
            'Dữ liệu được lấy trực tiếp từ database và xếp hạng theo kết quả AI cùng loại da đã chọn.',
        buyNow: 'Xem sản phẩm',
        noProducts:
            'Chưa tìm thấy sản phẩm chăm sóc da phù hợp trong database.',
        invalidImage:
            'Chỉ chấp nhận ảnh JPG, JPEG, PNG hoặc WEBP.',
        imageTooLarge:
            'Kích thước mỗi ảnh không được vượt quá 10 MB.',
        discount: 'Giảm',
        score: 'Điểm phù hợp',
        previous: 'Trước',
        next: 'Sau',
    },
    en: {
        heroTitle: 'AI Skin Analysis',
        heroDesc:
            'Upload all five separate photos: forehead, nose, left cheek, chin, and right cheek. AI combines all results and recommends real products from the database.',
        skinTypeLabel: 'Your skin type (if known)',
        skinTypes: {
            oily: 'Oily skin',
            dry: 'Dry skin',
            combo: 'Combination skin',
            normal: 'Normal skin',
            sensitive: 'Sensitive skin',
        },
        takePhoto: 'Take photo',
        uploadPhoto: 'Upload photo',
        zoneLabels: {
            tran: 'Forehead',
            mui: 'Nose',
            ma_trai: 'Left cheek',
            cam: 'Chin',
            ma_phai: 'Right cheek',
        },
        uploadedProgress: (count) =>
            `${count}/5 images uploaded`,
        analyzeBtn: 'ANALYZE ALL 5 IMAGES',
        analyzingBtn: 'ANALYZING 5 IMAGES…',
        reportTitle: 'Overall report',
        emptyPlaceholder:
            'Upload all five images and press “Analyze all 5 images”.',
        missingPhotos:
            'All five facial-zone images are required.',
        analyzingText:
            'AI is processing five facial zones and combining the results…',
        errorPrefix: 'Could not complete the analysis',
        requestFailed:
            'Analysis failed. Check FastAPI, Laravel, and the database connection.',
        resultBasedOn:
            'Combined result from the forehead, nose, both cheeks, and chin',
        activeAcne: 'active acne lesions',
        darkSpots: 'dark spots',
        dominantType: 'Dominant acne type',
        details: 'Breakdown by type',
        annotatedImages: 'Results by facial zone',
        warning: 'Notice',
        noWarning:
            'No additional warnings. Continue a gentle skincare routine.',
        productsTitle: 'Store recommendations',
        productsSubtitle:
            'Products are loaded directly from the database and ranked using the AI result and selected skin type.',
        buyNow: 'View product',
        noProducts:
            'No suitable skincare products were found in the database.',
        invalidImage:
            'Only JPG, JPEG, PNG, or WEBP images are accepted.',
        imageTooLarge:
            'Each image must not exceed 10 MB.',
        discount: 'Save',
        score: 'Match score',
        previous: 'Previous',
        next: 'Next',
    },
};

const ALLOWED_MIME_TYPES = [
    'image/jpeg',
    'image/png',
    'image/webp',
];

const MAX_FILE_SIZE =
    10 * 1024 * 1024;


function ZoneIcon({ type }) {
    switch (type) {
        case 'scan':
            return (
                <svg
                    width="26"
                    height="26"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                >
                    <path
                        d="M4 8V5a1 1 0 0 1 1-1h3M20 8V5a1 1 0 0 0-1-1h-3M4 16v3a1 1 0 0 0 1 1h3M20 16v3a1 1 0 0 1-1 1h-3"
                        strokeLinecap="round"
                    />
                    <circle cx="12" cy="12" r="3" />
                </svg>
            );

        case 'grid':
            return (
                <svg
                    width="26"
                    height="26"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                >
                    <rect
                        x="4"
                        y="4"
                        width="6"
                        height="6"
                        rx="1"
                    />
                    <rect
                        x="14"
                        y="4"
                        width="6"
                        height="6"
                        rx="1"
                    />
                    <rect
                        x="4"
                        y="14"
                        width="6"
                        height="6"
                        rx="1"
                    />
                    <rect
                        x="14"
                        y="14"
                        width="6"
                        height="6"
                        rx="1"
                    />
                </svg>
            );

        case 'image':
            return (
                <svg
                    width="26"
                    height="26"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                >
                    <rect
                        x="3"
                        y="4"
                        width="18"
                        height="16"
                        rx="2"
                    />
                    <circle
                        cx="9"
                        cy="10"
                        r="1.6"
                    />
                    <path
                        d="M21 16l-5.5-5.5a2 2 0 0 0-2.8 0L4 19"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
            );

        default:
            return (
                <svg
                    width="26"
                    height="26"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                >
                    <circle
                        cx="12"
                        cy="12"
                        r="9"
                    />
                    <circle
                        cx="9"
                        cy="10.5"
                        r="1"
                        fill="currentColor"
                        stroke="none"
                    />
                    <circle
                        cx="15"
                        cy="10.5"
                        r="1"
                        fill="currentColor"
                        stroke="none"
                    />
                    <path
                        d="M9 15c1 1 5 1 6 0"
                        strokeLinecap="round"
                    />
                </svg>
            );
    }
}


function getLocalizedValue(
    object,
    language,
    viKey,
    enKey
) {
    if (!object) {
        return '';
    }

    return language === 'en'
        ? object[enKey]
        : object[viKey];
}


function formatMoney(
    amount,
    language
) {
    return new Intl.NumberFormat(
        language === 'en'
            ? 'en-US'
            : 'vi-VN',
        {
            style: 'currency',
            currency: 'VND',
            maximumFractionDigits: 0,
        }
    ).format(Number(amount || 0));
}


function SkinAnalysis() {
    const navigate = useNavigate();
    const { language } = useLanguage();

    const currentLanguage =
        language === 'en' ? 'en' : 'vi';

    const text = TEXTS[currentLanguage];

    const [skinType, setSkinType] =
        useState('combo');

    const [photos, setPhotos] =
        useState({});

    const [status, setStatus] =
        useState('idle');

    const [errorMessage, setErrorMessage] =
        useState('');

    const [result, setResult] =
        useState(null);

    const [zoneResults, setZoneResults] =
        useState([]);

    const [
        recommendations,
        setRecommendations,
    ] = useState([]);

    const [page, setPage] =
        useState(1);

    const [cameraZoneKey, setCameraZoneKey] =
        useState(null);

    const inputRefs = useRef({});
    const urlsRef = useRef({});

    const uploadedCount =
        Object.keys(photos).length;

    const allPhotosReady =
        uploadedCount === ZONES.length;


    useEffect(() => {
        return () => {
            Object.values(
                urlsRef.current
            ).forEach((url) => {
                URL.revokeObjectURL(url);
            });
        };
    }, []);


    const handleFile = (
        zoneKey,
        file
    ) => {
        if (!file) {
            return;
        }

        if (
            !ALLOWED_MIME_TYPES.includes(
                file.type
            )
        ) {
            setStatus('error');
            setErrorMessage(
                text.invalidImage
            );
            return;
        }

        if (file.size > MAX_FILE_SIZE) {
            setStatus('error');
            setErrorMessage(
                text.imageTooLarge
            );
            return;
        }

        if (
            urlsRef.current[zoneKey]
        ) {
            URL.revokeObjectURL(
                urlsRef.current[zoneKey]
            );
        }

        const url =
            URL.createObjectURL(file);

        urlsRef.current[zoneKey] =
            url;

        setPhotos((previous) => ({
            ...previous,
            [zoneKey]: {
                file,
                url,
            },
        }));

        setStatus('idle');
        setErrorMessage('');
        setResult(null);
        setZoneResults([]);
        setRecommendations([]);
        setPage(1);
    };


    const openPicker = (
        zoneKey,
        capture
    ) => {
        const input =
            inputRefs.current[zoneKey];

        if (!input) {
            return;
        }

        if (capture) {
            input.setAttribute(
                'capture',
                'environment'
            );
        } else {
            input.removeAttribute(
                'capture'
            );
        }

        input.click();
    };

    const handleCameraCapture = (file) => {
        if (cameraZoneKey) {
            handleFile(cameraZoneKey, file);
        }
    };


    const firstEmptyZone = () => (
        ZONES.find(
            (zone) => !photos[zone.key]
        )?.key || ZONES[0].key
    );


    const handleAnalyze = async () => {
        if (!allPhotosReady) {
            setStatus('empty');
            setErrorMessage(
                text.missingPhotos
            );
            return;
        }

        setStatus('analyzing');
        setErrorMessage('');
        setResult(null);
        setZoneResults([]);
        setRecommendations([]);
        setPage(1);

        try {
            const token =
                localStorage.getItem('token');

            const response =
                await analyzeAcneImages(
                    photos,
                    {
                        skinType,
                        conf: 0.25,
                        imgsz: 960,
                        token,
                    }
                );

            setResult(
                response.data.analysis
            );

            setZoneResults(
                response.data.zones || []
            );

            setRecommendations(
                response.data
                    .recommendations || []
            );

            setStatus('done');
        } catch (requestError) {
            const message =
                requestError
                    ?.response
                    ?.data
                    ?.message
                || requestError
                    ?.response
                    ?.data
                    ?.ai_error
                || requestError?.message
                || text.requestFailed;

            setErrorMessage(message);
            setStatus('error');
        }
    };


    const typeRows = useMemo(() => {
        if (!result?.type_counts) {
            return [];
        }

        return Object.entries(
            result.type_counts
        ).map(
            ([typeCode, item]) => ({
                typeCode,
                name:
                    currentLanguage === 'en'
                        ? item.name_en
                        : item.name_vi,
                count: item.count,
            })
        );
    }, [result, currentLanguage]);


    const warningMessages =
        currentLanguage === 'en'
            ? (
                result
                    ?.warning_messages_en
                || []
            )
            : (
                result
                    ?.warning_messages_vi
                || []
            );


    const severityName =
        getLocalizedValue(
            result,
            currentLanguage,
            'severity_name_vi',
            'severity_name_en'
        );


    const dominantTypeName =
        getLocalizedValue(
            result,
            currentLanguage,
            'dominant_acne_type_name_vi',
            'dominant_acne_type_name_en'
        );


    const disclaimer =
        getLocalizedValue(
            result,
            currentLanguage,
            'disclaimer_vi',
            'disclaimer_en'
        );


    const dotClassFor = (count) => {
        if (!count) {
            return 'dot-ok';
        }

        if (count <= 2) {
            return 'dot-warn';
        }

        return 'dot-danger';
    };


    const pageCount = Math.max(
        1,
        Math.ceil(
            recommendations.length
            / PRODUCTS_PER_PAGE
        )
    );


    const visibleProducts = useMemo(() => {
        const start =
            (page - 1)
            * PRODUCTS_PER_PAGE;

        return recommendations.slice(
            start,
            start + PRODUCTS_PER_PAGE
        );
    }, [recommendations, page]);


    useEffect(() => {
        if (page > pageCount) {
            setPage(pageCount);
        }
    }, [page, pageCount]);


    return (
        <>
            <Header />

            <main className="skin-analysis-page">
                <section className="sa-hero">
                    <h1>{text.heroTitle}</h1>
                    <p>{text.heroDesc}</p>
                </section>

                <section className="sa-grid">
                    <div className="sa-card sa-upload-card">
                        <div className="sa-skin-type-row">
                            <div className="sa-select-wrap">
                                <label>
                                    {text.skinTypeLabel}
                                </label>

                                <select
                                    value={skinType}
                                    onChange={(event) =>
                                        setSkinType(
                                            event.target.value
                                        )
                                    }
                                >
                                    {SKIN_TYPE_KEYS.map(
                                        (key) => (
                                            <option
                                                key={key}
                                                value={key}
                                            >
                                                {
                                                    text
                                                        .skinTypes[
                                                        key
                                                    ]
                                                }
                                            </option>
                                        )
                                    )}
                                </select>
                            </div>

                            <button
                                type="button"
                                className="sa-btn sa-btn-primary"
                                onClick={() =>
                                    setCameraZoneKey(
                                        firstEmptyZone()
                                    )
                                }
                            >
                                <span aria-hidden="true">
                                    📷
                                </span>
                                {text.takePhoto}
                            </button>

                            <button
                                type="button"
                                className="sa-btn sa-btn-outline"
                                onClick={() =>
                                    openPicker(
                                        firstEmptyZone(),
                                        false
                                    )
                                }
                            >
                                <span aria-hidden="true">
                                    ⬆
                                </span>
                                {text.uploadPhoto}
                            </button>

                            <span
                                className={
                                    allPhotosReady
                                        ? 'sa-upload-count complete'
                                        : 'sa-upload-count'
                                }
                            >
                                {
                                    text.uploadedProgress(
                                        uploadedCount
                                    )
                                }
                            </span>
                        </div>

                        <CameraCaptureModal
                            open={Boolean(cameraZoneKey)}
                            title={
                                cameraZoneKey
                                    ? `Chụp ảnh vùng: ${text.zoneLabels[cameraZoneKey]}`
                                    : 'Chụp ảnh'
                            }
                            onCapture={handleCameraCapture}
                            onClose={() => setCameraZoneKey(null)}
                        />

                        <div className="sa-zone-grid">
                            {ZONES.map((zone) => (
                                <button
                                    type="button"
                                    key={zone.key}
                                    className={
                                        `sa-zone ${
                                            photos[zone.key]
                                                ? 'filled'
                                                : ''
                                        }`
                                    }
                                    style={{
                                        gridColumn:
                                            `span ${zone.span}`,
                                    }}
                                    onClick={() =>
                                        openPicker(
                                            zone.key,
                                            false
                                        )
                                    }
                                >
                                    <input
                                        ref={(element) => {
                                            inputRefs.current[
                                                zone.key
                                            ] = element;
                                        }}
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        hidden
                                        onChange={(event) =>
                                            handleFile(
                                                zone.key,
                                                event
                                                    .target
                                                    .files?.[0]
                                            )
                                        }
                                    />

                                    {photos[zone.key] ? (
                                        <img
                                            src={
                                                photos[
                                                    zone.key
                                                ].url
                                            }
                                            alt={
                                                text.zoneLabels[
                                                    zone.key
                                                ]
                                            }
                                            className="sa-zone-img"
                                        />
                                    ) : (
                                        <ZoneIcon
                                            type={zone.icon}
                                        />
                                    )}

                                    <span>
                                        {
                                            text.zoneLabels[
                                                zone.key
                                            ]
                                        }
                                    </span>
                                </button>
                            ))}
                        </div>

                        {status === 'empty' && (
                            <div className="sa-inline-error">
                                {text.missingPhotos}
                            </div>
                        )}

                        <button
                            type="button"
                            className="sa-analyze-btn"
                            onClick={handleAnalyze}
                            disabled={
                                status === 'analyzing'
                                || !allPhotosReady
                            }
                        >
                            {
                                status === 'analyzing'
                                    ? text.analyzingBtn
                                    : text.analyzeBtn
                            }
                        </button>
                    </div>

                    <div className="sa-card sa-report-card">
                        <h2>
                            <span aria-hidden="true">
                                📋
                            </span>
                            {text.reportTitle}
                        </h2>

                        {status === 'idle'
                        || status === 'empty' ? (
                            <>
                                <div className="sa-report-placeholder">
                                    <div className="sa-shield">
                                        🛡
                                    </div>
                                    <p>
                                        {
                                            status === 'empty'
                                                ? text.missingPhotos
                                                : text.emptyPlaceholder
                                        }
                                    </p>
                                </div>

                                <div className="sa-skeleton-lines">
                                    <span className="sk sk-1" />
                                    <span className="sk sk-2" />
                                    <span className="sk sk-3" />
                                    <span className="sk sk-block" />
                                </div>
                            </>
                        ) : status === 'analyzing' ? (
                            <div className="sa-analyzing">
                                <div className="sa-spinner" />
                                <p>
                                    {text.analyzingText}
                                </p>

                                <div className="sa-skeleton-lines">
                                    <span className="sk sk-1 pulse" />
                                    <span className="sk sk-2 pulse" />
                                    <span className="sk sk-3 pulse" />
                                    <span className="sk sk-block pulse" />
                                </div>
                            </div>
                        ) : status === 'error' ? (
                            <div className="sa-error-box">
                                <div className="sa-shield sa-shield-danger">
                                    !
                                </div>

                                <strong>
                                    {text.errorPrefix}
                                </strong>

                                <p>{errorMessage}</p>
                            </div>
                        ) : (
                            <div className="sa-result">
                                <div className="sa-score-row">
                                    <div className="sa-score-circle">
                                        <span>
                                            {severityName}
                                        </span>
                                    </div>

                                    <div>
                                        <div className="sa-result-type">
                                            {
                                                dominantTypeName
                                                || text.dominantType
                                            }
                                        </div>

                                        <div className="sa-result-sub">
                                            {
                                                text.resultBasedOn
                                            }
                                        </div>
                                    </div>
                                </div>

                                <ul className="sa-issue-list">
                                    <li>
                                        <span
                                            className={
                                                `dot ${
                                                    dotClassFor(
                                                        result
                                                            .active_acne_count
                                                    )
                                                }`
                                            }
                                        />
                                        {
                                            result
                                                .active_acne_count
                                        }{' '}
                                        {text.activeAcne}
                                    </li>

                                    <li>
                                        <span
                                            className={
                                                `dot ${
                                                    dotClassFor(
                                                        result
                                                            .dark_spot_count
                                                    )
                                                }`
                                            }
                                        />
                                        {
                                            result
                                                .dark_spot_count
                                        }{' '}
                                        {text.darkSpots}
                                    </li>

                                    {typeRows.map((row) => (
                                        <li key={row.typeCode}>
                                            <span
                                                className={
                                                    `dot ${
                                                        dotClassFor(
                                                            row.count
                                                        )
                                                    }`
                                                }
                                            />
                                            {row.name}: {row.count}
                                        </li>
                                    ))}
                                </ul>

                                {zoneResults.length > 0 && (
                                    <div className="sa-zone-results">
                                        <strong>
                                            {
                                                text.annotatedImages
                                            }
                                        </strong>

                                        <div className="sa-zone-results-grid">
                                            {zoneResults.map(
                                                (zoneResult) => (
                                                    <figure
                                                        key={
                                                            zoneResult
                                                                .zone_code
                                                        }
                                                        className="sa-zone-result"
                                                    >
                                                        {
                                                            zoneResult
                                                                .annotated_image_url
                                                            && (
                                                                <img
                                                                    src={
                                                                        zoneResult
                                                                            .annotated_image_url
                                                                    }
                                                                    alt={
                                                                        text
                                                                            .zoneLabels[
                                                                            zoneResult
                                                                                .zone_code
                                                                        ]
                                                                    }
                                                                />
                                                            )
                                                        }

                                                        <figcaption>
                                                            {
                                                                text
                                                                    .zoneLabels[
                                                                    zoneResult
                                                                        .zone_code
                                                                ]
                                                            }
                                                            {' · '}
                                                            {
                                                                zoneResult
                                                                    .active_acne_count
                                                            }{' '}
                                                            {
                                                                text.activeAcne
                                                            }
                                                        </figcaption>
                                                    </figure>
                                                )
                                            )}
                                        </div>
                                    </div>
                                )}

                                <div className="sa-routine">
                                    <strong>
                                        {text.warning}
                                    </strong>

                                    {warningMessages.length > 0 ? (
                                        <ul className="sa-warning-list">
                                            {warningMessages.map(
                                                (message) => (
                                                    <li key={message}>
                                                        {message}
                                                    </li>
                                                )
                                            )}
                                        </ul>
                                    ) : (
                                        <p>
                                            {text.noWarning}
                                        </p>
                                    )}

                                    {disclaimer && (
                                        <p className="sa-disclaimer">
                                            {disclaimer}
                                        </p>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </section>

                {status === 'done' && (
                    <section className="sa-products">
                        <div className="sa-products-head">
                            <div>
                                <h2>
                                    {text.productsTitle}
                                </h2>
                                <p>
                                    {
                                        text.productsSubtitle
                                    }
                                </p>
                            </div>

                            {pageCount > 1 && (
                                <div className="sa-slider-nav">
                                    <button
                                        type="button"
                                        aria-label={
                                            text.previous
                                        }
                                        disabled={page <= 1}
                                        onClick={() =>
                                            setPage(
                                                (value) =>
                                                    Math.max(
                                                        1,
                                                        value - 1
                                                    )
                                            )
                                        }
                                    >
                                        ‹
                                    </button>

                                    <button
                                        type="button"
                                        aria-label={
                                            text.next
                                        }
                                        disabled={
                                            page >= pageCount
                                        }
                                        onClick={() =>
                                            setPage(
                                                (value) =>
                                                    Math.min(
                                                        pageCount,
                                                        value + 1
                                                    )
                                            )
                                        }
                                    >
                                        ›
                                    </button>
                                </div>
                            )}
                        </div>

                        {visibleProducts.length === 0 ? (
                            <div className="sa-products-empty">
                                {text.noProducts}
                            </div>
                        ) : (
                            <div className="sa-product-grid">
                                {visibleProducts.map(
                                    (product) => {
                                        const productName =
                                            currentLanguage === 'en'
                                                ? (
                                                    product.name_en
                                                    || product.name
                                                )
                                                : product.name;

                                        const reason =
                                            currentLanguage === 'en'
                                                ? product.reason_en
                                                : product.reason_vi;

                                        const hasDiscount =
                                            Number(
                                                product
                                                    .discount_value
                                            ) > 0;

                                        return (
                                            <article
                                                className="sa-product-card"
                                                key={product.id}
                                            >
                                                {hasDiscount && (
                                                    <span className="sa-discount-badge">
                                                        {
                                                            text.discount
                                                        }{' '}
                                                        {
                                                            formatMoney(
                                                                product
                                                                    .discount_value,
                                                                currentLanguage
                                                            )
                                                        }
                                                    </span>
                                                )}

                                                <div className="sa-product-image">
                                                    {product.image_url ? (
                                                        <img
                                                            src={
                                                                product
                                                                    .image_url
                                                            }
                                                            alt={
                                                                productName
                                                            }
                                                        />
                                                    ) : (
                                                        <span
                                                            className="sa-product-placeholder"
                                                            aria-hidden="true"
                                                        >
                                                            🧴
                                                        </span>
                                                    )}
                                                </div>

                                                <div className="sa-product-info">
                                                    <span className="sa-product-category">
                                                        {
                                                            currentLanguage
                                                            === 'en'
                                                                ? product
                                                                    .category_name_en
                                                                : product
                                                                    .category_name
                                                        }
                                                    </span>

                                                    <h3>
                                                        {
                                                            productName
                                                        }
                                                    </h3>

                                                    <p className="sa-product-reason">
                                                        {reason}
                                                    </p>

                                                    <span className="sa-product-score">
                                                        {
                                                            text.score
                                                        }:{' '}
                                                        {
                                                            product.score
                                                        }
                                                    </span>

                                                    <div className="sa-price-row">
                                                        <span className="sa-price">
                                                            {
                                                                formatMoney(
                                                                    product
                                                                        .final_price,
                                                                    currentLanguage
                                                                )
                                                            }
                                                        </span>

                                                        {hasDiscount && (
                                                            <span className="sa-price-old">
                                                                {
                                                                    formatMoney(
                                                                        product
                                                                            .price,
                                                                        currentLanguage
                                                                    )
                                                                }
                                                            </span>
                                                        )}
                                                    </div>

                                                    <button
                                                        type="button"
                                                        className="sa-buy-btn"
                                                        onClick={() =>
                                                            navigate(
                                                                `/products/${product.id}`
                                                            )
                                                        }
                                                    >
                                                        {
                                                            text.buyNow
                                                        }
                                                    </button>
                                                </div>
                                            </article>
                                        );
                                    }
                                )}
                            </div>
                        )}

                        {pageCount > 1 && (
                            <div className="sa-pagination">
                                {Array.from(
                                    {
                                        length:
                                            pageCount,
                                    },
                                    (_, index) =>
                                        index + 1
                                ).map((pageNumber) => (
                                    <button
                                        key={pageNumber}
                                        type="button"
                                        className={
                                            page
                                            === pageNumber
                                                ? 'active'
                                                : ''
                                        }
                                        onClick={() =>
                                            setPage(
                                                pageNumber
                                            )
                                        }
                                    >
                                        {pageNumber}
                                    </button>
                                ))}
                            </div>
                        )}
                    </section>
                )}
            </main>

            <Footer />
        </>
    );
}


export default SkinAnalysis;
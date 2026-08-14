import { useEffect } from 'react';
import './VoucherDetailModal.css';
import { useTranslation } from '../../hooks/useTranslation';
import { useLocalizedField } from '../../hooks/useLocalizedField';

export default function VoucherDetailModal({
    voucher,
    onClose,
    onUseNow,
}) {
    const { language, tr } = useTranslation();
    const { getField } = useLocalizedField();

    const formatMoney = (value) =>
        `${Number(value || 0).toLocaleString(language === 'en' ? 'en-US' : 'vi-VN')}đ`;

    const formatDate = (value) => {
        if (!value) return tr('Không giới hạn', 'No limit');

        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return String(value);

        return date.toLocaleDateString(language === 'en' ? 'en-US' : 'vi-VN');
    };

    const getVoucherTitle = (item) => {
        if (!item) return '';

        if (item.is_free_shipping) {
            return tr('Miễn phí vận chuyển', 'Free shipping');
        }

        if (item.discount_type === 'percent') {
            return tr(
                `Giảm ${Number(item.discount_value || 0)}%`,
                `${Number(item.discount_value || 0)}% off`
            );
        }

        return tr(
            `Giảm ${formatMoney(item.discount_value)}`,
            `${formatMoney(item.discount_value)} off`
        );
    };

    useEffect(() => {
        if (!voucher) return undefined;

        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                onClose?.();
            }
        };

        const oldOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', handleKeyDown);

        return () => {
            document.body.style.overflow = oldOverflow;
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [voucher, onClose]);

    if (!voucher) return null;

    const maxDiscount = Number(voucher.max_discount_value || 0);
    const minOrder = Number(voucher.min_order_value || 0);
    const remaining = voucher.remaining_quantity;
    const localizedDescription = getField(voucher, 'description');
    const localizedScope = getField(voucher, 'applicable_scope') || voucher.applicable_scope;

    return (
        <div
            className="elly-voucher-modal-backdrop"
            role="presentation"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                    onClose?.();
                }
            }}
        >
            <section
                className="elly-voucher-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="elly-voucher-modal-title"
            >
                <button
                    type="button"
                    className="elly-voucher-modal-close"
                    onClick={onClose}
                    aria-label={tr('Đóng chi tiết voucher', 'Close voucher details')}
                >
                    ×
                </button>

                <div className="elly-voucher-modal-header">
                    <span>VOUCHER ELLY BEAUTY</span>
                    <strong>{voucher.code}</strong>
                </div>

                <div className="elly-voucher-modal-body">
                    <h2 id="elly-voucher-modal-title">
                        {getVoucherTitle(voucher)}
                    </h2>

                    <p className="elly-voucher-modal-description">
                        {localizedDescription || tr(
                            'Mã ưu đãi dành cho khách hàng Elly Beauty.',
                            'A special offer for Elly Beauty customers.'
                        )}
                    </p>

                    <dl className="elly-voucher-detail-grid">
                        <div>
                            <dt>{tr('Mã voucher', 'Voucher code')}</dt>
                            <dd>{voucher.code}</dd>
                        </div>

                        <div>
                            <dt>{tr('Đơn tối thiểu', 'Minimum order')}</dt>
                            <dd>{formatMoney(minOrder)}</dd>
                        </div>

                        <div>
                            <dt>{tr('Giảm tối đa', 'Maximum discount')}</dt>
                            <dd>
                                {maxDiscount > 0
                                    ? formatMoney(maxDiscount)
                                    : tr('Không giới hạn', 'No limit')}
                            </dd>
                        </div>

                        <div>
                            <dt>{tr('Thời gian áp dụng', 'Valid period')}</dt>
                            <dd>
                                {formatDate(voucher.start_date)} - {' '}
                                {formatDate(voucher.expired_at)}
                            </dd>
                        </div>

                        <div>
                            <dt>{tr('Sản phẩm áp dụng', 'Applicable products')}</dt>
                            <dd>
                                {localizedScope
                                    || (Number(voucher.products_count || 0) > 0
                                        ? tr(
                                            `Áp dụng cho ${voucher.products_count} sản phẩm được chọn.`,
                                            `Applies to ${voucher.products_count} selected products.`
                                        )
                                        : tr(
                                            'Áp dụng cho tất cả sản phẩm đủ điều kiện.',
                                            'Applies to all eligible products.'
                                        ))}
                            </dd>
                        </div>

                        <div>
                            <dt>{tr('Số lượt còn lại', 'Remaining uses')}</dt>
                            <dd>
                                {remaining === null || remaining === undefined
                                    ? tr('Không giới hạn', 'No limit')
                                    : Number(remaining).toLocaleString(language === 'en' ? 'en-US' : 'vi-VN')}
                            </dd>
                        </div>
                    </dl>
                </div>

                <div className="elly-voucher-modal-actions">
                    <button
                        type="button"
                        className="elly-voucher-modal-secondary"
                        onClick={onClose}
                    >
                        {tr('Đóng', 'Close')}
                    </button>

                    <button
                        type="button"
                        className="elly-voucher-modal-primary"
                        onClick={() => onUseNow?.(voucher)}
                    >
                        {tr('Dùng ngay', 'Use now')}
                    </button>
                </div>
            </section>
        </div>
    );
}

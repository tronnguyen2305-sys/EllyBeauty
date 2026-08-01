import { useEffect } from 'react';
import './VoucherDetailModal.css';

const formatMoney = (value) =>
    `${Number(value || 0).toLocaleString('vi-VN')}đ`;

const formatDate = (value) => {
    if (!value) return 'Không giới hạn';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return String(value);
    }

    return date.toLocaleDateString('vi-VN');
};

const getVoucherTitle = (voucher) => {
    if (!voucher) return '';

    if (voucher.is_free_shipping) {
        return 'Miễn phí vận chuyển';
    }

    if (voucher.discount_type === 'percent') {
        return `Giảm ${Number(voucher.discount_value || 0)}%`;
    }

    return `Giảm ${formatMoney(voucher.discount_value)}`;
};

export default function VoucherDetailModal({
    voucher,
    onClose,
    onUseNow,
}) {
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
                    aria-label="Đóng chi tiết voucher"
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
                        {voucher.description || 'Mã ưu đãi dành cho khách hàng Elly Beauty.'}
                    </p>

                    <dl className="elly-voucher-detail-grid">
                        <div>
                            <dt>Mã voucher</dt>
                            <dd>{voucher.code}</dd>
                        </div>

                        <div>
                            <dt>Đơn tối thiểu</dt>
                            <dd>{formatMoney(minOrder)}</dd>
                        </div>

                        <div>
                            <dt>Giảm tối đa</dt>
                            <dd>
                                {maxDiscount > 0
                                    ? formatMoney(maxDiscount)
                                    : 'Không giới hạn'}
                            </dd>
                        </div>

                        <div>
                            <dt>Thời gian áp dụng</dt>
                            <dd>
                                {formatDate(voucher.start_date)} - {' '}
                                {formatDate(voucher.expired_at)}
                            </dd>
                        </div>

                        <div>
                            <dt>Sản phẩm áp dụng</dt>
                            <dd>
                                {voucher.applicable_scope
                                    || (Number(voucher.products_count || 0) > 0
                                        ? `Áp dụng cho ${voucher.products_count} sản phẩm được chọn.`
                                        : 'Áp dụng cho tất cả sản phẩm đủ điều kiện.')}
                            </dd>
                        </div>

                        <div>
                            <dt>Số lượt còn lại</dt>
                            <dd>
                                {remaining === null || remaining === undefined
                                    ? 'Không giới hạn'
                                    : Number(remaining).toLocaleString('vi-VN')}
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
                        Đóng
                    </button>

                    <button
                        type="button"
                        className="elly-voucher-modal-primary"
                        onClick={() => onUseNow?.(voucher)}
                    >
                        Dùng ngay
                    </button>
                </div>
            </section>
        </div>
    );
}

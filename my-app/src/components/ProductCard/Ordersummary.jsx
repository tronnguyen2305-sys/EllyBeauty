// src/components/ProductCard/Ordersummary.jsx
import React from 'react';
import { useNavigate } from 'react-router-dom';
import './Ordersummary .css';
import { useTranslation } from '../../hooks/useTranslation';

export default function OrderSummary({
  summary,
  voucherCode,
  setVoucherCode,
  voucherInfo,
  voucherError,
  voucherLoading,
  onApplyVoucher,
  loading,
}) {
  const navigate = useNavigate();
  const { language, tr } = useTranslation();

  const subtotal = Number(summary?.subtotal || 0);
  const shipping = Number(summary?.shipping_fee ?? summary?.shipping ?? 0);
  const discount = Number(summary?.discount_amount ?? summary?.discount ?? 0);
  const total = Number(summary?.total ?? subtotal + shipping - discount);

  function formatPrice(n) {
    return Number(n).toLocaleString(language === 'en' ? 'en-US' : 'vi-VN') + 'đ';
  }

  const handleGoCheckout = () => {
    if (loading || subtotal === 0) return;

    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login?redirect=/checkout');
      return;
    }

    navigate('/checkout');
  };

  function handleKeyDown(e) {
    if (e.key === 'Enter') onApplyVoucher();
  }

  return (
    <div className="os-wrap">
      <h2 className="os-title">
        {tr('Tổng kết đơn hàng', 'Order summary')}
      </h2>

      <div className="os-voucher-section">
        <label className="os-label">
          {tr('Mã khuyến mãi', 'Promo code')}
        </label>

        <div className="os-voucher-row">
          <input
            type="text"
            className={`os-input ${voucherError ? 'is-error' : ''} ${voucherInfo ? 'is-success' : ''}`}
            placeholder={tr('Nhập mã...', 'Enter code...')}
            value={voucherCode}
            onChange={e => setVoucherCode(e.target.value.toUpperCase())}
            onKeyDown={handleKeyDown}
            disabled={!!voucherInfo}
          />

          <button
            className="os-apply-btn"
            onClick={onApplyVoucher}
            disabled={voucherLoading || !!voucherInfo || !voucherCode?.trim()}
            type="button"
          >
            {voucherLoading ? '...' : tr('Áp dụng', 'Apply')}
          </button>
        </div>

        {voucherError && (
          <p className="os-msg error">{voucherError}</p>
        )}

        {voucherInfo && (
          <p className="os-msg success">
            {voucherInfo.message || tr('Áp dụng mã thành công.', 'Promo code applied successfully.')}
          </p>
        )}
      </div>

      <hr className="os-divider" />

      <div className="os-rows">
        <div className="os-row">
          <span>{tr('Tạm tính', 'Subtotal')}</span>
          <span>{loading ? '—' : formatPrice(subtotal)}</span>
        </div>

        <div className="os-row">
          <span>{tr('Phí vận chuyển', 'Shipping')}</span>
          <span className={shipping === 0 ? 'os-free' : ''}>
            {loading
              ? '—'
              : shipping === 0
                ? tr('MIỄN PHÍ', 'FREE')
                : formatPrice(shipping)}
          </span>
        </div>

        {discount > 0 && (
          <div className="os-row">
            <span>{tr('Giảm giá', 'Discount')}</span>
            <span className="os-discount">− {formatPrice(discount)}</span>
          </div>
        )}
      </div>

      <hr className="os-divider" />

      <div className="os-total">
        <span className="os-total-label">
          {tr('Tổng cộng', 'Total')}
        </span>
        <span className="os-total-price">
          {loading ? '—' : formatPrice(total)}
        </span>
      </div>

      <button
        type="button"
        className="os-checkout-btn"
        disabled={loading || subtotal === 0}
        onClick={handleGoCheckout}
      >
        {tr('Thanh toán ngay', 'Checkout now')}
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
          <line x1="1" y1="10" x2="23" y2="10" />
        </svg>
      </button>

      <div className="os-trust">
        <span className="os-trust-item">
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </svg>
          {tr('Bảo mật 100%', '100% secure')}
        </span>

        <span className="os-trust-item">
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <rect x="1" y="3" width="15" height="13" />
            <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
            <circle cx="5.5" cy="18.5" r="2.5" />
            <circle cx="18.5" cy="18.5" r="2.5" />
          </svg>
          {tr('Giao hàng nhanh', 'Fast delivery')}
        </span>
      </div>
    </div>
  );
}

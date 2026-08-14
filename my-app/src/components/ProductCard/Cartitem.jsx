// src/components/CartItem.jsx
import React from 'react';
import './Cartitem.css';
import { useTranslation } from '../../hooks/useTranslation';
import { useLocalizedField } from '../../hooks/useLocalizedField';

const PLACEHOLDER = 'https://via.placeholder.com/90x90?text=No+Image';

export default function CartItem({ item, onUpdateQty, onRemove }) {
  const { language, tr } = useTranslation();
  const { getField } = useLocalizedField();

  const product = item.product || item;
  const productName =
    getField(product, 'name') ||
    item.product_name ||
    item.name ||
    tr('Sản phẩm', 'Product');

  const productImage =
    item.image ||
    item.product_image ||
    product.image ||
    product.images?.[0]?.image_url ||
    product.images?.[0]?.image ||
    PLACEHOLDER;

  const quantity = Number(item.quantity || item.qty || 1);
  const price = Number(item.price ?? product.price ?? 0);

  function formatPrice(n) {
    return Number(n).toLocaleString(language === 'en' ? 'en-US' : 'vi-VN') + 'đ';
  }

  function handleMinus() {
    if (quantity <= 1) return;
    onUpdateQty(item.id, quantity - 1);
  }

  function handlePlus() {
    onUpdateQty(item.id, quantity + 1);
  }

  return (
    <div className="cart-item">
      {/* Ảnh */}
      <div className="ci-image-wrap">
        <img
          src={productImage}
          alt={productName}
          className="ci-image"
          onError={e => { e.currentTarget.src = PLACEHOLDER; }}
        />
      </div>

      {/* Thông tin */}
      <div className="ci-info">
        <p className="ci-name">{productName}</p>

        {item.color && (
          <p className="ci-color">
            {tr('Màu', 'Color')}: <strong>{item.color}</strong>
          </p>
        )}

        <div className="ci-bottom">
          <div className="ci-qty">
            <button
              className="ci-qty-btn"
              onClick={handleMinus}
              disabled={quantity <= 1}
              type="button"
            >
              −
            </button>
            <span className="ci-qty-val">{quantity}</span>
            <button
              className="ci-qty-btn"
              onClick={handlePlus}
              type="button"
            >
              +
            </button>
          </div>

          <button
            className="ci-remove"
            onClick={() => onRemove(item.id)}
            type="button"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14H6L5 6" />
              <path d="M10 11v6" />
              <path d="M14 11v6" />
              <path d="M9 6V4h6v2" />
            </svg>
            {tr('Xóa', 'Remove')}
          </button>
        </div>
      </div>

      {/* Giá */}
      <div className="ci-price">{formatPrice(price * quantity)}</div>
    </div>
  );
}

// src/components/CartItem.jsx
import React from 'react';
import './Cartitem.css';

const PLACEHOLDER = 'https://via.placeholder.com/90x90?text=No+Image';

function formatPrice(n) {
  return Number(n).toLocaleString('vi-VN') + 'đ';
}

export default function CartItem({ item, onUpdateQty, onRemove }) {
  function handleMinus() {
    if (item.quantity <= 1) return;
    onUpdateQty(item.id, item.quantity - 1);
  }
  function handlePlus() {
    onUpdateQty(item.id, item.quantity + 1);
  }

  return (
    <div className="cart-item">
      {/* Ảnh */}
      <div className="ci-image-wrap">
        <img
          src={item.image || PLACEHOLDER}
          alt={item.name}
          className="ci-image"
          onError={e => { e.target.src = PLACEHOLDER; }}
        />
      </div>

      {/* Thông tin */}
      <div className="ci-info">
        <p className="ci-name">{item.name}</p>
        {item.color && (
          <p className="ci-color">Màu: <strong>{item.color}</strong></p>
        )}

        <div className="ci-bottom">
          <div className="ci-qty">
            <button className="ci-qty-btn" onClick={handleMinus} disabled={item.quantity <= 1}>−</button>
            <span className="ci-qty-val">{item.quantity}</span>
            <button className="ci-qty-btn" onClick={handlePlus}>+</button>
          </div>

          <button className="ci-remove" onClick={() => onRemove(item.id)}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6l-1 14H6L5 6"/>
              <path d="M10 11v6"/><path d="M14 11v6"/>
              <path d="M9 6V4h6v2"/>
            </svg>
            Xóa
          </button>
        </div>
      </div>

      {/* Giá */}
      <div className="ci-price">{formatPrice(item.price * item.quantity)}</div>
    </div>
  );
}
// src/pages/CartPage.jsx
import React from 'react';
import { useCart } from '../../hooks/useCart';
import CartItem from '../../components/ProductCard/Cartitem';
import OrderSummary from '../../components/ProductCard/Ordersummary';
import Header from '../../components/Header/Header';
import Footer from '../../components/Footer/Footer';
import './Cartpage.css';

export default function CartPage() {
  const cart = useCart();

  return (
    <>
      <Header />

      <main className="cart-page">
        <div className="cart-container">

          {/* ── LEFT: danh sách sản phẩm ── */}
          <section className="cart-left">
            <h1 className="cart-title">Giỏ hàng của bạn</h1>
            <p className="cart-subtitle">
              {cart.loading
                ? 'Đang tải...'
                : `Có ${cart.items.length} sản phẩm trong giỏ hàng của bạn.`}
            </p>

            {cart.error && (
              <div className="cart-error">{cart.error}</div>
            )}

            {!cart.loading && cart.items.length === 0 && !cart.error && (
              <div className="cart-empty">
                <p>Giỏ hàng của bạn đang trống.</p>
                <a href="/products" className="btn-continue">Mua sắm ngay</a>
              </div>
            )}

            <div className="cart-items-list">
              {cart.items.map(item => (
                <CartItem
                  key={item.id}
                  item={item}
                  onUpdateQty={cart.updateQty}
                  onRemove={cart.removeItem}
                />
              ))}
            </div>

            {cart.items.length > 0 && (
              <a href="/products" className="btn-continue-link">
                ← Tiếp tục mua sắm
              </a>
            )}
          </section>

          {/* ── RIGHT: tổng kết ── */}
          {(cart.items.length > 0 || cart.loading) && (
            <aside className="cart-right">
              <OrderSummary
                summary={cart.summary}
                voucherCode={cart.voucherCode}
                setVoucherCode={cart.setVoucherCode}
                voucherInfo={cart.voucherInfo}
                voucherError={cart.voucherError}
                voucherLoading={cart.voucherLoading}
                onApplyVoucher={cart.applyVoucher}
                loading={cart.loading}
              />
            </aside>
          )}

        </div>
      </main>

      <Footer />
    </>
  );
}
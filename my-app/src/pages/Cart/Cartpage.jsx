// src/pages/CartPage.jsx
import React from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../../hooks/useCart';
import CartItem from '../../components/ProductCard/Cartitem';
import OrderSummary from '../../components/ProductCard/Ordersummary';
import Header from '../../components/Header/Header';
import Footer from '../../components/Footer/Footer';
import { useTranslation } from '../../hooks/useTranslation';
import './Cartpage.css';

export default function CartPage() {
  const cart = useCart();
  const { tr } = useTranslation();

  return (
    <>
      <Header />

      <main className="cart-page">
        <div className="cart-container">

          {/* LEFT: danh sách sản phẩm */}
          <section className="cart-left">
            <h1 className="cart-title">
              {tr('Giỏ hàng của bạn', 'Your cart')}
            </h1>

            <p className="cart-subtitle">
              {cart.loading
                ? tr('Đang tải...', 'Loading...')
                : tr(
                    `Có ${cart.items.length} sản phẩm trong giỏ hàng của bạn.`,
                    `You have ${cart.items.length} item${cart.items.length === 1 ? '' : 's'} in your cart.`
                  )}
            </p>

            {cart.error && (
              <div className="cart-error">{cart.error}</div>
            )}

            {!cart.loading && cart.items.length === 0 && !cart.error && (
              <div className="cart-empty">
                <p>{tr('Giỏ hàng của bạn đang trống.', 'Your cart is empty.')}</p>
                <Link to="/products/all" className="btn-continue">
                  {tr('Mua sắm ngay', 'Shop now')}
                </Link>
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
              <Link to="/products/all" className="btn-continue-link">
                ← {tr('Tiếp tục mua sắm', 'Continue shopping')}
              </Link>
            )}
          </section>

          {/* RIGHT: tổng kết */}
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

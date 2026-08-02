// src/pages/Checkout/CheckoutPage.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getCheckoutCart,
  applyVoucher,
  getShippingQuote,
  placeOrder,
} from '../../services/checkoutService';
import { setStoredCartCount, clearStoredCartCount } from '../../services/cartEvents';
import Header from '../../components/Header/Header';
import Footer from '../../components/Footer/Footer';
import './CheckoutPage.css';

const IMAGE_BASE =
  (import.meta.env.VITE_API_URL ||
    'https://ellybeauty-api.onrender.com/api'
  ).replace(/\/api\/?$/, '');

function getImageUrl(image) {
  const value = String(image || '');

  if (!value) return 'https://via.placeholder.com/60x60?text=SP';
  if (value.startsWith('http')) return value;
  if (value.startsWith('/')) return `${IMAGE_BASE}${value}`;

  return `${IMAGE_BASE}/storage/${value.replace('storage/', '')}`;
}

const fmt = (value) => Number(value || 0).toLocaleString('vi-VN') + 'đ';

function CheckoutPage() {
  const navigate = useNavigate();

  const [cartItems, setCartItems] = useState([]);
  const [summary, setSummary] = useState({
    subtotal: 0,
    shipping: 0,
    discount: 0,
    total: 0,
  });

  const [form, setForm] = useState({
    shipping_name: '',
    shipping_phone: '',
    email: '',
    shipping_address: '',
    note: '',
    payment_method: 'cod',
  });

  const [voucherCode, setVoucherCode] = useState('');
  const [voucherMessage, setVoucherMessage] = useState('');
  const [voucherOk, setVoucherOk] = useState(false);
  const [loading, setLoading] = useState(true);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');
  const [shippingLoading, setShippingLoading] = useState(false);
  const [shippingError, setShippingError] = useState('');
  const [shippingQuote, setShippingQuote] = useState(null);

  const finalTotal = useMemo(() => {
    return Math.max(
      Number(summary.subtotal || 0) +
      Number(summary.shipping || 0) -
      Number(summary.discount || 0),
      0
    );
  }, [summary]);

  useEffect(() => {
    const token = localStorage.getItem('token');

    if (!token) {
      navigate('/login?redirect=/checkout');
      return;
    }

    const savedUser = localStorage.getItem('user');

    if (savedUser) {
      try {
        const user = JSON.parse(savedUser);

        setForm((previous) => ({
          ...previous,
          shipping_name:
            user.receiver_name || user.full_name || user.name || previous.shipping_name,
          shipping_phone: user.phone || previous.shipping_phone,
          email: user.email || previous.email,
          shipping_address: user.address || previous.shipping_address,
        }));
      } catch (parseError) {
        console.error('Không đọc được user trong localStorage:', parseError);
      }
    }

    const loadCheckoutCart = async () => {
      try {
        setLoading(true);
        setError('');

        const response = await getCheckoutCart();

        if (!response.success) {
          setError(response.message || 'Không thể tải thông tin giỏ hàng.');
          return;
        }

        const items = response.data?.items || [];
        setCartItems(items);

        const count = items.reduce((total, item) => {
          return total + Number(item.quantity || item.qty || 1);
        }, 0);

        setStoredCartCount(count);
        setSummary({
          subtotal: Number(response.data?.summary?.subtotal || 0),
          shipping: 0,
          discount: Number(response.data?.summary?.discount || 0),
          total: Number(response.data?.summary?.total || 0),
        });
      } catch (requestError) {
        console.error('LOAD CHECKOUT CART ERROR:', requestError);

        if (requestError.response?.status === 401) {
          localStorage.removeItem('token');
          clearStoredCartCount();
          navigate('/login?redirect=/checkout');
          return;
        }

        setError(requestError.response?.data?.message || 'Không thể tải thông tin giỏ hàng.');
      } finally {
        setLoading(false);
      }
    };

    loadCheckoutCart();
  }, [navigate]);

  // Sau khi khách dừng nhập địa chỉ 800ms, gọi Laravel để kiểm tra tuyến đường.
  useEffect(() => {
    const address = form.shipping_address.trim();

    if (address.length < 8 || Number(summary.subtotal || 0) <= 0) {
      setShippingQuote(null);
      setShippingError('');
      setSummary((previous) => ({ ...previous, shipping: 0 }));
      return undefined;
    }

    let cancelled = false;

    const timer = window.setTimeout(async () => {
      try {
        setShippingLoading(true);
        setShippingError('');

        const response = await getShippingQuote({
          shipping_address: address,
          subtotal: Number(summary.subtotal || 0),
        });

        if (cancelled) return;

        if (!response.success) {
          setShippingQuote(null);
          setSummary((previous) => ({ ...previous, shipping: 0 }));
          setShippingError(response.message || 'Không tính được phí vận chuyển.');
          return;
        }

        const quote = response.data;
        setShippingQuote(quote);
        setSummary((previous) => ({
          ...previous,
          shipping: Number(quote?.shipping_fee || 0),
        }));
      } catch (requestError) {
        if (cancelled) return;

        setShippingQuote(null);
        setSummary((previous) => ({ ...previous, shipping: 0 }));
        setShippingError(
          requestError.response?.data?.message ||
          'Không kiểm tra được vị trí. Hãy nhập đầy đủ số nhà, đường, phường/xã, quận/huyện và tỉnh/thành.'
        );
      } finally {
        if (!cancelled) setShippingLoading(false);
      }
    }, 800);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [form.shipping_address, summary.subtotal]);

  const handleChange = (event) => {
    const { name, value } = event.target;

    if (name === 'shipping_address') {
      setShippingQuote(null);
      setShippingError('');
      setSummary((previous) => ({ ...previous, shipping: 0 }));
    }

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleApplyVoucher = async () => {
    const code = voucherCode.trim().toUpperCase();

    if (!code) {
      setVoucherMessage('Vui lòng nhập mã giảm giá.');
      setVoucherOk(false);
      return;
    }

    try {
      setVoucherMessage('');

      const response = await applyVoucher({
        code,
        subtotal: summary.subtotal,
      });

      if (response.success) {
        const discount = Number(response.data?.discount || 0);

        setSummary((previous) => ({ ...previous, discount }));
        setVoucherCode(code);
        setVoucherMessage(response.data?.message || 'Áp dụng mã giảm giá thành công!');
        setVoucherOk(true);
      } else {
        setSummary((previous) => ({ ...previous, discount: 0 }));
        setVoucherMessage(response.message || 'Mã giảm giá không hợp lệ.');
        setVoucherOk(false);
      }
    } catch (requestError) {
      console.error('APPLY VOUCHER ERROR:', requestError);
      setSummary((previous) => ({ ...previous, discount: 0 }));
      setVoucherMessage(requestError.response?.data?.message || 'Mã giảm giá không hợp lệ.');
      setVoucherOk(false);
    }
  };

  const validate = () => {
    if (!form.shipping_name.trim()) return 'Vui lòng nhập họ và tên.';
    if (!form.shipping_phone.trim()) return 'Vui lòng nhập số điện thoại.';
    if (!form.shipping_address.trim()) return 'Vui lòng nhập địa chỉ nhận hàng.';
    if (shippingLoading) return 'Hệ thống đang tính phí vận chuyển, vui lòng chờ.';
    if (!shippingQuote) {
      return shippingError || 'Vui lòng nhập địa chỉ đầy đủ để tính phí vận chuyển.';
    }
    if (!form.payment_method) return 'Vui lòng chọn phương thức thanh toán.';
    if (cartItems.length === 0) return 'Giỏ hàng đang trống.';

    return '';
  };

  const handlePlaceOrder = async () => {
    const validationMessage = validate();

    if (validationMessage) {
      setError(validationMessage);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (!localStorage.getItem('token')) {
      navigate('/login?redirect=/checkout');
      return;
    }

    try {
      setPlacing(true);
      setError('');

      // Không gửi shipping_fee/discount_amount. Laravel tự tính lại để chống sửa request.
      const payload = {
        shipping_name: form.shipping_name.trim(),
        shipping_phone: form.shipping_phone.trim(),
        shipping_address: form.shipping_address.trim(),
        email: form.email.trim(),
        note: form.note.trim(),
        payment_method: form.payment_method,
        voucher_code: voucherOk ? voucherCode.trim().toUpperCase() : '',
      };

      const response = await placeOrder(payload);

      if (!response.success) {
        setError(response.message || 'Đặt hàng thất bại. Vui lòng thử lại.');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const orderCode = response.data?.order_code || '';
      const orderId = response.data?.order_id || '';
      const paymentMethod = response.data?.payment_method_key || form.payment_method;
      const paymentData = response.data?.payment || null;
      const paymentUrl = response.data?.payment_url || '';
      const totalAmount = response.data?.total_amount || finalTotal;

      localStorage.setItem('last_order_code', orderCode);
      localStorage.setItem('last_order_id', String(orderId));
      localStorage.setItem('last_payment_method', paymentMethod);
      localStorage.setItem('last_order_total', String(totalAmount));

      if (paymentData) {
        localStorage.setItem('last_payment_data', JSON.stringify(paymentData));
      }

      clearStoredCartCount();
      setCartItems([]);

      if (paymentMethod === 'vnpay') {
        if (!paymentUrl) {
          throw new Error('Backend chưa trả về URL thanh toán VNPAY.');
        }

        window.location.assign(paymentUrl);
        return;
      }

      navigate('/checkout-success', {
        replace: true,
        state: {
          orderCode,
          orderId,
          totalAmount,
          paymentMethod,
          payment: paymentData,
        },
      });
    } catch (requestError) {
      console.error('PLACE ORDER ERROR:', requestError);

      if (requestError.response?.status === 401) {
        localStorage.removeItem('token');
        navigate('/login?redirect=/checkout');
        return;
      }

      setError(
        requestError.response?.data?.message ||
        requestError.response?.data?.error ||
        requestError.message ||
        'Đặt hàng thất bại. Vui lòng thử lại.'
      );

      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setPlacing(false);
    }
  };

  if (loading) {
    return (
      <>
        <Header />
        <main className="checkout-page">
          <div className="checkout-loading">
            <div className="checkout-spinner" />
            Đang tải trang thanh toán...
          </div>
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Header />

      <main className="checkout-page">
        <section className="checkout-container">
          <div className="checkout-steps">
            <div
              className="checkout-step done"
              onClick={() => navigate('/cart')}
              style={{ cursor: 'pointer' }}
            >
              <span>✓</span>
              <p>Giỏ hàng</p>
            </div>

            <div className="checkout-step-line active" />

            <div className="checkout-step active">
              <span>2</span>
              <p>Thanh toán</p>
            </div>

            <div className="checkout-step-line" />

            <div className="checkout-step">
              <span>3</span>
              <p>Hoàn tất</p>
            </div>
          </div>

          {error && <div className="checkout-alert">{error}</div>}

          <div className="checkout-layout">
            <div className="checkout-left">
              <section className="checkout-card checkout-shipping-card">
                <div className="checkout-card-heading">
                  <span className="checkout-heading-icon">🚚</span>
                  <div>
                    <h2>Thông tin giao hàng</h2>
                    <p>Phí giao hàng được tính từ địa chỉ cửa hàng đang hiển thị ở Footer.</p>
                  </div>
                </div>

                <div className="checkout-form">
                  <div className="checkout-field full">
                    <label>Họ và tên</label>
                    <input
                      type="text"
                      name="shipping_name"
                      value={form.shipping_name}
                      onChange={handleChange}
                      placeholder="Nhập đầy đủ họ tên"
                    />
                  </div>

                  <div className="checkout-row">
                    <div className="checkout-field">
                      <label>Số điện thoại</label>
                      <input
                        type="text"
                        name="shipping_phone"
                        value={form.shipping_phone}
                        onChange={handleChange}
                        placeholder="Ví dụ: 0901234567"
                      />
                    </div>

                    <div className="checkout-field">
                      <label>
                        Email <span className="opt-label">(Không bắt buộc)</span>
                      </label>
                      <input
                        type="email"
                        name="email"
                        value={form.email}
                        onChange={handleChange}
                        placeholder="example@gmail.com"
                      />
                    </div>
                  </div>

                  <div className="checkout-field full">
                    <label>Địa chỉ chi tiết</label>
                    <input
                      type="text"
                      name="shipping_address"
                      value={form.shipping_address}
                      onChange={handleChange}
                      placeholder="Số nhà, tên đường, phường/xã, quận/huyện, tỉnh/thành..."
                    />

                    {shippingLoading && (
                      <div className="shipping-quote checking">
                        <span className="shipping-mini-spinner" />
                        Đang kiểm tra tuyến đường và tính phí vận chuyển...
                      </div>
                    )}

                    {!shippingLoading && shippingError && (
                      <div className="shipping-quote error">⚠ {shippingError}</div>
                    )}

                    {!shippingLoading && shippingQuote && (
                      <div className="shipping-quote success">
                        <strong>✓ Đã xác định vị trí giao hàng</strong>
                        <span>
                          Từ: {shippingQuote.store_address}
                        </span>
                        <span>
                          Khoảng cách: {Number(shippingQuote.distance_km || 0).toLocaleString('vi-VN')} km
                          {' • '}
                          Dự kiến: {shippingQuote.duration_minutes || 0} phút
                        </span>
                        <span>Phí vận chuyển: {fmt(shippingQuote.shipping_fee)}</span>
                      </div>
                    )}
                  </div>

                  <div className="checkout-field full">
                    <label>Ghi chú đơn hàng</label>
                    <textarea
                      name="note"
                      rows={4}
                      value={form.note}
                      onChange={handleChange}
                      placeholder="Ví dụ: Giao giờ hành chính, gọi điện trước khi đến..."
                    />
                  </div>
                </div>
              </section>

              <section className="checkout-card payment-card">
                <h2>
                  <span className="checkout-title-icon">💳</span>
                  Phương thức thanh toán
                </h2>

                <div className="payment-list">
                  {[
                    {
                      val: 'cod',
                      icon: '📦',
                      label: 'Thanh toán khi nhận hàng (COD)',
                    },
                    {
                      val: 'bank',
                      icon: '🏦',
                      label: 'Chuyển khoản ngân hàng bằng mã QR',
                    },
                    {
                      val: 'vnpay',
                      icon: '💳',
                      label: 'Thanh toán trực tuyến qua VNPAY',
                    },
                  ].map((method) => (
                    <label
                      key={method.val}
                      className={`payment-option ${form.payment_method === method.val ? 'selected' : ''}`}
                    >
                      <input
                        type="radio"
                        name="payment_method"
                        value={method.val}
                        checked={form.payment_method === method.val}
                        onChange={handleChange}
                      />
                      <span className="payment-radio" />
                      <span className="payment-icon">{method.icon}</span>
                      <span>{method.label}</span>
                    </label>
                  ))}
                </div>
              </section>
            </div>

            <aside className="checkout-right">
              <section className="order-summary">
                <h2>Tóm tắt đơn hàng</h2>

                <div className="summary-products">
                  {cartItems.length === 0 ? (
                    <p className="empty-summary">Giỏ hàng đang trống.</p>
                  ) : (
                    cartItems.map((item) => (
                      <div className="summary-product" key={item.id}>
                        <div className="summary-img-wrap">
                          <img
                            src={getImageUrl(item.image)}
                            alt={item.name}
                            onError={(event) => {
                              event.currentTarget.src = 'https://via.placeholder.com/60x60?text=SP';
                            }}
                          />
                          <span className="summary-qty-badge">{item.quantity}</span>
                        </div>

                        <div className="summary-product-info">
                          <h3>{item.name}</h3>
                          {item.size && <p>SL: {item.size}</p>}
                        </div>

                        <strong>{fmt(item.subtotal)}</strong>
                      </div>
                    ))
                  )}
                </div>

                <div className="summary-money">
                  <div>
                    <span>Tạm tính</span>
                    <p>{fmt(summary.subtotal)}</p>
                  </div>

                  <div>
                    <span>Phí vận chuyển</span>
                    <p className={summary.shipping === 0 ? 'free-ship' : ''}>
                      {shippingQuote ? fmt(summary.shipping) : 'Chưa tính'}
                    </p>
                  </div>

                  {summary.discount > 0 && (
                    <div className="discount-row">
                      <span>Giảm giá voucher</span>
                      <p>-{fmt(summary.discount)}</p>
                    </div>
                  )}
                </div>

                <div className="summary-total">
                  <span>Tổng cộng</span>
                  <strong>{fmt(finalTotal)}</strong>
                </div>

                <div className="voucher-box">
                  <input
                    type="text"
                    value={voucherCode}
                    onChange={(event) => setVoucherCode(event.target.value.toUpperCase())}
                    placeholder="Mã giảm giá"
                    disabled={voucherOk}
                    className={voucherOk ? 'voucher-applied' : ''}
                  />

                  <button
                    type="button"
                    onClick={handleApplyVoucher}
                    disabled={voucherOk || !voucherCode.trim()}
                  >
                    ÁP DỤNG
                  </button>
                </div>

                {voucherMessage && (
                  <p className={`voucher-message ${voucherOk ? 'ok' : 'err'}`}>
                    {voucherMessage}
                  </p>
                )}

                <button
                  type="button"
                  className="place-order-btn"
                  onClick={handlePlaceOrder}
                  disabled={placing || shippingLoading || !shippingQuote || cartItems.length === 0}
                >
                  {placing ? (
                    <>
                      <span className="place-spinner" />
                      Đang xử lý...
                    </>
                  ) : form.payment_method === 'vnpay' ? (
                    'Chuyển đến VNPAY'
                  ) : form.payment_method === 'bank' ? (
                    'Tạo đơn và mã QR'
                  ) : (
                    '🛡 Đặt hàng COD'
                  )}
                </button>

                <p className="secure-text">
                  Tổng tiền và phí vận chuyển sẽ được Laravel kiểm tra lại trước khi tạo đơn.
                </p>
              </section>
            </aside>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}

export default CheckoutPage;

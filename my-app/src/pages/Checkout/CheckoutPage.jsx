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
import { BACKEND_URL as IMAGE_BASE } from '../../config/environment';
import { useTranslation } from '../../hooks/useTranslation';
import { useLocalizedField } from '../../hooks/useLocalizedField';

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
  const { language, tr } = useTranslation();
  const { getField } = useLocalizedField();
  const locale = language === 'en' ? 'en-US' : 'vi-VN';
  const fmt = (value) => Number(value || 0).toLocaleString(locale) + 'đ';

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
          setError(response.message || tr('Không thể tải thông tin giỏ hàng.', 'Unable to load cart information.'));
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

        setError(requestError.response?.data?.message || tr('Không thể tải thông tin giỏ hàng.', 'Unable to load cart information.'));
      } finally {
        setLoading(false);
      }
    };

    loadCheckoutCart();
  }, [navigate, language]);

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
          setShippingError(response.message || tr('Không tính được phí vận chuyển.', 'Unable to calculate shipping fee.'));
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
          tr('Không kiểm tra được vị trí. Hãy nhập đầy đủ số nhà, đường, phường/xã, quận/huyện và tỉnh/thành.', 'Unable to verify the address. Please enter the house number, street, ward, district, and province/city.')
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
      setVoucherMessage(tr('Vui lòng nhập mã giảm giá.', 'Please enter a voucher code.'));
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
        setVoucherMessage(response.data?.message || tr('Áp dụng mã giảm giá thành công!', 'Voucher applied successfully!'));
        setVoucherOk(true);
      } else {
        setSummary((previous) => ({ ...previous, discount: 0 }));
        setVoucherMessage(response.message || tr('Mã giảm giá không hợp lệ.', 'Invalid voucher code.'));
        setVoucherOk(false);
      }
    } catch (requestError) {
      console.error('APPLY VOUCHER ERROR:', requestError);
      setSummary((previous) => ({ ...previous, discount: 0 }));
      setVoucherMessage(requestError.response?.data?.message || tr('Mã giảm giá không hợp lệ.', 'Invalid voucher code.'));
      setVoucherOk(false);
    }
  };

  const validate = () => {
    if (!form.shipping_name.trim()) return tr('Vui lòng nhập họ và tên.', 'Please enter your full name.');
    if (!form.shipping_phone.trim()) return tr('Vui lòng nhập số điện thoại.', 'Please enter your phone number.');
    if (!form.shipping_address.trim()) return tr('Vui lòng nhập địa chỉ nhận hàng.', 'Please enter the delivery address.');
    if (shippingLoading) return tr('Hệ thống đang tính phí vận chuyển, vui lòng chờ.', 'Shipping is being calculated. Please wait.');
    if (!shippingQuote) {
      return shippingError || tr('Vui lòng nhập địa chỉ đầy đủ để tính phí vận chuyển.', 'Please enter a complete address to calculate shipping.');
    }
    if (!form.payment_method) return tr('Vui lòng chọn phương thức thanh toán.', 'Please select a payment method.');
    if (cartItems.length === 0) return tr('Giỏ hàng đang trống.', 'Your cart is empty.');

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
        setError(response.message || tr(tr('Đặt hàng thất bại. Vui lòng thử lại.', 'Order placement failed. Please try again.'), 'Order placement failed. Please try again.'));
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
          throw new Error(tr('Backend chưa trả về URL thanh toán VNPAY.', 'The backend did not return a VNPAY payment URL.'));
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
        tr('Đặt hàng thất bại. Vui lòng thử lại.', 'Order placement failed. Please try again.')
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
            {tr('Đang tải trang thanh toán...', 'Loading checkout...')}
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
              <p>{tr('Giỏ hàng', 'Cart')}</p>
            </div>

            <div className="checkout-step-line active" />

            <div className="checkout-step active">
              <span>2</span>
              <p>{tr('Thanh toán', 'Checkout')}</p>
            </div>

            <div className="checkout-step-line" />

            <div className="checkout-step">
              <span>3</span>
              <p>{tr('Hoàn tất', 'Complete')}</p>
            </div>
          </div>

          {error && <div className="checkout-alert">{error}</div>}

          <div className="checkout-layout">
            <div className="checkout-left">
              <section className="checkout-card checkout-shipping-card">
                <div className="checkout-card-heading">
                  <span className="checkout-heading-icon">🚚</span>
                  <div>
                    <h2>{tr('Thông tin giao hàng', 'Shipping information')}</h2>
                    <p>{tr('Phí giao hàng được tính từ địa chỉ cửa hàng đang hiển thị ở Footer.', 'Shipping is calculated from the store address shown in the footer.')}</p>
                  </div>
                </div>

                <div className="checkout-form">
                  <div className="checkout-field full">
                    <label>{tr('Họ và tên', 'Full name')}</label>
                    <input
                      type="text"
                      name="shipping_name"
                      value={form.shipping_name}
                      onChange={handleChange}
                      placeholder={tr('Nhập đầy đủ họ tên', 'Enter your full name')}
                    />
                  </div>

                  <div className="checkout-row">
                    <div className="checkout-field">
                      <label>{tr('Số điện thoại', 'Phone number')}</label>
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
                        Email <span className="opt-label">({tr('Không bắt buộc', 'Optional')})</span>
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
                    <label>{tr('Địa chỉ chi tiết', 'Detailed address')}</label>
                    <input
                      type="text"
                      name="shipping_address"
                      value={form.shipping_address}
                      onChange={handleChange}
                      placeholder={tr('Số nhà, tên đường, phường/xã, quận/huyện, tỉnh/thành...', 'House number, street, ward, district, province/city...')}
                    />

                    {shippingLoading && (
                      <div className="shipping-quote checking">
                        <span className="shipping-mini-spinner" />
                        {tr('Đang kiểm tra tuyến đường và tính phí vận chuyển...', 'Checking route and calculating shipping...')}
                      </div>
                    )}

                    {!shippingLoading && shippingError && (
                      <div className="shipping-quote error">⚠ {shippingError}</div>
                    )}

                    {!shippingLoading && shippingQuote && (
                      <div className="shipping-quote success">
                        <strong>✓ {tr('Đã xác định vị trí giao hàng', 'Delivery location confirmed')}</strong>
                        <span>
                          {tr('Từ', 'From')}: {shippingQuote.store_address}
                        </span>
                        <span>
                          {tr('Khoảng cách', 'Distance')}: {Number(shippingQuote.distance_km || 0).toLocaleString(locale)} km
                          {' • '}
                          {tr('Dự kiến', 'Estimated')}: {shippingQuote.duration_minutes || 0} {tr('phút', 'minutes')}
                        </span>
                        <span>{tr('Phí vận chuyển', 'Shipping')}: {fmt(shippingQuote.shipping_fee)}</span>
                      </div>
                    )}
                  </div>

                  <div className="checkout-field full">
                    <label>{tr('Ghi chú đơn hàng', 'Order note')}</label>
                    <textarea
                      name="note"
                      rows={4}
                      value={form.note}
                      onChange={handleChange}
                      placeholder={tr('Ví dụ: Giao giờ hành chính, gọi điện trước khi đến...', 'Example: Deliver during office hours, call before arrival...')}
                    />
                  </div>
                </div>
              </section>

              <section className="checkout-card payment-card">
                <h2>
                  <span className="checkout-title-icon">💳</span>
                  {tr('Phương thức thanh toán', 'Payment method')}
                </h2>

                <div className="payment-list">
                  {[
                    {
                      val: 'cod',
                      icon: '📦',
                      label: tr('Thanh toán khi nhận hàng (COD)', 'Cash on delivery (COD)'),
                    },
                    {
                      val: 'bank',
                      icon: '🏦',
                      label: tr('Chuyển khoản ngân hàng bằng mã QR', 'Bank transfer via QR code'),
                    },
                    {
                      val: 'vnpay',
                      icon: '💳',
                      label: tr('Thanh toán trực tuyến qua VNPAY', 'Online payment via VNPAY'),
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
                <h2>{tr('Tóm tắt đơn hàng', 'Order summary')}</h2>

                <div className="summary-products">
                  {cartItems.length === 0 ? (
                    <p className="empty-summary">{tr('Giỏ hàng đang trống.', 'Your cart is empty.')}</p>
                  ) : (
                    cartItems.map((item) => (
                      <div className="summary-product" key={item.id}>
                        <div className="summary-img-wrap">
                          <img
                            src={getImageUrl(item.image)}
                            alt={getField(item, 'name') || item.name}
                            onError={(event) => {
                              event.currentTarget.src = 'https://via.placeholder.com/60x60?text=SP';
                            }}
                          />
                          <span className="summary-qty-badge">{item.quantity}</span>
                        </div>

                        <div className="summary-product-info">
                          <h3>{getField(item, 'name') || item.name}</h3>
                          {item.size && <p>{tr('SL', 'Qty')}: {item.size}</p>}
                        </div>

                        <strong>{fmt(item.subtotal)}</strong>
                      </div>
                    ))
                  )}
                </div>

                <div className="summary-money">
                  <div>
                    <span>{tr('Tạm tính', 'Subtotal')}</span>
                    <p>{fmt(summary.subtotal)}</p>
                  </div>

                  <div>
                    <span>{tr('Phí vận chuyển', 'Shipping')}</span>
                    <p className={summary.shipping === 0 ? 'free-ship' : ''}>
                      {shippingQuote ? fmt(summary.shipping) : tr('Chưa tính', 'Not calculated')}
                    </p>
                  </div>

                  {summary.discount > 0 && (
                    <div className="discount-row">
                      <span>{tr('Giảm giá voucher', 'Voucher discount')}</span>
                      <p>-{fmt(summary.discount)}</p>
                    </div>
                  )}
                </div>

                <div className="summary-total">
                  <span>{tr('Tổng cộng', 'Total')}</span>
                  <strong>{fmt(finalTotal)}</strong>
                </div>

                <div className="voucher-box">
                  <input
                    type="text"
                    value={voucherCode}
                    onChange={(event) => setVoucherCode(event.target.value.toUpperCase())}
                    placeholder={tr('Mã giảm giá', 'Voucher code')}
                    disabled={voucherOk}
                    className={voucherOk ? 'voucher-applied' : ''}
                  />

                  <button
                    type="button"
                    onClick={handleApplyVoucher}
                    disabled={voucherOk || !voucherCode.trim()}
                  >
                    {tr('ÁP DỤNG', 'APPLY')}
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
                      {tr('Đang xử lý...', 'Processing...')}
                    </>
                  ) : form.payment_method === 'vnpay' ? (
                    tr('Chuyển đến VNPAY', 'Continue to VNPAY')
                  ) : form.payment_method === 'bank' ? (
                    tr('Tạo đơn và mã QR', 'Create order and QR code')
                  ) : (
                    tr('🛡 Đặt hàng COD', '🛡 Place COD order')
                  )}
                </button>

                <p className="secure-text">
                  {tr('Tổng tiền và phí vận chuyển sẽ được Laravel kiểm tra lại trước khi tạo đơn.', 'Laravel will verify the total and shipping fee again before creating the order.')}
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

// src/pages/Checkout/CheckoutSuccessPage.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import Header from '../../components/Header/Header';
import Footer from '../../components/Footer/Footer';
import { clearStoredCartCount } from '../../services/cartEvents';
import { getCheckoutPayment } from '../../services/checkoutService';
import './CheckoutSuccessPage.css';
import { useTranslation } from '../../hooks/useTranslation';

const fmt = (value) => Number(value || 0).toLocaleString('vi-VN') + 'đ';

function readStoredPayment() {
  try {
    return JSON.parse(localStorage.getItem('last_payment_data') || 'null');
  } catch {
    return null;
  }
}

function CheckoutSuccessPage() {
  const { language, tr } = useTranslation();
  const locale = language === 'en' ? 'en-US' : 'vi-VN';
  const fmt = (value) => Number(value || 0).toLocaleString(locale) + 'đ';
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const orderCode =
    location.state?.orderCode ||
    searchParams.get('order_code') ||
    localStorage.getItem('last_order_code') ||
    '';

  const orderId =
    location.state?.orderId ||
    searchParams.get('order_id') ||
    localStorage.getItem('last_order_id') ||
    '';

  const initialPaymentMethod =
    location.state?.paymentMethod ||
    searchParams.get('payment_method') ||
    localStorage.getItem('last_payment_method') ||
    'cod';

  const returnStatus = searchParams.get('status') || '';
  const initialPayment = location.state?.payment || readStoredPayment();

  const [paymentInfo, setPaymentInfo] = useState(() => ({
    ...(initialPayment || {}),
    order_id: orderId,
    order_code: orderCode,
    amount:
      location.state?.totalAmount ||
      localStorage.getItem('last_order_total') ||
      initialPayment?.amount ||
      0,
    payment_method_key: initialPaymentMethod,
    payment_status:
      initialPayment?.status || (initialPaymentMethod === 'cod' ? 'unpaid' : 'pending'),
  }));

  const [loadingPayment, setLoadingPayment] = useState(Boolean(orderId));
  const [paymentError, setPaymentError] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [copied, setCopied] = useState('');
  const [qrLoadError, setQrLoadError] = useState(false);

  const effectivePaymentMethod =
    paymentInfo?.payment_method_key || initialPaymentMethod;

  useEffect(() => {
    clearStoredCartCount();
  }, []);

  useEffect(() => {
    if (!orderId) {
      setLoadingPayment(false);
      return undefined;
    }

    let cancelled = false;

    const loadPayment = async () => {
      try {
        setLoadingPayment(true);
        const response = await getCheckoutPayment(orderId);

        if (!cancelled && response.success) {
          setPaymentInfo((previous) => {
            const apiData = response.data || {};

            const resolvedQrUrl =
              apiData.bank_qr_url ||
              apiData.qr_url ||
              previous?.bank_qr_url ||
              previous?.qr_url ||
              '';

            const resolvedExpiresAt =
              apiData.expires_at ||
              previous?.expires_at ||
              null;

            return {
              ...previous,
              ...apiData,
              qr_url: resolvedQrUrl,
              bank_qr_url: resolvedQrUrl,
              expires_at: resolvedExpiresAt,
            };
          });
          setQrLoadError(false);
          setPaymentError('');
        }
      } catch (requestError) {
        if (!cancelled) {
          setPaymentError(
            requestError.response?.data?.message ||
            tr('Chưa lấy được trạng thái thanh toán. Bạn có thể kiểm tra lại trong mục Đơn hàng.', 'Unable to retrieve payment status yet. You can check again in My Orders.')
          );
        }
      } finally {
        if (!cancelled) setLoadingPayment(false);
      }
    };

    loadPayment();

    return () => {
      cancelled = true;
    };
  }, [orderId]);

  const currentPaymentStatus =
    paymentInfo?.payment_status || paymentInfo?.status || '';

  useEffect(() => {
    const isOnlinePayment = ['bank', 'vnpay'].includes(effectivePaymentMethod);
    const isFinal = ['paid', 'expired', 'failed'].includes(currentPaymentStatus);

    if (!orderId || !isOnlinePayment || isFinal) {
      return undefined;
    }

    let cancelled = false;

    const polling = window.setInterval(async () => {
      try {
        const response = await getCheckoutPayment(orderId);

        if (!cancelled && response.success) {
          setPaymentInfo((previous) => {
            const apiData = response.data || {};

            const resolvedQrUrl =
              apiData.bank_qr_url ||
              apiData.qr_url ||
              previous?.bank_qr_url ||
              previous?.qr_url ||
              '';

            const resolvedExpiresAt =
              apiData.expires_at ||
              previous?.expires_at ||
              null;

            return {
              ...previous,
              ...apiData,
              qr_url: resolvedQrUrl,
              bank_qr_url: resolvedQrUrl,
              expires_at: resolvedExpiresAt,
            };
          });
          setPaymentError('');
        }
      } catch (requestError) {
        if (!cancelled) {
          console.error('PAYMENT POLLING ERROR:', requestError);
        }
      }
    }, 4000);

    return () => {
      cancelled = true;
      window.clearInterval(polling);
    };
  }, [orderId, effectivePaymentMethod, currentPaymentStatus]);

  useEffect(() => {
    const expiresAt = paymentInfo?.expires_at;

    if (!expiresAt) {
      setSecondsLeft(0);
      return undefined;
    }

    const updateCountdown = () => {
      const remaining = Math.max(
        Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000),
        0
      );
      setSecondsLeft(remaining);
    };

    updateCountdown();
    const timer = window.setInterval(updateCountdown, 1000);

    return () => window.clearInterval(timer);
  }, [paymentInfo?.expires_at]);

  const status = useMemo(() => {
    const current = paymentInfo?.payment_status || paymentInfo?.status || '';

    if (current === 'paid') return 'paid';
    if (current === 'failed') return 'failed';
    if (current === 'expired') return 'expired';
    if (paymentInfo?.expires_at && secondsLeft === 0) return 'expired';
    if (effectivePaymentMethod === 'vnpay' && returnStatus === 'failed') return 'failed';
    if (effectivePaymentMethod === 'cod') return 'cod';

    return 'pending';
  }, [paymentInfo, effectivePaymentMethod, returnStatus, secondsLeft]);

  const countdownText = useMemo(() => {
    const minutes = Math.floor(secondsLeft / 60);
    const seconds = secondsLeft % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }, [secondsLeft]);

  const copyText = async (value, label) => {
    if (!value) return;

    try {
      await navigator.clipboard.writeText(String(value));
      setCopied(label);
      window.setTimeout(() => setCopied(''), 1600);
    } catch {
      setCopied(tr('Không thể sao chép', 'Unable to copy'));
    }
  };

  const isBankPending = effectivePaymentMethod === 'bank' && status === 'pending';
  const isVnpayPending = effectivePaymentMethod === 'vnpay' && status === 'pending';
  const bankQrUrl =
    paymentInfo?.bank_qr_url ||
    paymentInfo?.qr_url ||
    initialPayment?.bank_qr_url ||
    initialPayment?.qr_url ||
    '';

  const heading =
    status === 'paid'
      ? tr('Thanh toán thành công!', 'Payment successful!')
      : status === 'failed'
        ? tr('Thanh toán chưa thành công', 'Payment unsuccessful')
        : status === 'expired'
          ? tr('Phiên thanh toán đã hết hạn', 'Payment session expired')
          : isBankPending
            ? tr('Quét mã để thanh toán', 'Scan the code to pay')
            : isVnpayPending
              ? tr('Đang xác nhận thanh toán VNPAY', 'Confirming VNPAY payment')
              : tr('Đặt hàng COD thành công!', 'COD order placed successfully!');

  const icon =
    status === 'paid' || status === 'cod'
      ? '✓'
      : status === 'failed'
        ? '×'
        : status === 'expired'
          ? '⌛'
          : '…';

  return (
    <>
      <Header />

      <main className="success-page">
        <div className={`success-box payment-${status}`}>
          <div className="success-icon-wrap">
            <div className="success-icon">{icon}</div>
          </div>

          <h1>{heading}</h1>

          {loadingPayment && (
            <p className="payment-loading-text">{tr('Đang tải trạng thái giao dịch...', 'Loading transaction status...')}</p>
          )}

          {!loadingPayment && status === 'cod' && (
            <p>
              {tr('Cảm ơn bạn đã mua sắm tại', 'Thank you for shopping at')} <strong>Elly Beauty</strong>.
              <br />
              {tr('Bạn sẽ thanh toán đúng tổng tiền khi nhận hàng.', 'You will pay the exact total when your order is delivered.')}
            </p>
          )}

          {!loadingPayment && status === 'paid' && (
            <p>{tr('Giao dịch đã được xác nhận một lần. Đơn hàng đang được xử lý.', 'The transaction has been confirmed. Your order is being processed.')}</p>
          )}

          {!loadingPayment && isVnpayPending && (
            <p>{tr('Hệ thống đang chờ thông báo xác nhận từ VNPAY.', 'The system is waiting for payment confirmation from VNPAY.')}</p>
          )}

          {!loadingPayment && status === 'failed' && (
            <p>
              {tr('Giao dịch bị hủy, không thành công hoặc dữ liệu trả về không hợp lệ. Đơn hàng chưa được ghi nhận là đã thanh toán.', 'The transaction was cancelled, failed, or returned invalid data. The order has not been marked as paid.')}
            </p>
          )}

          {!loadingPayment && status === 'expired' && (
            <p>
              {tr('Mã thanh toán đã quá thời gian cho phép. Không chuyển tiền bằng mã QR cũ.', 'The payment code has expired. Do not transfer money using the old QR code.')}
            </p>
          )}

          <div className="success-code">
            <span>{tr('Mã đơn hàng', 'Order code')}</span>
            <strong>
              {paymentInfo?.order_code || orderCode || tr('Không tìm thấy mã đơn hàng', 'Order code not found')}
            </strong>
          </div>

          {isBankPending && (
            <section className="bank-payment-panel">
              <div className="payment-countdown">
                {tr('Thời gian còn lại', 'Time remaining')}: <strong>{countdownText}</strong>
              </div>

              {bankQrUrl && !qrLoadError ? (
                <img
                  className="bank-qr-image"
                  src={bankQrUrl}
                  alt={tr(`QR thanh toán đơn ${paymentInfo?.order_code || orderCode}`, `Payment QR for order ${paymentInfo?.order_code || orderCode}`)}
                  loading="eager"
                  referrerPolicy="no-referrer"
                  onLoad={() => setQrLoadError(false)}
                  onError={() => setQrLoadError(true)}
                />
              ) : (
                <div className="payment-status-error">
                  {tr('Không tải được mã QR tự động. Hãy tải lại trang sau khi backend được triển khai, đồng thời kiểm tra cấu hình BANK_ID, BANK_ACCOUNT_NO và BANK_ACCOUNT_NAME.', 'Unable to load the QR code automatically. Reload the page after the backend is deployed and check BANK_ID, BANK_ACCOUNT_NO, and BANK_ACCOUNT_NAME settings.')}
                </div>
              )}

              <div className="bank-payment-details">
                <div>
                  <span>{tr('Ngân hàng', 'Bank')}</span>
                  <strong>{paymentInfo.bank_name || tr('Chưa cấu hình', 'Not configured')}</strong>
                </div>

                <div>
                  <span>{tr('Số tài khoản', 'Account number')}</span>
                  <button
                    type="button"
                    onClick={() => copyText(paymentInfo.bank_account_no, tr('Số tài khoản', 'Account number'))}
                  >
                    {paymentInfo.bank_account_no || tr('Chưa cấu hình', 'Not configured')}
                  </button>
                </div>

                <div>
                  <span>{tr('Chủ tài khoản', 'Account holder')}</span>
                  <strong>{paymentInfo.bank_account_name || tr('Chưa cấu hình', 'Not configured')}</strong>
                </div>

                <div>
                  <span>{tr('Số tiền', 'Amount')}</span>
                  <strong>{fmt(paymentInfo.amount)}</strong>
                </div>

                <div>
                  <span>{tr('Nội dung', 'Transfer note')}</span>
                  <button
                    type="button"
                    onClick={() => copyText(paymentInfo.transfer_content, tr('Nội dung', 'Transfer note'))}
                  >
                    {paymentInfo.transfer_content}
                  </button>
                </div>
              </div>

              {copied && <div className="copy-notice">{tr('Đã sao chép', 'Copied')}: {copied}</div>}

              <p className="bank-warning">
                {tr('Chuyển đúng số tiền và giữ nguyên nội dung. Một mã giao dịch ngân hàng chỉ được dùng để xác nhận một đơn.', 'Transfer the exact amount and keep the transfer note unchanged. A bank transaction can only confirm one order.')}
              </p>
            </section>
          )}

          {isVnpayPending && paymentInfo?.payment_url && (
            <a className="btn-vnpay" href={paymentInfo.payment_url}>
              {tr('Mở lại trang thanh toán VNPAY', 'Reopen VNPAY payment')}
            </a>
          )}

          {paymentError && <div className="payment-status-error">{paymentError}</div>}

          <div className="success-note">
            {tr('Vui lòng lưu mã đơn hàng để tra cứu khi cần hỗ trợ.', 'Keep your order code for reference if you need support.')}
          </div>

          <div className="success-actions">
            <Link to="/" className="btn-home">
              {tr('Về trang chủ', 'Back to home')}
            </Link>

            <Link to="/profile" className="btn-orders">
              {tr('Xem đơn hàng', 'View orders')}
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}

export default CheckoutSuccessPage;

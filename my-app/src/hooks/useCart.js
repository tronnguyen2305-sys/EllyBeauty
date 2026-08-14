// src/hooks/useCart.js
import { useState, useEffect, useCallback } from 'react';
import {
  fetchCart,
  updateCartItem,
  removeCartItem,
  applyVoucher as applyVoucherApi,
} from '../services/cartService';
import { useLanguage } from '../context/LanguageContext';

export function useCart() {
  const { language } = useLanguage();
  const [items, setItems]           = useState([]);
  const [summary, setSummary]       = useState({ subtotal: 0, shipping: 0, discount: 0, total: 0 });
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState(null);
  const [voucherCode, setVoucherCode]   = useState('');
  const [voucherInfo, setVoucherInfo]   = useState(null);
  const [voucherError, setVoucherError] = useState('');
  const [voucherLoading, setVoucherLoading] = useState(false);

  /* ---------- load cart ---------- */
  const loadCart = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchCart();
      if (res.success) {
        setItems(res.data.items);
        setSummary(res.data.summary);
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [language]);

  useEffect(() => { loadCart(); }, [loadCart]);

  /* ---------- update quantity ---------- */
  const updateQty = useCallback(async (itemId, qty) => {
    // Optimistic update
    setItems(prev =>
      prev.map(it => it.id === itemId ? { ...it, quantity: qty, subtotal: it.price * qty } : it)
    );
    recalcSummary();
    try {
      await updateCartItem(itemId, qty);
    } catch (e) {
      // rollback
      loadCart();
      setError(e.message);
    }
  }, [loadCart]); // eslint-disable-line

  /* ---------- remove item ---------- */
  const removeItem = useCallback(async (itemId) => {
    setItems(prev => prev.filter(it => it.id !== itemId));
    try {
      await removeCartItem(itemId);
    } catch (e) {
      loadCart();
      setError(e.message);
    }
  }, [loadCart]);

  /* ---------- apply voucher ---------- */
  const applyVoucher = useCallback(async () => {
    if (!voucherCode.trim()) return;
    setVoucherLoading(true);
    setVoucherError('');
    setVoucherInfo(null);
    try {
      const res = await applyVoucherApi(voucherCode.trim(), summary.subtotal);
      if (res.success) {
        setVoucherInfo(res.data);
        setSummary(prev => ({
          ...prev,
          discount: res.data.discount,
          total: prev.subtotal + prev.shipping - res.data.discount,
        }));
      }
    } catch (e) {
      setVoucherError(e.message);
    } finally {
      setVoucherLoading(false);
    }
  }, [voucherCode, summary.subtotal]);

  /* ---------- helper: recalc summary from items ---------- */
  function recalcSummary() {
    setItems(currentItems => {
      const subtotal = currentItems.reduce((s, it) => s + it.price * it.quantity, 0);
      const shipping = subtotal >= 500000 ? 0 : 30000;
      const discount = voucherInfo?.discount ?? 0;
      setSummary({ subtotal, shipping, discount, total: subtotal + shipping - discount });
      return currentItems;
    });
  }

  return {
    items,
    summary,
    loading,
    error,
    voucherCode,
    setVoucherCode,
    voucherInfo,
    voucherError,
    voucherLoading,
    applyVoucher,
    updateQty,
    removeItem,
    loadCart,
  };
}
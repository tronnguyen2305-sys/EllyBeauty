// src/services/checkoutService.js
import axios from 'axios';
import { API_URL, getToken } from './authApi';
import { getCurrentLanguage, runtimeTr } from '../i18n/runtime';

const getHeaders = () => {
  const token = getToken();

  if (!token) {
    throw new Error(runtimeTr('Chưa đăng nhập hoặc thiếu token', 'Not logged in or missing token'));
  }

  return {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    'Accept-Language': getCurrentLanguage(),
  };
};

export const getCheckoutCart = async () => {
  const response = await axios.get(`${API_URL}/cart`, {
    headers: getHeaders(),
  });

  return response.data;
};

export const applyVoucher = async ({ code, subtotal }) => {
  const response = await axios.post(
    `${API_URL}/cart/apply-voucher`,
    { code, subtotal },
    { headers: getHeaders() }
  );

  return response.data;
};

export const getShippingQuote = async ({ shipping_address, subtotal }) => {
  const response = await axios.post(
    `${API_URL}/shipping/quote`,
    { shipping_address, subtotal },
    { headers: getHeaders() }
  );

  return response.data;
};

export const placeOrder = async (payload) => {
  const response = await axios.post(`${API_URL}/checkout`, payload, {
    headers: getHeaders(),
  });

  return response.data;
};

export const getCheckoutPayment = async (orderId) => {
  const response = await axios.get(`${API_URL}/checkout/orders/${orderId}/payment`, {
    headers: getHeaders(),
  });

  return response.data;
};

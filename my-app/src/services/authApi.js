import axios from 'axios';
import { API_URL as ENV_API_URL } from '../config/environment';
import { getCurrentLanguage, runtimeTr } from '../i18n/runtime';

export const API_URL = ENV_API_URL;

export const API_BASE_URL = API_URL;

const api = axios.create({
  baseURL: API_URL,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

export const getToken = () =>
  localStorage.getItem('token') ||
  localStorage.getItem('api_token') ||
  localStorage.getItem('auth_token');

export const getAuthToken = getToken;

export const authHeader = () => {
  const token = getToken();

  return {
    headers: {
      Accept: 'application/json',
      'Accept-Language': getCurrentLanguage(),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  };
};

export const getAuthHeaders = () => authHeader().headers;

api.interceptors.request.use((config) => {
  const token = getToken();

  config.headers = config.headers || {};
  config.headers.Accept = 'application/json';
  config.headers['Accept-Language'] = getCurrentLanguage();

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

const extractToken = (payload) =>
  payload?.token ||
  payload?.access_token ||
  payload?.api_token ||
  payload?.data?.token ||
  payload?.data?.access_token ||
  payload?.data?.api_token ||
  payload?.user?.api_token ||
  payload?.data?.user?.api_token ||
  null;

const extractUser = (payload) =>
  payload?.user || payload?.data?.user || null;

export const saveAuthData = (payload) => {
  const token = extractToken(payload);
  const user = extractUser(payload);

  if (token) {
    localStorage.setItem('token', token);
  }

  if (user) {
    localStorage.setItem('user', JSON.stringify(user));
  }

  if (token || user) {
    window.dispatchEvent(new Event('authChanged'));
  }

  return payload;
};

export const clearAuthData = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  localStorage.removeItem('api_token');
  localStorage.removeItem('auth_token');
  localStorage.removeItem('cart_count');

  window.dispatchEvent(new Event('authChanged'));
};

const getData = (response) => response.data;

const throwApiError = (error) => {
  const message =
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    error?.message ||
    runtimeTr('Có lỗi xảy ra. Vui lòng thử lại.', 'Something went wrong. Please try again.');

  const apiError = new Error(message);
  apiError.status = error?.response?.status;
  apiError.errors = error?.response?.data?.errors || null;
  apiError.response = error?.response || null;

  throw apiError;
};

/* ========================= ĐĂNG KÝ ========================= */

export const registerApi = async (data) => {
  const response = await axios.post(`${API_URL}/auth/register`, data, {
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'Accept-Language': getCurrentLanguage(),
    },
  });

  saveAuthData(response.data);
  return response;
};

export const submitRegistration = (
  email,
  password,
  confirmPassword,
  name = ''
) =>
  api
    .post('/auth/register', {
      name,
      email,
      password,
      confirmPassword,
      password_confirmation: confirmPassword,
    })
    .then(getData)
    .then(saveAuthData)
    .catch(throwApiError);

export const register = ({
  name = '',
  email,
  password,
  confirmPassword,
  password_confirmation,
}) =>
  submitRegistration(
    email,
    password,
    confirmPassword || password_confirmation,
    name
  );

/* ========================= ĐĂNG NHẬP ========================= */

export const loginApi = async (data) => {
  const response = await axios.post(`${API_URL}/auth/login`, data, {
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'Accept-Language': getCurrentLanguage(),
    },
  });

  saveAuthData(response.data);
  return response;
};

export const submitLogin = (email, password) =>
  api
    .post('/auth/login', { email, password })
    .then(getData)
    .then(saveAuthData)
    .catch(throwApiError);

export const login = ({ email, password }) =>
  submitLogin(email, password);

/* ========================= GOOGLE / FACEBOOK ========================= */

const redirectToProvider = (provider) => {
  const normalizedProvider = String(provider || '')
    .trim()
    .toLowerCase();

  if (!['google', 'facebook'].includes(normalizedProvider)) {
    throw new Error(runtimeTr('Nhà cung cấp đăng nhập không hợp lệ.', 'Invalid login provider.'));
  }

  window.location.href =
    `${API_URL}/auth/${normalizedProvider}/redirect`;
};

export const initiateOauthLogin = redirectToProvider;
export const initiateOAuthLogin = redirectToProvider;
export const initiateOAuthRegistration = redirectToProvider;
export const initiateOauthRegistration = redirectToProvider;

/* ========================= TÀI KHOẢN ========================= */

export const getMeApi = () => {
  if (!getToken()) {
    return Promise.reject(new Error(runtimeTr('Chưa có token đăng nhập', 'No login token found')));
  }

  return axios.get(`${API_URL}/auth/me`, authHeader());
};

export const requestAccountPage = () =>
  getMeApi().then(getData).catch(throwApiError);

export const requestAccountInfo = requestAccountPage;
export const getMe = requestAccountPage;

export const updateProfileApi = async (data) => {
  const response = await axios.put(
    `${API_URL}/auth/profile`,
    data,
    authHeader()
  );

  const user =
    response?.data?.user || response?.data?.data?.user || null;

  if (user) {
    localStorage.setItem('user', JSON.stringify(user));
    window.dispatchEvent(new Event('authChanged'));
  }

  return response;
};

export const submitUpdateRequest = (data) =>
  updateProfileApi(data).then(getData).catch(throwApiError);

export const updateProfile = submitUpdateRequest;

/* ========================= ĐỔI MẬT KHẨU ========================= */

export const changePasswordApi = (data) =>
  axios.put(
    `${API_URL}/auth/change-password`,
    data,
    authHeader()
  );

export const submitChangePassword = (
  oldPwd,
  newPwd,
  confirmPwd
) =>
  changePasswordApi({
    current_password: oldPwd,
    old_password: oldPwd,
    password: newPwd,
    new_password: newPwd,
    password_confirmation: confirmPwd,
    confirm_password: confirmPwd,
  })
    .then(getData)
    .catch(throwApiError);

export const changePassword = ({
  current_password,
  oldPwd,
  old_password,
  password,
  newPwd,
  new_password,
  password_confirmation,
  confirmPwd,
  confirm_password,
}) =>
  submitChangePassword(
    current_password || oldPwd || old_password,
    password || newPwd || new_password,
    password_confirmation || confirmPwd || confirm_password
  );

/* ========================= AVATAR ========================= */

export const uploadAvatarApi = (formData) => {
  const token = getToken();

  if (!token) {
    return Promise.reject(new Error(runtimeTr('Chưa có token đăng nhập', 'No login token found')));
  }

  return axios.post(
    `${API_URL}/auth/upload-avatar`,
    formData,
    {
      headers: {
        Accept: 'application/json',
        'Accept-Language': getCurrentLanguage(),
        Authorization: `Bearer ${token}`,
      },
    }
  );
};

/* ========================= ĐƠN HÀNG ========================= */

export const getOrdersApi = () =>
  axios.get(`${API_URL}/orders`, authHeader());

export const getOrderDetailApi = (orderId) =>
  axios.get(`${API_URL}/orders/${orderId}`, authHeader());

export const checkOrderStatusApi = (orderId) =>
  axios.get(
    `${API_URL}/orders/${orderId}/check-status`,
    authHeader()
  );

export const cancelActionApi = (orderId) =>
  axios.post(
    `${API_URL}/orders/${orderId}/cancel-action`,
    {},
    authHeader()
  );

export const submitCancelOrderApi = (orderId, reason) =>
  axios.patch(
    `${API_URL}/orders/${orderId}/submit-cancel`,
    { reason },
    authHeader()
  );

/* ========================= VOUCHER ========================= */

export const getVouchersApi = () =>
  axios.get(`${API_URL}/vouchers`);

export const getMyVouchersApi = () =>
  axios.get(`${API_URL}/my-vouchers`, authHeader());

export const requestDiscountCodes = getMyVouchersApi;

export const getVoucherDetailApi = (voucherId) =>
  axios.get(`${API_URL}/vouchers/${voucherId}`);

export const getVoucherProductsApi = (voucherId) =>
  axios.get(`${API_URL}/vouchers/${voucherId}/products`);

export const saveVoucherApi = (voucherId) =>
  axios.post(
    `${API_URL}/my-vouchers/${voucherId}`,
    {},
    authHeader()
  );

export const saveVoucherByCodeApi = (code) =>
  axios.post(
    `${API_URL}/my-vouchers/save-by-code`,
    { code },
    authHeader()
  );

export const applyDiscountCode = (discountCode) =>
  axios.post(
    `${API_URL}/cart/apply-voucher`,
    {
      code: discountCode,
      discountCode,
    },
    authHeader()
  );

/* ========================= RESET MẬT KHẨU QUA EMAIL ========================= */

export const validateResetLink = (token, email) =>
  api
    .get('/auth/reset-password/validate', {
      params: { token, email },
    })
    .then(getData)
    .catch(throwApiError);

export const submitNewPassword = (
  token,
  email,
  newPassword,
  confirmPassword
) =>
  api
    .post('/auth/reset-password', {
      token,
      email,
      newPassword,
      confirmPassword,
      password: newPassword,
      password_confirmation: confirmPassword,
    })
    .then(getData)
    .catch(throwApiError);

/* ========================= ĐĂNG XUẤT ========================= */

export const logoutApi = async () => {
  try {
    if (getToken()) {
      await axios.post(
        `${API_URL}/auth/logout`,
        {},
        authHeader()
      );
    }
  } finally {
    clearAuthData();
  }

  return true;
};

export const requestLogout = logoutApi;
export const logout = logoutApi;

export default api;

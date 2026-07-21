import axios from 'axios';

export const API_URL = import.meta.env.VITE_API_URL || 'https://ellybeauty-api.onrender.com/api';

export const getToken = () => {
    return localStorage.getItem('token');
};

export const authHeader = () => {
    const token = getToken();

    if (!token) {
        return {
            headers: {
                Accept: 'application/json',
            },
        };
    }

    return {
        headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/json',
        },
    };
};

export const loginApi = async (data) => {
    const res = await axios.post(`${API_URL}/auth/login`, data, {
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
        },
    });

    console.log("LOGIN RESPONSE:", res.data);

    const token =
        res.data.token ||
        res.data.api_token ||
        res.data.access_token ||
        res.data.user?.api_token ||
        res.data.data?.token ||
        res.data.data?.api_token ||
        res.data.data?.access_token ||
        res.data.data?.user?.api_token;

    console.log("TOKEN SAVE:", token);

    if (!token) {
        throw new Error("Backend không trả token. Hãy kiểm tra response login trong Console.");
    }

    localStorage.setItem("token", token);

    const user =
        res.data.user ||
        res.data.data?.user ||
        null;

    if (user) {
        localStorage.setItem("user", JSON.stringify(user));
    }

    return res;
};

export const registerApi = (data) => {
    return axios.post(`${API_URL}/auth/register`, data, {
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
        },
    });
};

export const getMeApi = () => {
    const token = getToken();

    if (!token) {
        return Promise.reject(new Error('Chưa có token đăng nhập'));
    }

    return axios.get(`${API_URL}/auth/me`, authHeader());
};

export const logoutApi = () => {
    const token = getToken();

    return axios.post(
        `${API_URL}/auth/logout`,
        {},
        {
            headers: {
                Authorization: `Bearer ${token}`,
                Accept: 'application/json',
            },
        }
    ).finally(() => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
    });
};

// Alias giữ tương thích: Header.jsx import requestLogout
export const requestLogout = logoutApi;

export const updateProfileApi = (data) => {
    return axios.put(`${API_URL}/auth/profile`, data, authHeader());
};

export const changePasswordApi = (data) => {
    return axios.put(`${API_URL}/auth/change-password`, data, authHeader());
};

export const uploadAvatarApi = (formData) => {
    const token = getToken();

    return axios.post(`${API_URL}/auth/upload-avatar`, formData, {
        headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/json',
            'Content-Type': 'multipart/form-data',
        },
    });
};

// Boundary XemDonHang: 2. getOrderList(userId)
export const getOrdersApi = () => {
    return axios.get(`${API_URL}/orders`, authHeader());
};

// Boundary XemDonHang: 9. getOrderDetail(orderId)
export const getOrderDetailApi = (orderId) => {
    return axios.get(`${API_URL}/orders/${orderId}`, authHeader());
};

// Boundary HuyDonHang: 9. checkOrderStatus(orderId)
export const checkOrderStatusApi = (orderId) => {
    return axios.get(`${API_URL}/orders/${orderId}/check-status`, authHeader());
};

// Boundary HuyDonHang: 17. cancelAction()
export const cancelActionApi = (orderId) => {
    return axios.post(`${API_URL}/orders/${orderId}/cancel-action`, {}, authHeader());
};

// Boundary HuyDonHang: 20. submitCancelOrder(orderId, reason)
export const submitCancelOrderApi = (orderId, reason) => {
    return axios.patch(`${API_URL}/orders/${orderId}/submit-cancel`, { reason }, authHeader());
};
const API_URL = "https://ellybeauty-api.onrender.com/api";

function getToken() {
  return localStorage.getItem("token");
}

function getHeaders() {
  const token = getToken();

  return {
    "Content-Type": "application/json",
    "Accept": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function handleResponse(res) {
  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.message || "Lỗi server");
  }

  return data;
}

export async function addToCart(productId, quantity = 1, colorId = null) {
  const token = getToken();

  if (!token) {
    throw new Error("Bạn cần đăng nhập để thêm sản phẩm vào giỏ hàng.");
  }

  const res = await fetch(`${API_URL}/cart/items`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({
      product_id: productId,
      quantity,
      color_id: colorId,
    }),
  });

  return handleResponse(res);
}

export async function fetchCart() {
  const token = getToken();

  if (!token) {
    throw new Error("Bạn cần đăng nhập để xem giỏ hàng.");
  }

  const res = await fetch(`${API_URL}/cart`, {
    headers: getHeaders(),
  });

  return handleResponse(res);
}

export async function updateCartItem(itemId, quantity) {
  const res = await fetch(`${API_URL}/cart/items/${itemId}`, {
    method: "PUT",
    headers: getHeaders(),
    body: JSON.stringify({ quantity }),
  });

  return handleResponse(res);
}

export async function removeCartItem(itemId) {
  const res = await fetch(`${API_URL}/cart/items/${itemId}`, {
    method: "DELETE",
    headers: getHeaders(),
  });

  return handleResponse(res);
}

export async function applyVoucher(code, subtotal) {
  const res = await fetch(`${API_URL}/cart/apply-voucher`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({ code, subtotal }),
  });

  return handleResponse(res);
}
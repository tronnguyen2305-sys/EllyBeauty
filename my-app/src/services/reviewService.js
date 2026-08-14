import { API_URL } from '../config/environment';
import { getCurrentLanguage, runtimeTr } from '../i18n/runtime';

function getToken() {
  return (
    localStorage.getItem("token") ||
    localStorage.getItem("api_token") ||
    localStorage.getItem("auth_token")
  );
}

function getHeaders() {
  const token = getToken();

  return {
    "Content-Type": "application/json",
    Accept: "application/json",
    'Accept-Language': getCurrentLanguage(),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function handleResponse(res) {
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const error = new Error(data?.message || runtimeTr('Có lỗi xảy ra, vui lòng thử lại.', 'Something went wrong. Please try again.'));
    error.status = res.status;
    error.data = data;
    throw error;
  }

  return data;
}

/**
 * Lấy danh sách đánh giá của sản phẩm.
 * - Mặc định (all=false): 3 đánh giá mới nhất, dùng cho trang chi tiết sản phẩm.
 * - all=true: lấy toàn bộ (phân trang), dùng cho nút "Xem tất cả".
 */
export async function getProductReviews(productId, { all = false, page = 1, perPage = 10 } = {}) {
  const params = new URLSearchParams();
  if (all) {
    params.set("all", "1");
    params.set("page", String(page));
    params.set("per_page", String(perPage));
  }

  const query = params.toString();
  const res = await fetch(
    `${API_URL}/products/${productId}/reviews${query ? `?${query}` : ""}`,
    {
      headers: getHeaders(),
    }
  );

  return handleResponse(res);
}

/** Gửi đánh giá mới cho sản phẩm (yêu cầu đăng nhập + đã mua hàng). */
export async function submitProductReview(productId, { rating, comment }) {
  const token = getToken();

  if (!token) {
    throw new Error(runtimeTr('Bạn cần đăng nhập để đánh giá sản phẩm.', 'Please log in to review this product.'));
  }

  const res = await fetch(`${API_URL}/products/${productId}/reviews`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({ rating, comment }),
  });

  return handleResponse(res);
}

/** Kiểm tra người dùng hiện tại có được phép đánh giá sản phẩm này không. */
export async function getReviewEligibility(productId) {
  const token = getToken();

  if (!token) {
    return { can_review: false, already_reviewed: false, has_purchased: false };
  }

  const res = await fetch(`${API_URL}/products/${productId}/reviews/eligibility`, {
    headers: getHeaders(),
  });

  return handleResponse(res);
}

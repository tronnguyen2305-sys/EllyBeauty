import { API_URL } from "../config/apiConfig";

/**
 * Lấy toàn bộ sản phẩm son môi kèm thương hiệu + bảng màu từ Laravel.
 * Dùng để đổ dữ liệu 3 dropdown (Thương hiệu / Loại son / Màu son)
 * và hiển thị ngay giá + màu ở khối "Kết quả" khi người dùng chọn.
 */
export async function fetchLipstickCatalog() {
    const res = await fetch(`${API_URL}/lipstick/catalog`, {
        headers: { Accept: 'application/json' },
    });

    const data = await res.json().catch(() => null);

    if (!res.ok || !data?.success) {
        throw new Error(data?.message || 'Không thể tải danh mục son.');
    }

    return data.data; // mảng sản phẩm son
}
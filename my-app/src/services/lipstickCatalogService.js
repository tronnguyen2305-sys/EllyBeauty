import { API_URL as API_BASE_URL } from '../config/environment';
import { getCurrentLanguage, runtimeTr } from '../i18n/runtime';

/**
 * Lấy toàn bộ sản phẩm son môi kèm thương hiệu + bảng màu từ Laravel.
 * Dùng để đổ dữ liệu 3 dropdown (Thương hiệu / Loại son / Màu son)
 * và hiển thị ngay giá + màu ở khối "Kết quả" khi người dùng chọn.
 */
export async function fetchLipstickCatalog() {
    const language = getCurrentLanguage();
    const res = await fetch(`${API_BASE_URL}/lipstick/catalog?lang=${encodeURIComponent(language)}`, {
        headers: { Accept: 'application/json', 'Accept-Language': language },
    });

    const data = await res.json().catch(() => null);

    if (!res.ok || !data?.success) {
        throw new Error(data?.message || runtimeTr('Không thể tải danh mục son.', 'Unable to load the lipstick catalog.'));
    }

    return data.data; // mảng sản phẩm son
}
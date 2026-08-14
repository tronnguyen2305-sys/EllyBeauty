import { API_URL } from '../config/environment';
import { runtimeTr } from '../i18n/runtime';

const extractList = (payload) => {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.promotions)) return payload.promotions;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.data?.promotions)) return payload.data.promotions;
    return [];
};

export async function fetchPublicPromotions(language = 'vi', signal) {
    const response = await fetch(
        `${API_URL}/promotions?lang=${encodeURIComponent(language)}`,
        {
            signal,
            cache: 'no-store',
            headers: {
                Accept: 'application/json',
                'Accept-Language': language,
            },
        }
    );

    const payload = await response.json().catch(() => null);

    if (!response.ok) {
        throw new Error(
            payload?.message || runtimeTr('Không thể tải danh sách khuyến mãi.', 'Unable to load promotions.')
        );
    }

    return extractList(payload);
}

export { API_URL };

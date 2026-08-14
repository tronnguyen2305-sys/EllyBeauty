import { API_URL } from '../config/environment';
import { getCurrentLanguage, runtimeTr } from '../i18n/runtime';

const readErrorMessage = async (response) => {
    let payload = null;

    try {
        payload = await response.json();
    } catch {
        payload = null;
    }

    const validationMessage = payload?.errors
        ? Object.values(payload.errors).flat().find(Boolean)
        : null;

    return (
        validationMessage ||
        payload?.message ||
        runtimeTr('Không thể đăng ký nhận ưu đãi. Vui lòng thử lại.', 'Unable to subscribe. Please try again.')
    );
};

export const subscribeNewsletter = async ({
    email,
    locale = 'vi',
}) => {
    const response = await fetch(`${API_URL}/newsletter/subscribe`, {
        method: 'POST',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'Accept-Language': locale || getCurrentLanguage(),
        },
        body: JSON.stringify({
            email,
            locale,
            source: 'footer',
        }),
    });

    if (!response.ok) {
        throw new Error(await readErrorMessage(response));
    }

    return response.json();
};

const API_URL = (
    import.meta.env.VITE_API_URL ||
    'http://127.0.0.1:8000/api'
).replace(/\/+$/, '');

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
        'Không thể đăng ký nhận ưu đãi. Vui lòng thử lại.'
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

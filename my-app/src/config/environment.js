const trimTrailingSlash = (value) => String(value || '').trim().replace(/\/+$/, '');

const browserHostname =
    typeof window !== 'undefined' ? window.location.hostname : '';

export const IS_LOCAL_ENV = [
    'localhost',
    '127.0.0.1',
    '::1',
].includes(browserHostname);

const defaultApiUrl = IS_LOCAL_ENV
    ? 'http://127.0.0.1:8000/api'
    : 'https://ellybeauty-api.onrender.com/api';

const defaultLipAiUrl = IS_LOCAL_ENV
    ? 'http://127.0.0.1:8002'
    : 'https://ellybeauty-lip-ai.onrender.com';

export const API_URL = trimTrailingSlash(
    import.meta.env.VITE_API_URL || defaultApiUrl
);

export const BACKEND_URL = API_URL.replace(/\/api$/, '');

export const LIP_AI_URL = trimTrailingSlash(
    import.meta.env.VITE_LIP_AI_URL || defaultLipAiUrl
);

export const FRONTEND_URL = trimTrailingSlash(
    import.meta.env.VITE_FRONTEND_URL ||
        (typeof window !== 'undefined' ? window.location.origin : '')
);

export function toBackendAssetUrl(path) {
    const value = String(path || '').trim();

    if (!value || /^https?:\/\//i.test(value) || value.startsWith('data:')) {
        return value;
    }

    if (value.startsWith('/')) {
        return `${BACKEND_URL}${value}`;
    }

    const normalized = value.replace(/^storage\//, '');
    return `${BACKEND_URL}/storage/${normalized}`;
}

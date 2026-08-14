export const normalizeLanguage = (value) => (
    String(value || 'vi').toLowerCase().startsWith('en') ? 'en' : 'vi'
);

export const getCurrentLanguage = () => {
    if (typeof window === 'undefined') return 'vi';
    return normalizeLanguage(window.localStorage?.getItem('language') || 'vi');
};

export const runtimeTr = (viText, enText) => (
    getCurrentLanguage() === 'en' ? enText : viText
);

export const getLanguageHeaders = () => ({
    'Accept-Language': getCurrentLanguage(),
});

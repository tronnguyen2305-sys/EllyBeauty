import { createContext, useState, useContext, useEffect, useCallback } from 'react';

const LanguageContext = createContext();

const normalizeLanguage = (value) => (
    String(value || 'vi').toLowerCase().startsWith('en') ? 'en' : 'vi'
);

export function LanguageProvider({ children }) {
    const [language, setLanguage] = useState(() => {
        return normalizeLanguage(localStorage.getItem('language') || 'vi');
    });

    useEffect(() => {
        localStorage.setItem('language', language);
        document.documentElement.lang = language;
    }, [language]);

    // Đồng bộ nếu người dùng đổi ngôn ngữ ở tab khác.
    useEffect(() => {
        const handleStorage = (event) => {
            if (event.key === 'language' && event.newValue) {
                setLanguage(normalizeLanguage(event.newValue));
            }
        };

        window.addEventListener('storage', handleStorage);
        return () => window.removeEventListener('storage', handleStorage);
    }, []);

    const toggleLanguage = useCallback((lang) => {
        const nextLanguage = normalizeLanguage(lang);

        // Ghi ngay để các service không dùng React hook vẫn lấy đúng ngôn ngữ
        // trong cùng thao tác người dùng.
        localStorage.setItem('language', nextLanguage);
        setLanguage(nextLanguage);
        window.dispatchEvent(new CustomEvent('languageChanged', {
            detail: { language: nextLanguage },
        }));
    }, []);

    return (
        <LanguageContext.Provider value={{ language, toggleLanguage }}>
            {children}
        </LanguageContext.Provider>
    );
}

export function useLanguage() {
    const context = useContext(LanguageContext);
    if (!context) {
        throw new Error('useLanguage must be used inside LanguageProvider');
    }
    return context;
}

export default LanguageContext;

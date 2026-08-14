import { useCallback } from 'react';
import { useLanguage } from '../context/LanguageContext';

export const normalizeLanguage = (value) => (
    String(value || 'vi').toLowerCase().startsWith('en') ? 'en' : 'vi'
);

/**
 * Lấy field đúng ngôn ngữ từ dữ liệu API.
 * Hỗ trợ các kiểu phổ biến:
 * - name / name_en
 * - name_vi / name_en
 * - nameVi / nameEn
 * - translations.vi.name / translations.en.name
 */
export function getLocalizedValue(item, field, language = 'vi') {
    if (!item) return '';

    const currentLanguage = normalizeLanguage(language);
    const nestedValue = item?.translations?.[currentLanguage]?.[field];

    if (nestedValue !== null && nestedValue !== undefined && String(nestedValue).trim()) {
        return String(nestedValue).trim();
    }

    const candidates = currentLanguage === 'en'
        ? [
            `${field}_en`,
            `${field}En`,
            field,
            `original_${field}`,
            `${field}_original`,
            `${field}_vi`,
            `${field}Vi`,
        ]
        : [
            `${field}_vi`,
            `${field}Vi`,
            `original_${field}`,
            `${field}_original`,
            field,
            `${field}_en`,
            `${field}En`,
        ];

    for (const key of candidates) {
        const value = item?.[key];
        if (value !== null && value !== undefined && String(value).trim()) {
            return String(value).trim();
        }
    }

    return '';
}

export function useLocalizedField() {
    const { language } = useLanguage();

    const getField = useCallback(
        (item, field) => getLocalizedValue(item, field, language),
        [language]
    );

    return { getField, language };
}

export default useLocalizedField;

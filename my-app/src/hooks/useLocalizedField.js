// src/hooks/useLocalizedField.js
// Hook để lấy field đúng ngôn ngữ từ object có name/name_en, description/description_en

import { useLanguage } from '../context/LanguageContext';

/**
 * Trả về hàm getField(item, field) để lấy đúng ngôn ngữ
 *
 * Ví dụ: item = { name: 'Son môi', name_en: 'Lipstick' }
 * - language='vi' → getField(item, 'name') = 'Son môi'
 * - language='en' → getField(item, 'name') = 'Lipstick'
 */
export function useLocalizedField() {
    const { language } = useLanguage();

    const getField = (item, field) => {
        if (!item) return '';
        if (language === 'en') {
            // Thử lấy field_en trước, fallback về field gốc
            const enValue = item[`${field}_en`];
            if (enValue && enValue.trim() !== '') return enValue;
        }
        return item[field] || '';
    };

    return { getField, language };
}

export default useLocalizedField;
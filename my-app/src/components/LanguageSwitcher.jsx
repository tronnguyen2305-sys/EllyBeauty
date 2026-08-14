import { useLanguage } from '../context/LanguageContext';

function LanguageSwitcher() {
    const { language, toggleLanguage } = useLanguage();

    return (
        <div className="lang-toggle">
            <button
                type="button"
                aria-pressed={language === 'vi'}
                className={`lang-btn ${language === 'vi' ? 'active' : ''}`}
                onClick={() => toggleLanguage('vi')}
            >
                VI
            </button>
            <button
                type="button"
                aria-pressed={language === 'en'}
                className={`lang-btn ${language === 'en' ? 'active' : ''}`}
                onClick={() => toggleLanguage('en')}
            >
                EN
            </button>
        </div>
    );
}

export default LanguageSwitcher;
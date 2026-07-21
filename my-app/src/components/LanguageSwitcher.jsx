import { useLanguage } from '../context/LanguageContext';

function LanguageSwitcher() {
    const { language, toggleLanguage } = useLanguage();

    return (
        <div className="lang-toggle">
            <button
                className={`lang-btn ${language === 'vi' ? 'active' : ''}`}
                onClick={() => toggleLanguage('vi')}
            >
                VI
            </button>
            <button
                className={`lang-btn ${language === 'en' ? 'active' : ''}`}
                onClick={() => toggleLanguage('en')}
            >
                EN
            </button>
        </div>
    );
}

export default LanguageSwitcher;
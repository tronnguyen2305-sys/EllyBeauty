import './Header.css';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import LanguageSwitcher from '../LanguageSwitcher';
import { useTranslation } from '../../hooks/useTranslation';
import { requestLogout } from '../../services/authApi';
import { useNavigate } from "react-router-dom";
import {
    CART_COUNT_CHANGED,
    getStoredCartCount,
    setStoredCartCount,
    clearStoredCartCount
} from "../../services/cartEvents";

import { fetchCart } from "../../services/cartService";
import { API_URL } from '../../config/environment';

const normalizeLanguage = (value) => (
    String(value || 'vi').toLowerCase().startsWith('en') ? 'en' : 'vi'
);

/**
 * Đồng bộ ngôn ngữ dữ liệu với chính bộ bản dịch đang hiển thị.
 *
 * Một số phiên bản useTranslation trả về `t` đã đổi sang VI nhưng biến
 * `language` vẫn giữ EN. Khi đó chữ cố định là tiếng Việt, còn API và
 * name/name_en vẫn bị chọn theo tiếng Anh. Ưu tiên nhận diện từ `t` để
 * navbar, danh mục và sản phẩm luôn dùng cùng một ngôn ngữ.
 */
const resolveCurrentLanguage = (language, translations) => {
    const header = translations?.header || {};
    const productLabel = String(
        header.product
        || header.products
        || ''
    ).trim().toLowerCase();

    if (
        productLabel === 'sản phẩm'
        || productLabel === 'san pham'
    ) {
        return 'vi';
    }

    if (
        productLabel === 'product'
        || productLabel === 'products'
    ) {
        return 'en';
    }

    return normalizeLanguage(language);
};

const buildLocalizedApiUrl = (path, language) => {
    const separator = path.includes('?') ? '&' : '?';

    return `${API_URL}${path}${separator}lang=${encodeURIComponent(language)}`;
};

/**
 * Chọn đúng trường dữ liệu theo ngôn ngữ hiện tại.
 * Hỗ trợ cả 3 kiểu dữ liệu thường gặp:
 * - name / name_en
 * - name_vi / name_en
 * - translations.vi.name / translations.en.name
 */
const getLocalizedField = (item, field, language) => {
    if (!item) return '';

    const currentLanguage = normalizeLanguage(language);
    const nestedValue = item?.translations?.[currentLanguage]?.[field];

    if (typeof nestedValue === 'string' && nestedValue.trim()) {
        return nestedValue.trim();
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
};

function Header() {
    const [menu, setMenu] = useState([]);
    const { t, language, tr } = useTranslation();
    const currentLanguage = resolveCurrentLanguage(language, t);
    const [openAccount, setOpenAccount] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);
    const [openMobileCat, setOpenMobileCat] = useState(null);
    const [cartCount, setCartCount] = useState(getStoredCartCount);
    const getUserFromStorage = () => {
        const savedUser = localStorage.getItem('user');
        return savedUser ? JSON.parse(savedUser) : null;
    };

    const [user, setUser] = useState(getUserFromStorage);
    const [searchKeyword, setSearchKeyword] = useState("");
    const navigate = useNavigate();
    const location = useLocation();
    const headerLabels = {
        product:
            t?.header?.product
            || t?.header?.products
            || (currentLanguage === 'en' ? 'Products' : 'Sản phẩm'),
        promotions:
            t?.header?.promotions
            || (currentLanguage === 'en' ? 'Promotions' : 'Khuyến mãi'),
        contact:
            t?.header?.contact
            || (currentLanguage === 'en' ? 'Contact' : 'Liên hệ'),
        about:
            t?.header?.about
            || (currentLanguage === 'en' ? 'About' : 'Giới thiệu'),
        searchPlaceholder:
            t?.header?.search_placeholder
            || t?.header?.search
            || (currentLanguage === 'en' ? 'Search products...' : 'Tìm kiếm sản phẩm...'),
        account:
            t?.header?.account
            || t?.header?.my_account
            || (currentLanguage === 'en' ? 'Account' : 'Tài khoản'),
        cart:
            t?.header?.cart
            || (currentLanguage === 'en' ? 'Cart' : 'Giỏ hàng'),
    };
    const [suggestions, setSuggestions] = useState([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const searchWrapRef = useRef(null);
    const accountWrapRef = useRef(null);
    const getCartItemsFromResponse = (res) => {
        if (Array.isArray(res)) return res;

        if (Array.isArray(res?.data?.items)) return res.data.items;
        if (Array.isArray(res?.data?.cart_items)) return res.data.cart_items;
        if (Array.isArray(res?.items)) return res.items;
        if (Array.isArray(res?.cart_items)) return res.cart_items;
        if (Array.isArray(res?.cart?.items)) return res.cart.items;
        if (Array.isArray(res?.cart?.cart_items)) return res.cart.cart_items;

        return [];
    };

    const syncCartCountFromApi = async () => {
        const token = localStorage.getItem('token');

        if (!token) {
            clearStoredCartCount();
            return;
        }

        try {
            const res = await fetchCart();
            const items = getCartItemsFromResponse(res);

            const count = items.reduce((total, item) => {
                return total + Number(item.quantity || item.qty || 1);
            }, 0);

            setStoredCartCount(count);
        } catch (error) {
            console.error('Lỗi đồng bộ số lượng giỏ hàng:', error);

            if (
                error?.message?.includes('đăng nhập') ||
                error?.message?.includes('Unauthorized') ||
                error?.message?.includes('401')
            ) {
                clearStoredCartCount();
            }
        }
    };
    const handleSearch = (keywordValue = searchKeyword) => {
        const keyword = String(keywordValue || "").trim();

        if (!keyword) return;

        setShowSuggestions(false);
        setMobileOpen(false);
        saveSearchHistory(keyword);

        navigate(`/products/search/${encodeURIComponent(keyword)}`);
    };
    const saveSearchHistory = (keyword) => {
        const cleanKeyword = keyword.trim();

        if (!cleanKeyword) return;

        const token =
            localStorage.getItem('token') ||
            localStorage.getItem('api_token') ||
            localStorage.getItem('auth_token');

        fetch(buildLocalizedApiUrl('/recommendations/search', currentLanguage), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'Accept-Language': currentLanguage,
                ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({
                keyword: cleanKeyword,
            }),
        }).catch(err => console.log('Lỗi lưu lịch sử tìm kiếm:', err));
    };
    const getAvataText = () => {
        if (!user?.name) return 'U';
        return user.name.charAt(0).toUpperCase();
    }

    const handleLogout = async () => {
        try {
            if (localStorage.getItem('token')) {
                await requestLogout();
            }
        } catch (error) {
            console.log(error);
        }

        localStorage.removeItem('token');
        localStorage.removeItem('user');
        clearStoredCartCount();

        window.dispatchEvent(new Event('authChanged'));

        window.location.replace('/');
    };
    const refreshUserFromApi = async () => {
        const token = localStorage.getItem('token');
        if (!token) return;

        try {
            const res = await fetch(buildLocalizedApiUrl('/auth/me', currentLanguage), {
                cache: 'no-store',
                headers: {
                    Authorization: `Bearer ${token}`,
                    Accept: 'application/json',
                    'Accept-Language': currentLanguage,
                },
            });

            const data = await res.json();
            const freshUser = data?.data?.user;

            if (freshUser) {
                localStorage.setItem('user', JSON.stringify(freshUser));
                setUser(freshUser);
            }
        } catch (err) {
            console.error(err);
        }
    };
    useEffect(() => {
        const keyword = String(searchKeyword || "").trim();

        if (keyword.length < 2) return;

        const timer = setTimeout(() => {
            fetch(
                buildLocalizedApiUrl(`/products/suggestions/${encodeURIComponent(keyword)}`, currentLanguage),
                {
                    cache: 'no-store',
                    headers: {
                        'Accept': 'application/json',
                        'Accept-Language': currentLanguage,
                    },
                }
            )
                .then((res) => res.json())
                .then((data) => {
                    setSuggestions(Array.isArray(data) ? data : []);
                })
                .catch((err) => console.error(err));
        }, 300);

        return () => clearTimeout(timer);
    }, [searchKeyword, currentLanguage]);
    useEffect(() => {
        fetch(buildLocalizedApiUrl('/menu', currentLanguage), {
            cache: 'no-store',
            headers: {
                'Accept': 'application/json',
                'Accept-Language': currentLanguage,
            },
        })
            .then(res => res.json())
            .then(data => {
                const list = Array.isArray(data)
                    ? data
                    : (Array.isArray(data?.data) ? data.data : []);

                setMenu(list);
            })
            .catch(() => { });
    }, [currentLanguage]);

    useEffect(() => {
        const updateUser = () => {
            const savedUser = getUserFromStorage();
            setUser(savedUser);
            refreshUserFromApi();
        };

        updateUser();

        window.addEventListener('authChanged', updateUser);

        return () => {
            window.removeEventListener('authChanged', updateUser);
        };
    }, []);
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (
                searchWrapRef.current &&
                !searchWrapRef.current.contains(e.target)
            ) {
                setShowSuggestions(false);
            }

            if (
                accountWrapRef.current &&
                !accountWrapRef.current.contains(e.target)
            ) {
                setOpenAccount(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);
    useEffect(() => {
        const updateCartCount = (event) => {
            const nextCount = event?.detail?.count ?? getStoredCartCount();
            setCartCount(Number(nextCount) || 0);
        };

        updateCartCount();

        /*
          Gọi API /cart một lần khi Header load.
          Nếu localStorage đang bị cũ, API sẽ sửa lại badge.
        */
        syncCartCountFromApi();

        window.addEventListener(CART_COUNT_CHANGED, updateCartCount);
        window.addEventListener("storage", updateCartCount);

        return () => {
            window.removeEventListener(CART_COUNT_CHANGED, updateCartCount);
            window.removeEventListener("storage", updateCartCount);
        };
    }, []);

    // Khoá scroll trang khi menu mobile đang mở và tự đóng khi đổi route/kích thước.
    useEffect(() => {
        const mediaQuery = window.matchMedia('(max-width: 1024px)');
        const closeOnDesktop = (event) => {
            if (!event.matches) setMobileOpen(false);
        };
        const closeOnEscape = (event) => {
            if (event.key === 'Escape') setMobileOpen(false);
        };

        document.body.style.overflow = mobileOpen && mediaQuery.matches ? 'hidden' : '';
        mediaQuery.addEventListener?.('change', closeOnDesktop);
        document.addEventListener('keydown', closeOnEscape);

        return () => {
            document.body.style.overflow = '';
            mediaQuery.removeEventListener?.('change', closeOnDesktop);
            document.removeEventListener('keydown', closeOnEscape);
        };
    }, [mobileOpen]);

    useEffect(() => {
        setMobileOpen(false);
        setOpenMobileCat(null);
        setOpenAccount(false);
    }, [location.pathname]);

    const handleAccountToggle = () => {
        const isCompactProfilePage =
            location.pathname.startsWith('/profile')
            && window.matchMedia('(max-width: 900px)').matches;

        if (isCompactProfilePage) {
            setOpenAccount(false);
            return;
        }

        setOpenAccount((current) => !current);
    };

    const canShowSuggestions =
        showSuggestions &&
        String(searchKeyword || "").trim().length >= 2 &&
        suggestions.length > 0;

    const toggleMobileCat = (id) => {
        setOpenMobileCat(prev => (prev === id ? null : id));
    };

    return (
        <header className={`header ${location.pathname.startsWith('/profile') ? 'header-profile-page' : ''}`}>
            <div className="header-main">

                <div className="header-left">
                    <button
                        type="button"
                        className={`hamburger-btn ${mobileOpen ? 'open' : ''}`}
                        onClick={() => setMobileOpen(true)}
                        aria-label={tr('Mở menu', 'Open menu')}
                    >
                        <span className="bar" />
                        <span className="bar" />
                        <span className="bar" />
                    </button>

                    <Link to="/" className="logo">
                        <span className="logo-name">Elly Beauty</span>
                    </Link>

                    <nav className="nav-inline">
                        {menu.map(category => (
                            <div className="nav-item dropdown" key={category.id}>
                                {/* Nhấn danh mục cha: hiển thị sản phẩm của danh mục cha
                                    và toàn bộ danh mục con trực tiếp. */}
                                <Link
                                    to={`/products/category/${category.id}`}
                                    className="nav-link"
                                >
                                    {getLocalizedField(category, 'name', currentLanguage)}
                                </Link>

                                {category.children?.length > 0 && (
                                    <ul className="dropdown-menu">
                                        {category.children.map(child => (
                                            <li key={child.id}>
                                                {/* Nhấn danh mục con: chỉ hiển thị sản phẩm
                                                    thuộc danh mục con đã chọn. */}
                                                <Link to={`/products/category/${child.id}`}>
                                                    {getLocalizedField(child, 'name', currentLanguage)}
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        ))}

                        <Link to="/products/all" className="nav-link">
                            {headerLabels.product}
                        </Link>
                        <Link to="/promotions" className="nav-link">{headerLabels.promotions}</Link>
                        <Link to="/contact" className="nav-link">{headerLabels.contact}</Link>
                        <Link to="/about" className="nav-link">{headerLabels.about}</Link>
                    </nav>
                </div>

                <div className="search-wrap" ref={searchWrapRef}>
                    <input
                        className="search-input"
                        type="text"
                        placeholder={headerLabels.searchPlaceholder}
                        value={searchKeyword}
                        onChange={(e) => {
                            setSearchKeyword(e.target.value);
                            setShowSuggestions(true);
                        }}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") {
                                handleSearch();
                            }
                        }}
                        onFocus={() => setShowSuggestions(true)}
                    />

                    <button
                        type="button"
                        className="search-btn"
                        onClick={() => handleSearch()}
                    >
                        <svg
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <circle cx="11" cy="11" r="8" />
                            <path d="m21 21-4.35-4.35" />
                        </svg>
                    </button>

                    {canShowSuggestions && (
                        <div className="search-suggestions">
                            {suggestions.map((item, index) => (
                                <div
                                    key={`suggestion-${index}`}
                                    className="suggestion-item"
                                    onMouseDown={() => {
                                        setSearchKeyword(
                                            getLocalizedField(item, 'text', currentLanguage)
                                            || getLocalizedField(item, 'name', currentLanguage)
                                        );
                                        setShowSuggestions(false);
                                        handleSearch(
                                            getLocalizedField(item, 'text', currentLanguage)
                                            || getLocalizedField(item, 'name', currentLanguage)
                                        );
                                    }}
                                >
                                    <span className="suggestion-icon">🔍</span>

                                    <div className="suggestion-content">
                                        <span className="suggestion-title">
                                            {getLocalizedField(item, 'text', currentLanguage)
                                                || getLocalizedField(item, 'name', currentLanguage)}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="header-right">

                    <LanguageSwitcher />

                    {!user ? (
                        <Link to="/login" className="header-btn" aria-label={headerLabels.account}>
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
                                stroke="currentColor" strokeWidth="1.5">
                                <circle cx="12" cy="8" r="4" />
                                <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
                            </svg>
                        </Link>
                    ) : (
                        <div className="account-dropdown" ref={accountWrapRef}>
                            <button
                                className="avatar-btn"
                                onClick={handleAccountToggle}
                            >
                                {user?.avatar ? (
                                    <img
                                        key={user.avatar}
                                        src={user.avatar}
                                        alt={user.name}
                                        className="avatar-img"
                                        onError={(e) => {
                                            e.currentTarget.style.display = 'none';
                                            e.currentTarget.nextElementSibling.style.display = 'flex';
                                        }}
                                    />
                                ) : null}

                                <span
                                    className="avatar-fallback"
                                    style={{
                                        display: user?.avatar ? 'none' : 'flex',
                                    }}
                                >
                                    {getAvataText()}
                                </span>
                            </button>
                            {openAccount && (
                                <div className="account-menu">
                                    <div className="account-user">
                                        <div className="account-name">{user.name}</div>
                                        <div className="account-email">{user.email}</div>
                                    </div>
                                    <Link
                                        to="/profile"
                                        className="account-menu-item"
                                    >
                                        {tr('Thông tin tài khoản', 'Account information')}
                                    </Link>

                                    <button
                                        className="account-menu-item logout"
                                        onClick={handleLogout}
                                    >
                                        {tr('Đăng xuất', 'Logout')}
                                    </button>
                                </div>
                            )}
                        </div>
                    )}

                    <div className="cart-wrap">
                        <Link to="/cart" className="header-btn" aria-label={headerLabels.cart}>
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
                                stroke="currentColor" strokeWidth="1.5">
                                <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                                <line x1="3" y1="6" x2="21" y2="6" />
                                <path d="M16 10a4 4 0 0 1-8 0" />
                            </svg>
                        </Link>
                        {cartCount > 0 && (
                            <span className="cart-badge">{cartCount}</span>
                        )}
                    </div>

                </div>
            </div>

            {/* Overlay + drawer cho menu mobile */}
            <div
                className={`mobile-nav-overlay ${mobileOpen ? 'open' : ''}`}
                onClick={() => setMobileOpen(false)}
            />

            <div className={`mobile-nav ${mobileOpen ? 'open' : ''}`}>
                <div className="mobile-nav-header">
                    <span className="mobile-logo-name">Elly Beauty</span>
                    <button
                        className="mobile-nav-close"
                        onClick={() => setMobileOpen(false)}
                        aria-label={tr('Đóng menu', 'Close menu')}
                    >
                        ✕
                    </button>
                </div>

                <ul className="mobile-nav-list">
                    {menu.map(category => (
                        <li
                            key={category.id}
                            className={`mobile-has-sub ${openMobileCat === category.id ? 'open' : ''}`}
                        >
                            <div
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    width: '100%',
                                }}
                            >
                                <Link
                                    to={`/products/category/${category.id}`}
                                    onClick={() => {
                                        setMobileOpen(false);
                                        setOpenMobileCat(null);
                                    }}
                                    style={{ flex: 1 }}
                                >
                                    {getLocalizedField(category, 'name', currentLanguage)}
                                </Link>

                                {category.children?.length > 0 && (
                                    <button
                                        type="button"
                                        aria-label={tr(`Mở danh mục ${getLocalizedField(category, 'name', currentLanguage)}`, `Open category ${getLocalizedField(category, 'name', currentLanguage)}`)}
                                        onClick={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            toggleMobileCat(category.id);
                                        }}
                                        style={{
                                            width: 44,
                                            height: 44,
                                            border: 0,
                                            background: 'transparent',
                                            cursor: 'pointer',
                                        }}
                                    >
                                        <span className="mobile-arrow">›</span>
                                    </button>
                                )}
                            </div>

                            {category.children?.length > 0 && (
                                <ul className={`mobile-sub ${openMobileCat === category.id ? 'open' : ''}`}>
                                    {category.children.map(child => (
                                        <li key={child.id}>
                                            <Link
                                                to={`/products/category/${child.id}`}
                                                onClick={() => {
                                                    setMobileOpen(false);
                                                    setOpenMobileCat(null);
                                                }}
                                            >
                                                {getLocalizedField(child, 'name', currentLanguage)}
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </li>
                    ))}

                    <div className="mobile-nav-divider" />

                    <li>
                        <Link to="/products/all" onClick={() => setMobileOpen(false)}>
                            {headerLabels.product}
                        </Link>
                    </li>
                    <li>
                        <Link to="/promotions" onClick={() => setMobileOpen(false)}>{headerLabels.promotions}</Link>
                    </li>
                    <li>
                        <Link to="/contact" onClick={() => setMobileOpen(false)}>{headerLabels.contact}</Link>
                    </li>
                    <li>
                        <Link to="/about" onClick={() => setMobileOpen(false)}>{headerLabels.about}</Link>
                    </li>
                </ul>
            </div>
        </header>
    );
}

export default Header;
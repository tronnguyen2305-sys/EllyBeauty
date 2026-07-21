import './Header.css';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import LanguageSwitcher from '../LanguageSwitcher';
import { useTranslation } from '../../hooks/useTranslation';
import { useLocalizedField } from '../../hooks/useLocalizedField';
import { requestLogout } from '../../services/authApi';
import { useNavigate } from "react-router-dom";
import {
    CART_COUNT_CHANGED,
    getStoredCartCount,
    setStoredCartCount,
    clearStoredCartCount
} from "../../services/cartEvents";

import { fetchCart } from "../../services/cartService";

function Header() {
    const [menu, setMenu] = useState([]);
    const { t, language } = useTranslation();
    const { getField } = useLocalizedField();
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
    const [suggestions, setSuggestions] = useState([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const searchWrapRef = useRef(null);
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
        saveSearchHistory(searchKeyword);

        navigate(`/products/search/${encodeURIComponent(keyword)}`);
    };
    const saveSearchHistory = (keyword) => {
        const cleanKeyword = keyword.trim();

        if (!cleanKeyword) return;

        const token =
            localStorage.getItem('token') ||
            localStorage.getItem('api_token') ||
            localStorage.getItem('auth_token');

        fetch('https://ellybeauty-api.onrender.com/api/recommendations/search', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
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
            const res = await fetch('https://ellybeauty-api.onrender.com/api/auth/me', {
                headers: {
                    Authorization: `Bearer ${token}`,
                    Accept: 'application/json',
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
                `https://ellybeauty-api.onrender.com/api/products/suggestions/${encodeURIComponent(keyword)}`
            )
                .then((res) => res.json())
                .then((data) => {
                    setSuggestions(Array.isArray(data) ? data : []);
                })
                .catch((err) => console.error(err));
        }, 300);

        return () => clearTimeout(timer);
    }, [searchKeyword]);
    useEffect(() => {
        fetch('https://ellybeauty-api.onrender.com/api/menu', {
            headers: { 'Accept-Language': language },
        })
            .then(res => res.json())
            .then(data => setMenu(data))
            .catch(() => { });
    }, [language]);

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

    // Khoá scroll trang khi menu mobile đang mở
    useEffect(() => {
        document.body.style.overflow = mobileOpen ? 'hidden' : '';
        return () => { document.body.style.overflow = ''; };
    }, [mobileOpen]);

    const canShowSuggestions =
        showSuggestions &&
        String(searchKeyword || "").trim().length >= 2 &&
        suggestions.length > 0;

    const toggleMobileCat = (id) => {
        setOpenMobileCat(prev => (prev === id ? null : id));
    };

    return (
        <header className="header">
            <div className="header-main">

                <div className="header-left">
                    <button
                        type="button"
                        className={`hamburger-btn ${mobileOpen ? 'open' : ''}`}
                        onClick={() => setMobileOpen(true)}
                        aria-label="Mở menu"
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
                                    {getField(category, 'name')}
                                </Link>

                                {category.children?.length > 0 && (
                                    <ul className="dropdown-menu">
                                        {category.children.map(child => (
                                            <li key={child.id}>
                                                {/* Nhấn danh mục con: chỉ hiển thị sản phẩm
                                                    thuộc danh mục con đã chọn. */}
                                                <Link to={`/products/category/${child.id}`}>
                                                    {getField(child, 'name')}
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        ))}

                        <Link to="/products/all" className="nav-link">
                            {t.header.product}
                        </Link>
                        <a href="#" className="nav-link">{t.header.promotions}</a>
                        <a href="#" className="nav-link">{t.header.contact}</a>
                        <a href="#" className="nav-link">{t.header.about}</a>
                    </nav>
                </div>

                <div className="search-wrap" ref={searchWrapRef}>
                    <input
                        className="search-input"
                        type="text"
                        placeholder={t.header.search_placeholder}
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
                                        setSearchKeyword(item.text);
                                        setShowSuggestions(false);
                                        handleSearch(item.text);
                                    }}
                                >
                                    <span className="suggestion-icon">🔍</span>

                                    <div className="suggestion-content">
                                        <span className="suggestion-title">{item.text}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="header-right">

                    <LanguageSwitcher />

                    {!user ? (
                        <Link to="/login" className="header-btn" aria-label={t.header.account}>
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
                                stroke="currentColor" strokeWidth="1.5">
                                <circle cx="12" cy="8" r="4" />
                                <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
                            </svg>
                        </Link>
                    ) : (
                        <div className="account-dropdown">
                            <button
                                className="avatar-btn"
                                onClick={() => setOpenAccount(!openAccount)}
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
                                        Thông tin tài khoản
                                    </Link>

                                    <button
                                        className="account-menu-item logout"
                                        onClick={handleLogout}
                                    >
                                        Đăng xuất
                                    </button>
                                </div>
                            )}
                        </div>
                    )}

                    <div className="cart-wrap">
                        <Link to="/cart" className="header-btn" aria-label={t.header.cart}>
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
                        aria-label="Đóng menu"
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
                                    {getField(category, 'name')}
                                </Link>

                                {category.children?.length > 0 && (
                                    <button
                                        type="button"
                                        aria-label={`Mở danh mục ${getField(category, 'name')}`}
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
                                                {getField(child, 'name')}
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </li>
                    ))}

                    <div className="mobile-nav-divider" />

                    <li>
                        <a href="#" onClick={() => setMobileOpen(false)}>{t.header.promotions}</a>
                    </li>
                    <li>
                        <a href="#" onClick={() => setMobileOpen(false)}>{t.header.contact}</a>
                    </li>
                    <li>
                        <a href="#" onClick={() => setMobileOpen(false)}>{t.header.about}</a>
                    </li>
                </ul>
            </div>
        </header>
    );
}

export default Header;
import './admin-shared.css';
import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import Icon from './icons';
import LanguageSwitcher from '../components/LanguageSwitcher';
import { useTranslation } from '../hooks/useTranslation';
import AdminAutoTranslate from './AdminAutoTranslate';

/* ---------------------------------------------------------
   MENU — chỉnh sửa tại đây khi thêm/bớt trang admin
--------------------------------------------------------- */
const NAV_MAIN = [
    { key: 'dashboard', label: 'Dashboard', icon: 'grid', to: '/admin' },
];

const NAV_SYSTEM = [
    { key: 'accounts', label: 'Quản lý tài khoản', icon: 'user', to: '/admin/accounts' },
    { key: 'orders', label: 'Quản lý đơn hàng', icon: 'cart', to: '/admin/orders' },
    { key: 'products', label: 'Quản lý sản phẩm', icon: 'box', to: '/admin/products' },
    { key: 'categories', label: 'Quản lý danh mục', icon: 'layers', to: '/admin/categories' },
    { key: 'brands', label: 'Quản lý thương hiệu', icon: 'gear', to: '/admin/brands' },
];

const NAV_MARKETING = [
    { key: 'promotions', label: 'Quản lý khuyến mãi', icon: 'megaphone', to: '/admin/promotions' },
    { key: 'coupons', label: 'Quản lý mã giảm giá', icon: 'tag', to: '/admin/coupons' },
];

const PAGE_TITLES = {
    '/admin': 'Dashboard',
    '/admin/accounts': 'Quản lý tài khoản',
    '/admin/orders': 'Quản lý đơn hàng',
    '/admin/products': 'Quản lý sản phẩm',
    '/admin/categories': 'Quản lý danh mục',
    '/admin/brands': 'Quản lý thương hiệu',
    '/admin/promotions': 'Quản lý khuyến mãi',
    '/admin/coupons': 'Quản lý mã giảm giá',
};

const ADMIN_LABELS_EN = {
    dashboard: 'Dashboard',
    accounts: 'Account Management',
    orders: 'Order Management',
    products: 'Product Management',
    categories: 'Category Management',
    brands: 'Brand Management',
    promotions: 'Promotion Management',
    coupons: 'Voucher Management',
};

const PAGE_TITLES_EN = {
    '/admin': 'Dashboard',
    '/admin/accounts': 'Account Management',
    '/admin/orders': 'Order Management',
    '/admin/products': 'Product Management',
    '/admin/categories': 'Category Management',
    '/admin/brands': 'Brand Management',
    '/admin/promotions': 'Promotion Management',
    '/admin/coupons': 'Voucher Management',
};

function NavItem({ item, active, onClick }) {
    return (
        <Link
            to={item.to}
            className={`ap-nav-item ${active ? 'active' : ''}`}
            onClick={onClick}
        >
            <Icon name={item.icon} size={18} />
            <span>{item.label}</span>
        </Link>
    );
}

function isActivePath(pathname, to) {
    if (to === '/admin') return pathname === '/admin';
    return pathname.startsWith(to);
}

export default function AdminLayout() {
    const location = useLocation();
    const { language, tr } = useTranslation();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const title = language === 'en'
        ? (PAGE_TITLES_EN[location.pathname] || 'Administration')
        : (PAGE_TITLES[location.pathname] || 'Quản trị');

    const localizeItems = (items) => items.map((item) => ({
        ...item,
        label: language === 'en' ? (ADMIN_LABELS_EN[item.key] || item.label) : item.label,
    }));

    useEffect(() => {
        setSidebarOpen(false);
    }, [location.pathname]);

    // Khóa cuộn của trang khi đang ở khu vực Admin.
    // Thanh cuộn sẽ thuộc riêng phần .ap-main, vì vậy sidebar và topbar luôn đứng yên.
    useEffect(() => {
        document.documentElement.classList.add('ap-admin-page');
        document.body.classList.add('ap-admin-page');

        return () => {
            document.documentElement.classList.remove('ap-admin-page');
            document.body.classList.remove('ap-admin-page');
        };
    }, []);

    useEffect(() => {
        document.body.classList.toggle('ap-menu-lock', sidebarOpen);

        return () => {
            document.body.classList.remove('ap-menu-lock');
        };
    }, [sidebarOpen]);

    useEffect(() => {
        if (!sidebarOpen) return undefined;

        const closeOnEscape = (event) => {
            if (event.key === 'Escape') setSidebarOpen(false);
        };

        document.addEventListener('keydown', closeOnEscape);
        return () => document.removeEventListener('keydown', closeOnEscape);
    }, [sidebarOpen]);

    const closeSidebar = () => setSidebarOpen(false);

    const handleLogout = () => {
        // TODO: nối API logout thật (giống Header.jsx ngoài site)
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login';
    };

    return (
        <div className={`ap-layout ${sidebarOpen ? 'ap-sidebar-open' : ''}`}>
            <AdminAutoTranslate />
            <button
                type="button"
                className={`ap-sidebar-overlay ${sidebarOpen ? 'open' : ''}`}
                onClick={closeSidebar}
                aria-label={tr('Đóng menu quản trị', 'Close admin menu')}
                tabIndex={sidebarOpen ? 0 : -1}
            />

            {/* ---------------- SIDEBAR ---------------- */}
            <aside
                id="admin-navigation"
                className={`ap-sidebar ${sidebarOpen ? 'open' : ''}`}
                aria-label={tr('Menu quản trị', 'Admin menu')}
            >
                <div className="ap-sidebar-head">
                    <div className="ap-logo">ELLY BEAUTY</div>
                    <button
                        type="button"
                        className="ap-sidebar-close"
                        onClick={closeSidebar}
                        aria-label={tr('Đóng menu quản trị', 'Close admin menu')}
                    >
                        <span aria-hidden="true">×</span>
                    </button>
                </div>

                <div className="ap-nav-group">
                    <div className="ap-nav-title">{tr('Chính', 'Main')}</div>
                    {localizeItems(NAV_MAIN).map((item) => (
                        <NavItem
                            key={item.key}
                            item={item}
                            active={isActivePath(location.pathname, item.to)}
                            onClick={closeSidebar}
                        />
                    ))}
                </div>

                <div className="ap-nav-group">
                    <div className="ap-nav-title">{tr('Quản lý hệ thống', 'System Management')}</div>
                    {localizeItems(NAV_SYSTEM).map((item) => (
                        <NavItem
                            key={item.key}
                            item={item}
                            active={isActivePath(location.pathname, item.to)}
                            onClick={closeSidebar}
                        />
                    ))}
                </div>

                <div className="ap-nav-group">
                    <div className="ap-nav-title">Marketing</div>
                    {localizeItems(NAV_MARKETING).map((item) => (
                        <NavItem
                            key={item.key}
                            item={item}
                            active={isActivePath(location.pathname, item.to)}
                            onClick={closeSidebar}
                        />
                    ))}
                </div>

                <button className="ap-logout" type="button" onClick={handleLogout}>
                    <Icon name="logout" size={18} />
                    <span>{tr('Đăng xuất', 'Logout')}</span>
                </button>
            </aside>

            {/* ---------------- MAIN ---------------- */}
            <div className="ap-main">
                <header className="ap-topbar">
                    <div className="ap-topbar-heading">
                        <button
                            type="button"
                            className={`ap-menu-toggle ${sidebarOpen ? 'open' : ''}`}
                            onClick={() => setSidebarOpen((current) => !current)}
                            aria-label={tr('Mở menu quản trị', 'Open admin menu')}
                            aria-controls="admin-navigation"
                            aria-expanded={sidebarOpen}
                        >
                            <span />
                            <span />
                            <span />
                        </button>
                        <h1>{title}</h1>
                    </div>

                    <div className="ap-topbar-right">
                        <div className="ap-language-switcher" aria-label={tr('Chọn ngôn ngữ', 'Choose language')}>
                            <LanguageSwitcher />
                        </div>
                        <button className="ap-bell" type="button" aria-label={tr('Thông báo', 'Notifications')}>
                            <Icon name="bell" size={20} />
                            <span className="ap-bell-dot" />
                        </button>

                        <div className="ap-admin">
                            <div className="ap-admin-text">
                                <div className="ap-admin-name">Admin Elly</div>
                                <div className="ap-admin-role">{tr('Quản trị viên cấp cao', 'Senior Administrator')}</div>
                            </div>
                            <div className="ap-admin-avatar">
                                <img src="https://i.pravatar.cc/80?img=47" alt="Admin Elly" />
                            </div>
                        </div>
                    </div>
                </header>

                <main className="ap-content">
                    <Outlet />
                </main>

            </div>
        </div>
    );
}

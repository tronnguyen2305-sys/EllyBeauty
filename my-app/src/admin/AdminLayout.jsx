import './admin-shared.css';
import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import Icon from './icons';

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
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const title = PAGE_TITLES[location.pathname] || 'Quản trị';

    useEffect(() => {
        setSidebarOpen(false);
    }, [location.pathname]);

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
            <button
                type="button"
                className={`ap-sidebar-overlay ${sidebarOpen ? 'open' : ''}`}
                onClick={closeSidebar}
                aria-label="Đóng menu quản trị"
                tabIndex={sidebarOpen ? 0 : -1}
            />

            {/* ---------------- SIDEBAR ---------------- */}
            <aside
                id="admin-navigation"
                className={`ap-sidebar ${sidebarOpen ? 'open' : ''}`}
                aria-label="Menu quản trị"
            >
                <div className="ap-sidebar-head">
                    <div className="ap-logo">ELLY BEAUTY</div>
                    <button
                        type="button"
                        className="ap-sidebar-close"
                        onClick={closeSidebar}
                        aria-label="Đóng menu quản trị"
                    >
                        <span aria-hidden="true">×</span>
                    </button>
                </div>

                <div className="ap-nav-group">
                    <div className="ap-nav-title">Chính</div>
                    {NAV_MAIN.map((item) => (
                        <NavItem
                            key={item.key}
                            item={item}
                            active={isActivePath(location.pathname, item.to)}
                            onClick={closeSidebar}
                        />
                    ))}
                </div>

                <div className="ap-nav-group">
                    <div className="ap-nav-title">Quản lý hệ thống</div>
                    {NAV_SYSTEM.map((item) => (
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
                    {NAV_MARKETING.map((item) => (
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
                    <span>Đăng xuất</span>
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
                            aria-label="Mở menu quản trị"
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
                        <button className="ap-bell" type="button" aria-label="Thông báo">
                            <Icon name="bell" size={20} />
                            <span className="ap-bell-dot" />
                        </button>

                        <div className="ap-admin">
                            <div className="ap-admin-text">
                                <div className="ap-admin-name">Admin Elly</div>
                                <div className="ap-admin-role">Quản trị viên cấp cao</div>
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

                <footer className="ap-footer">
                    <span>© 2024 ELLY BEAUTY. Professional Dermatology &amp; Beauty Admin Panel.</span>
                    <div className="ap-footer-links">
                        <a href="#">Trợ giúp</a>
                        <a href="#">Chính sách bảo mật</a>
                        <span>Phiên bản v2.4.0</span>
                    </div>
                </footer>
            </div>
        </div>
    );
}

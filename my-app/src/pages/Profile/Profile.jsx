import {
    getMeApi,
    updateProfileApi,
    changePasswordApi,
    uploadAvatarApi,
    getOrdersApi,
    getOrderDetailApi,
    checkOrderStatusApi,
    cancelActionApi,
    submitCancelOrderApi,
    getMyVouchersApi,
    getVoucherDetailApi,
    saveVoucherByCodeApi,
} from '../../services/authApi';

import { useEffect, useState, useRef } from 'react';
import {
    FaUserCircle,
    FaCamera,
    FaRegUser,
    FaShoppingBag,
    FaTicketAlt,
    FaLock,
    FaSignOutAlt,
    FaEye,
    FaEyeSlash,
    FaCheckCircle,
    FaChevronLeft,
    FaChevronRight,
    FaCalendarAlt,
    FaBars,
    FaTimes,
} from 'react-icons/fa';

import Header from '../../components/Header/Header';
import Footer from '../../components/Footer/Footer';
import './Profile.css';
import VoucherDetailModal from '../../components/VoucherList/VoucherDetailModal';
import { useNavigate } from "react-router-dom";
import { logoutApi } from "../../services/authApi";
import { clearStoredCartCount } from "../../services/cartEvents";
import { API_URL, BACKEND_URL as API_BASE } from '../../config/environment';
import { useTranslation } from '../../hooks/useTranslation';
import { useLocalizedField } from '../../hooks/useLocalizedField';
const ORDERS_PER_PAGE = 3;


function Profile() {
    const { language, tr } = useTranslation();
    const { getField } = useLocalizedField();
    const locale = language === 'en' ? 'en-US' : 'vi-VN';
    const [user, setUser] = useState(null);
    const [error, setError] = useState('');
    const [activeTab, setActiveTab] = useState('info');
    const [profileMenuOpen, setProfileMenuOpen] = useState(false);
    const fileInputRef = useRef(null);

    const [orders, setOrders] = useState([]);
    const [orderTab, setOrderTab] = useState('all');
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [orderPage, setOrderPage] = useState(1);

    // ===== Boundary HuyDonHang: hộp thoại nhập lý do hủy đơn hàng =====
    const [showCancelDialog, setShowCancelDialog] = useState(false);
    const [cancelReason, setCancelReason] = useState('');
    const [cancelError, setCancelError] = useState('');

    const [voucherCode, setVoucherCode] = useState('');
    const [myVouchers, setMyVouchers] = useState([]);
    const [voucherLoading, setVoucherLoading] = useState(false);
    const [voucherError, setVoucherError] = useState('');
    const [voucherActionMessage, setVoucherActionMessage] = useState('');
    const [selectedVoucher, setSelectedVoucher] = useState(null);

    const [showCurrentPassword, setShowCurrentPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const [formData, setFormData] = useState({
        name: '',
        username: '',
        email: '',
        avatar: '',
        phone: '',
        address: '',
        gender: '',
        birth_date: '',
    });

    const [passwordData, setPasswordData] = useState({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
    });

    const profileTabTitles = {
        info: tr('Thông tin tài khoản', 'Account information'),
        orders: tr('Đơn hàng của tôi', 'My orders'),
        coupons: tr('Mã giảm giá của tôi', 'My vouchers'),
        password: tr('Đổi mật khẩu', 'Change password'),
    };

    useEffect(() => {
        document.body.classList.toggle('profile-menu-lock', profileMenuOpen);

        return () => {
            document.body.classList.remove('profile-menu-lock');
        };
    }, [profileMenuOpen]);

    useEffect(() => {
        if (!profileMenuOpen) return undefined;

        const closeOnEscape = (event) => {
            if (event.key === 'Escape') setProfileMenuOpen(false);
        };

        document.addEventListener('keydown', closeOnEscape);
        return () => document.removeEventListener('keydown', closeOnEscape);
    }, [profileMenuOpen]);

    const selectProfileTab = (tab) => {
        setActiveTab(tab);
        setProfileMenuOpen(false);

        if (tab === 'orders') {
            setSelectedOrder(null);
        }
    };

    const formatCurrency = (value) => {
        return new Intl.NumberFormat(locale).format(Number(value || 0)) + 'đ';
    };

    const formatDate = (dateValue) => {
        if (!dateValue) return '';
        const date = new Date(dateValue);
        return date.toLocaleDateString(locale);
    };

    const getImageUrl = (image) => {
        if (!image) return null;
        const img = String(image);

        if (img.startsWith('http')) return img;
        if (img.startsWith('/')) return `${API_BASE}${img}`;

        return `${API_BASE}/storage/${img.replace('storage/', '')}`;
    };

    const getFallbackAvatar = () => {
        return 'https://via.placeholder.com/120x120?text=User';
    };

    // Trạng thái đơn hàng -> nhãn + màu badge theo đúng thiết kế
    const getStatusBadge = (status) => {
        switch (status) {
            case 'pending':
            case 'confirmed':
                return { label: tr('CHỜ XÁC NHẬN', 'PENDING CONFIRMATION'), className: 'status-pending' };
            case 'shipping':
            case 'delivering':
                return { label: tr('ĐANG VẬN CHUYỂN', 'SHIPPING'), className: 'status-shipping' };
            case 'completed':
            case 'delivered':
                return { label: tr('ĐÃ GIAO', 'DELIVERED'), className: 'status-completed' };
            case 'cancelled':
            case 'canceled':
                return { label: tr('ĐÃ HỦY', 'CANCELLED'), className: 'status-cancelled' };
            default:
                return { label: (status || '').toUpperCase(), className: 'status-default' };
        }
    };

    const fetchOrders = async () => {
        try {
            const res = await getOrdersApi();

            const orderList =
                res.data?.data?.orders ||
                res.data?.orders ||
                [];

            setOrders(Array.isArray(orderList) ? orderList : []);
        } catch (err) {
            console.error('LOAD ORDERS ERROR:', err);
            setOrders([]);
        }
    };

    const fetchMyVouchers = async () => {
        try {
            setVoucherLoading(true);
            setVoucherError('');

            const res = await getMyVouchersApi();
            const list = Array.isArray(res.data)
                ? res.data
                : res.data?.data || [];

            setMyVouchers(Array.isArray(list) ? list : []);
        } catch (err) {
            console.error('LOAD MY VOUCHERS ERROR:', err);
            setMyVouchers([]);
            setVoucherError(
                err.response?.data?.message
                || tr('Không tải được danh sách mã giảm giá.', 'Unable to load your vouchers.')
            );
        } finally {
            setVoucherLoading(false);
        }
    };

    const getVoucherTitle = (voucher) => {
        if (voucher?.is_free_shipping) return tr('Miễn phí ship', 'Free shipping');

        if (voucher?.discount_type === 'percent') {
            return tr(`Giảm ${Number(voucher.discount_value || 0)}%`, `${Number(voucher.discount_value || 0)}% off`);
        }

        return tr(`Giảm ${formatCurrency(voucher?.discount_value || 0)}`, `${formatCurrency(voucher?.discount_value || 0)} off`);
    };

    const getVoucherCondition = (voucher) => {
        const parts = [];
        const maxDiscount = Number(voucher?.max_discount_value || 0);
        const minOrder = Number(voucher?.min_order_value || 0);

        if (maxDiscount > 0) {
            parts.push(tr(`Tối đa ${formatCurrency(maxDiscount)}`, `Up to ${formatCurrency(maxDiscount)}`));
        }

        parts.push(tr(`Đơn tối thiểu ${formatCurrency(minOrder)}`, `Minimum order ${formatCurrency(minOrder)}`));
        return parts.join(' • ');
    };

    const getVoucherUsage = (voucher) => {
        const remaining = voucher?.remaining_quantity;

        if (remaining !== null && remaining !== undefined) {
            return tr(`x ${Number(remaining).toLocaleString(locale)} lượt`, `x ${Number(remaining).toLocaleString(locale)} uses`);
        }

        const quantity = Number(voucher?.quantity || 0);
        return quantity > 0
            ? tr(`x ${quantity.toLocaleString(locale)} lượt`, `x ${quantity.toLocaleString(locale)} uses`)
            : tr('Không giới hạn', 'Unlimited');
    };

    const getVoucherTheme = (voucher, index = 0) => {
        if (voucher?.is_free_shipping) return 'red';
        if (voucher?.discount_type === 'percent') return 'blue';
        return index % 2 === 0 ? 'navy' : 'blue';
    };

    const getVoucherType = (voucher) => {
        if (voucher?.is_free_shipping) return 'HOT';
        if (voucher?.discount_type === 'percent') return 'PREMIUM';
        return 'XTRA';
    };

    const openVoucherDetail = async (voucher) => {
        setSelectedVoucher(voucher);

        try {
            const res = await getVoucherDetailApi(voucher.id);
            const detail =
                res.data?.data
                || res.data?.voucherDetail
                || res.data?.voucher;

            if (detail) {
                setSelectedVoucher(detail);
            }
        } catch (err) {
            console.error('LOAD VOUCHER DETAIL ERROR:', err);
        }
    };

    const safeOrders = Array.isArray(orders) ? orders : [];

    const filteredOrders = safeOrders.filter((order) => {
        if (orderTab === 'all') return true;

        if (orderTab === 'confirmed') {
            return order.status === 'pending' || order.status === 'confirmed';
        }

        if (orderTab === 'shipping') {
            return order.status === 'shipping' || order.status === 'delivering';
        }

        if (orderTab === 'completed') {
            return order.status === 'completed' || order.status === 'delivered';
        }

        if (orderTab === 'cancelled') {
            return order.status === 'cancelled' || order.status === 'canceled';
        }

        return order.status === orderTab;
    });

    const totalOrderPages = Math.max(1, Math.ceil(filteredOrders.length / ORDERS_PER_PAGE));
    const paginatedOrders = filteredOrders.slice(
        (orderPage - 1) * ORDERS_PER_PAGE,
        orderPage * ORDERS_PER_PAGE
    );

    const handleOrderTabChange = (tab) => {
        setOrderTab(tab);
        setOrderPage(1);
    };

    // Boundary XemDonHang: 8. Chọn "Chi tiết" -> 9. getOrderDetail(orderId) -> 13. Hiển thị chi tiết đơn hàng
    const handleViewOrderDetail = async (order) => {
        try {
            const res = await getOrderDetailApi(order.raw_id || order.id);
            const detail = res.data?.data || res.data?.order || res.data?.chiTietDonHang || null;

            setSelectedOrder(detail || order);
        } catch (err) {
            console.error('GET ORDER DETAIL ERROR:', err);
            setSelectedOrder(order);
        }
    };

    // Boundary HuyDonHang: 8. Nhấn nút "Hủy đơn hàng" -> 9. checkOrderStatus(orderId)
    const handleOpenCancelOrder = async () => {
        if (!selectedOrder) return;

        try {
            const res = await checkOrderStatusApi(selectedOrder.raw_id || selectedOrder.id);
            const valid = res.data?.valid;

            if (!valid) {
                // 13. Thông báo: "Không thể hủy đơn hàng ở trạng thái hiện tại"
                setCancelError(res.data?.message || tr('Không thể hủy đơn hàng ở trạng thái hiện tại', 'This order cannot be cancelled in its current status.'));
                return;
            }

            // 15. Hiển thị form nhập lý do hủy đơn hàng
            setCancelError('');
            setCancelReason('');
            setShowCancelDialog(true);
        } catch (err) {
            console.error('CHECK ORDER STATUS ERROR:', err);
            setCancelError(tr('Không thể hủy đơn hàng ở trạng thái hiện tại', 'This order cannot be cancelled in its current status.'));
        }
    };

    // Boundary HuyDonHang: 17. Actor chọn "Không" hoặc đóng hộp thoại -> cancelAction()
    const handleCancelAction = async () => {
        try {
            await cancelActionApi(selectedOrder?.raw_id || selectedOrder?.id);
        } catch (err) {
            console.error('CANCEL ACTION ERROR:', err);
        } finally {
            // 19. Quay lại danh sách đơn hàng (đóng hộp thoại nhập lý do)
            setShowCancelDialog(false);
            setCancelReason('');
        }
    };

    // Boundary HuyDonHang: 16. Nhập lý do hủy và xác nhận -> 20. submitCancelOrder(orderId, reason)
    const handleSubmitCancelOrder = async () => {
        if (!cancelReason.trim()) {
            setCancelError(tr('Vui lòng nhập lý do hủy đơn hàng', 'Please enter a reason for cancellation.'));
            return;
        }

        try {
            await submitCancelOrderApi(selectedOrder.raw_id || selectedOrder.id, cancelReason.trim());

            // 26. Thông báo: "Hủy đơn hàng thành công"
            setShowCancelDialog(false);
            setCancelReason('');
            setSelectedOrder(null);
            await fetchOrders();
        } catch (err) {
            console.error('SUBMIT CANCEL ORDER ERROR:', err);
            setCancelError(err.response?.data?.message || tr('Hủy đơn hàng thất bại, vui lòng thử lại', 'Unable to cancel the order. Please try again.'));
        }
    };
    const navigate = useNavigate();

    const handleLogout = async () => {
        try {
            const token = localStorage.getItem("token");

            if (token) {
                await logoutApi();
            }
        } catch (error) {
            console.error('LOGOUT ERROR:', error);
        } finally {
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            localStorage.removeItem("last_order_code");
            localStorage.removeItem("last_order_id");

            clearStoredCartCount();

            window.dispatchEvent(new Event("authChanged"));

            navigate("/login", { replace: true });
        }
    };
    useEffect(() => {
        const loadProfile = async () => {
            try {
                const res = await getMeApi();
                const currentUser = res.data?.data?.user;

                if (!currentUser) {
                    setError(tr('Không tải được thông tin tài khoản', 'Unable to load account information.'));
                    return;
                }

                setUser(currentUser);

                setFormData({
                    name: currentUser.full_name || currentUser.name || '',
                    username: currentUser.name || '',
                    email: currentUser.email || '',
                    avatar: currentUser.avatar || '',
                    phone: currentUser.phone || '',
                    address: currentUser.address || '',
                    gender: currentUser.gender || '',
                    birth_date: currentUser.birth_date || '',
                });

                await Promise.all([
                    fetchOrders(),
                    fetchMyVouchers(),
                ]);
            } catch (err) {
                console.error(err);
                setError(tr('Bạn chưa đăng nhập hoặc token không hợp lệ', 'You are not logged in or the token is invalid.'));
            }
        };

        loadProfile();
    }, [language]);

    const handleChangeInfo = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value,
        });
    };

    const handleChangePassword = (e) => {
        setPasswordData({
            ...passwordData,
            [e.target.name]: e.target.value,
        });
    };

    const handleAvatarClick = () => {
        fileInputRef.current?.click();
    };

    const handleAvatarChange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const form = new FormData();
        form.append('avatar', file);

        try {
            const res = await uploadAvatarApi(form);
            const avatarUrl = res.data.avatar_url;

            const updatedUser = {
                ...user,
                avatar: avatarUrl,
            };

            setUser(updatedUser);

            setFormData(prev => ({
                ...prev,
                avatar: avatarUrl,
            }));

            localStorage.setItem('user', JSON.stringify(updatedUser));
            window.dispatchEvent(new Event('authChanged'));

            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }

            alert(tr('Cập nhật ảnh đại diện thành công!', 'Profile photo updated successfully!'));
        } catch (err) {
            console.error(err.response?.data || err);
            alert(err.response?.data?.message || tr('Upload avatar thất bại', 'Unable to upload profile photo.'));
        }
    };

    const handleSaveInfo = async (e) => {
        e.preventDefault();

        try {
            const res = await updateProfileApi({
                name: formData.name,
                email: formData.email,
                avatar: formData.avatar,
                full_name: formData.name,
                phone: formData.phone,
                address: formData.address,
                gender: formData.gender,
                birth_date: formData.birth_date ? formData.birth_date.slice(0, 10) : null,
            });

            const updatedUser = res.data?.data?.user || res.data?.user;

            setUser(updatedUser);

            setFormData({
                name: updatedUser.full_name || updatedUser.name || '',
                username: updatedUser.username || updatedUser.name || '',
                email: updatedUser.email || '',
                avatar: updatedUser.avatar || '',
                phone: updatedUser.phone || '',
                address: updatedUser.address || '',
                gender: updatedUser.gender || '',
                birth_date: updatedUser.birth_date || '',
            });

            localStorage.setItem('user', JSON.stringify(updatedUser));
            window.dispatchEvent(new Event('authChanged'));

            alert(tr('Cập nhật thông tin thành công!', 'Profile updated successfully!'));
        } catch (err) {
            console.error(err.response?.data || err);
            alert(err.response?.data?.message || tr('Cập nhật thông tin thất bại!', 'Unable to update profile!'));
        }
    };

    const handleChangePasswordSubmit = async (e) => {
        e.preventDefault();

        if (
            !passwordData.currentPassword ||
            !passwordData.newPassword ||
            !passwordData.confirmPassword
        ) {
            alert(tr('Vui lòng nhập đầy đủ thông tin!', 'Please complete all required information!'));
            return;
        }

        if (passwordData.newPassword !== passwordData.confirmPassword) {
            alert(tr('Mật khẩu xác nhận không khớp!', 'Password confirmation does not match!'));
            return;
        }

        if (passwordData.newPassword.length < 6) {
            alert(tr('Mật khẩu mới phải từ 6 ký tự trở lên!', 'The new password must be at least 6 characters!'));
            return;
        }

        try {
            await changePasswordApi({
                current_password: passwordData.currentPassword,
                password: passwordData.newPassword,
                password_confirmation: passwordData.confirmPassword,
            });

            alert(tr('Đổi mật khẩu thành công!', 'Password changed successfully!'));

            setPasswordData({
                currentPassword: '',
                newPassword: '',
                confirmPassword: '',
            });
        } catch (err) {
            console.error(err.response?.data || err);
            alert(err.response?.data?.message || tr('Đổi mật khẩu thất bại!', 'Unable to change password!'));
        }
    };

    const handleCancelPassword = () => {
        setPasswordData({
            currentPassword: '',
            newPassword: '',
            confirmPassword: '',
        });
    };

    const handleApplyVoucherInput = async () => {
        const code = voucherCode.trim();

        if (!code) {
            setVoucherActionMessage(tr('Vui lòng nhập mã voucher.', 'Please enter a voucher code.'));
            return;
        }

        try {
            setVoucherActionMessage(tr('Đang lưu mã giảm giá...', 'Saving voucher...'));
            const res = await saveVoucherByCodeApi(code);

            setVoucherCode('');
            setVoucherActionMessage(
                res.data?.message
                || tr('Đã lưu mã giảm giá vào tài khoản.', 'Voucher saved to your account.')
            );

            await fetchMyVouchers();
        } catch (err) {
            setVoucherActionMessage(
                err.response?.data?.message
                || tr('Không thể lưu mã giảm giá.', 'Unable to save the voucher.')
            );
        }
    };

    if (error) return <h2 className="profile-error">{error}</h2>;
    if (!user) return <h2 className="profile-loading">{tr('Đang tải...', 'Loading...')}</h2>;

    return (
        <>
            <Header />

            <div className={`profile-page ${profileMenuOpen ? 'profile-menu-open' : ''}`}>
                <button
                    type="button"
                    className={`profile-sidebar-overlay ${profileMenuOpen ? 'open' : ''}`}
                    onClick={() => setProfileMenuOpen(false)}
                    aria-label={tr('Đóng menu tài khoản', 'Close account menu')}
                    tabIndex={profileMenuOpen ? 0 : -1}
                />

                <div className="profile-mobile-nav">
                    <button
                        type="button"
                        className="profile-menu-toggle"
                        onClick={() => setProfileMenuOpen(true)}
                        aria-label={tr('Mở menu tài khoản', 'Open account menu')}
                        aria-controls="profile-navigation"
                        aria-expanded={profileMenuOpen}
                    >
                        <FaBars />
                    </button>
                    <div className="profile-mobile-title">
                        <span>{tr('Tài khoản của tôi', 'My account')}</span>
                        <strong>{profileTabTitles[activeTab]}</strong>
                    </div>
                </div>

                <aside
                    id="profile-navigation"
                    className={`profile-sidebar ${profileMenuOpen ? 'open' : ''}`}
                    aria-label={tr('Menu tài khoản', 'Account menu')}
                >
                    <div className="profile-sidebar-mobile-head">
                        <strong>{tr('Tài khoản của tôi', 'My account')}</strong>
                        <button
                            type="button"
                            onClick={() => setProfileMenuOpen(false)}
                            aria-label={tr('Đóng menu tài khoản', 'Close account menu')}
                        >
                            <FaTimes />
                        </button>
                    </div>
                    <div className="sidebar-user">
                        <div className="sidebar-avatar-wrapper">
                            <div className="sidebar-avatar">
                                {user.avatar ? (
                                    <img
                                        src={user.avatar}
                                        alt="Avatar"
                                        onError={(e) => {
                                            e.currentTarget.src = getFallbackAvatar();
                                        }}
                                    />
                                ) : (
                                    <span>{user.name?.charAt(0) || 'U'}</span>
                                )}
                            </div>

                            <button
                                type="button"
                                className="sidebar-camera-button"
                                onClick={handleAvatarClick}
                            >
                                <FaCamera />
                            </button>

                            <input
                                type="file"
                                accept="image/*"
                                ref={fileInputRef}
                                hidden
                                onChange={handleAvatarChange}
                            />
                        </div>

                        <h3>{user.name}</h3>
                        <p>{user.email}</p>
                    </div>

                    <ul className="sidebar-menu">
                        <li
                            className={activeTab === 'info' ? 'active' : ''}
                            onClick={() => selectProfileTab('info')}
                        >
                            <FaRegUser />
                            <span>{tr('Thông tin tài khoản', 'Account information')}</span>
                        </li>

                        <li
                            className={activeTab === 'orders' ? 'active' : ''}
                            onClick={() => selectProfileTab('orders')}
                        >
                            <FaShoppingBag />
                            <span>{tr('Đơn hàng của tôi', 'My orders')}</span>
                        </li>

                        <li
                            className={activeTab === 'coupons' ? 'active' : ''}
                            onClick={() => selectProfileTab('coupons')}
                        >
                            <FaTicketAlt />
                            <span>{tr('Mã giảm giá của tôi', 'My vouchers')}</span>
                        </li>

                        <li
                            className={activeTab === 'password' ? 'active' : ''}
                            onClick={() => selectProfileTab('password')}
                        >
                            <FaLock />
                            <span>{tr('Đổi mật khẩu', 'Change password')}</span>
                        </li>
                    </ul>

                    <button
                        type="button"
                        className="sidebar-logout"
                        onClick={handleLogout}
                    >
                        <FaSignOutAlt />
                        <span>{tr('Đăng xuất', 'Logout')}</span>
                    </button>
                </aside>

                <main className="profile-content">
                    {/* ===== THÔNG TIN TÀI KHOẢN ===== */}
                    {activeTab === 'info' && (
                        <>
                            <form className="profile-card" onSubmit={handleSaveInfo}>
                                <h2>{tr('Thông tin tài khoản', 'Account information')}</h2>
                                <p className="profile-card-subtitle">
                                    {tr('Cập nhật thông tin cá nhân của bạn để nhận các ưu đãi tốt nhất từ Elly Beauty.', 'Keep your personal information up to date to receive the best Elly Beauty offers.')}
                                </p>

                                <div className="info-grid">
                                    <div className="form-group">
                                        <label>{tr('Họ và tên', 'Full name')}</label>
                                        <input
                                            type="text"
                                            name="name"
                                            value={formData.name}
                                            onChange={handleChangeInfo}
                                        />
                                    </div>

                                    <div className="form-group">
                                        <label>{tr('Tên đăng nhập', 'Username')}</label>
                                        <input
                                            type="text"
                                            name="username"
                                            value={formData.username}
                                            disabled
                                        />
                                        <span className="field-hint">{tr('Tên đăng nhập không thể thay đổi', 'Username cannot be changed')}</span>
                                    </div>

                                    <div className="form-group">
                                        <label>{tr('Địa chỉ Email', 'Email address')}</label>
                                        <input
                                            type="email"
                                            name="email"
                                            value={formData.email}
                                            onChange={handleChangeInfo}
                                        />
                                    </div>

                                    <div className="form-group">
                                        <label>{tr('Số điện thoại', 'Phone number')}</label>
                                        <input
                                            type="text"
                                            name="phone"
                                            value={formData.phone}
                                            onChange={handleChangeInfo}
                                        />
                                    </div>

                                    <div className="form-group full-width">
                                        <label>{tr('Địa chỉ nhận hàng', 'Shipping address')}</label>
                                        <input
                                            type="text"
                                            name="address"
                                            value={formData.address}
                                            onChange={handleChangeInfo}
                                        />
                                    </div>

                                    <div className="form-group">
                                        <label>{tr('Giới tính', 'Gender')}</label>
                                        <div className="gender-options">
                                            <label className="radio-option">
                                                <input
                                                    type="radio"
                                                    name="gender"
                                                    value="female"
                                                    checked={formData.gender === 'female'}
                                                    onChange={handleChangeInfo}
                                                />
                                                <span>{tr('Nữ', 'Female')}</span>
                                            </label>

                                            <label className="radio-option">
                                                <input
                                                    type="radio"
                                                    name="gender"
                                                    value="male"
                                                    checked={formData.gender === 'male'}
                                                    onChange={handleChangeInfo}
                                                />
                                                <span>{tr('Nam', 'Male')}</span>
                                            </label>

                                            <label className="radio-option">
                                                <input
                                                    type="radio"
                                                    name="gender"
                                                    value="other"
                                                    checked={formData.gender === 'other'}
                                                    onChange={handleChangeInfo}
                                                />
                                                <span>{tr('Khác', 'Other')}</span>
                                            </label>
                                        </div>
                                    </div>

                                    <div className="form-group">
                                        <label>{tr('Ngày sinh', 'Date of birth')}</label>
                                        <div className="date-input-wrapper">
                                            <input
                                                type="date"
                                                name="birth_date"
                                                value={formData.birth_date ? formData.birth_date.slice(0, 10) : ''}
                                                onChange={handleChangeInfo}
                                            />
                                            <FaCalendarAlt className="date-icon" />
                                        </div>
                                    </div>
                                </div>

                                <div className="button-right">
                                    <button type="submit" className="save-btn">
                                        {tr('Lưu thay đổi', 'Save changes')}
                                    </button>
                                </div>
                            </form>

                            <div className="profile-card security-card">
                                <div className="security-info">
                                    <h4>{tr('Bảo mật tài khoản', 'Account security')}</h4>
                                    <p>{tr('Lần thay đổi mật khẩu cuối cùng là 3 tháng trước.', 'Protect your account by updating your password regularly.')}</p>
                                </div>

                                <button
                                    type="button"
                                    className="change-password-now-btn"
                                    onClick={() => selectProfileTab('password')}
                                >
                                    <FaLock /> {tr('Đổi mật khẩu ngay', 'Change password now')}
                                </button>
                            </div>
                        </>
                    )}

                    {/* ===== ĐỔI MẬT KHẨU ===== */}
                    {activeTab === 'password' && (
                        <form className="profile-card" onSubmit={handleChangePasswordSubmit}>
                            <h2>{tr('Đổi mật khẩu', 'Change password')}</h2>
                            <p className="profile-card-subtitle">
                                {tr('Để bảo mật tài khoản, vui lòng không chia sẻ mật khẩu cho người khác.', 'For account security, do not share your password with anyone.')}
                            </p>

                            <div className="form-group full-width">
                                <label>{tr('Mật khẩu hiện tại', 'Current password')}</label>
                                <div className="password-input-wrapper">
                                    <input
                                        type={showCurrentPassword ? 'text' : 'password'}
                                        name="currentPassword"
                                        placeholder={tr('Nhập mật khẩu hiện tại', 'Enter current password')}
                                        value={passwordData.currentPassword}
                                        onChange={handleChangePassword}
                                    />
                                    <button
                                        type="button"
                                        className="eye-toggle-btn"
                                        onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                                    >
                                        {showCurrentPassword ? <FaEyeSlash /> : <FaEye />}
                                    </button>
                                </div>
                            </div>

                            <div className="password-grid">
                                <div className="form-group">
                                    <label>{tr('Mật khẩu mới', 'New password')}</label>
                                    <div className="password-input-wrapper">
                                        <input
                                            type={showNewPassword ? 'text' : 'password'}
                                            name="newPassword"
                                            placeholder={tr('Mật khẩu mới', 'New password')}
                                            value={passwordData.newPassword}
                                            onChange={handleChangePassword}
                                        />
                                        <button
                                            type="button"
                                            className="eye-toggle-btn"
                                            onClick={() => setShowNewPassword(!showNewPassword)}
                                        >
                                            {showNewPassword ? <FaEyeSlash /> : <FaEye />}
                                        </button>
                                    </div>
                                </div>

                                <div className="form-group">
                                    <label>{tr('Xác nhận mật khẩu', 'Confirm password')}</label>
                                    <div className="password-input-wrapper">
                                        <input
                                            type={showConfirmPassword ? 'text' : 'password'}
                                            name="confirmPassword"
                                            placeholder={tr('Nhập lại mật khẩu mới', 'Re-enter new password')}
                                            value={passwordData.confirmPassword}
                                            onChange={handleChangePassword}
                                        />
                                        <button
                                            type="button"
                                            className="eye-toggle-btn"
                                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                        >
                                            {showConfirmPassword ? <FaEyeSlash /> : <FaEye />}
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div className="password-rules-box">
                                <h4>{tr('QUY ĐỊNH VỀ MẬT KHẨU AN TOÀN', 'PASSWORD SECURITY RULES')}</h4>
                                <div className="password-rules-grid">
                                    <div className="rule-item">
                                        <FaCheckCircle /> <span>{tr('Ít nhất 8 ký tự', 'At least 8 characters')}</span>
                                    </div>
                                    <div className="rule-item">
                                        <FaCheckCircle /> <span>{tr('Bao gồm chữ cái và số', 'Include letters and numbers')}</span>
                                    </div>
                                    <div className="rule-item">
                                        <FaCheckCircle /> <span>{tr('Chứa ký tự đặc biệt (!@#...)', 'Include a special character (!@#...)')}</span>
                                    </div>
                                    <div className="rule-item">
                                        <FaCheckCircle /> <span>{tr('Không chứa thông tin cá nhân', 'Do not include personal information')}</span>
                                    </div>
                                </div>
                            </div>

                            <div className="password-actions">
                                <button type="submit" className="update-password-btn">
                                    {tr('Cập nhật mật khẩu', 'Update password')}
                                </button>
                                <button type="button" className="cancel-btn" onClick={handleCancelPassword}>
                                    {tr('Hủy bỏ', 'Cancel')}
                                </button>
                            </div>
                        </form>
                    )}

                    {/* ===== ĐƠN HÀNG CỦA TÔI ===== */}
                    {activeTab === 'orders' && (
                        <div className="profile-card order-card">
                            {!selectedOrder ? (
                                <>
                                    <h2>{tr('Đơn hàng của tôi', 'My orders')}</h2>

                                    <div className="order-tabs">
                                        <button
                                            type="button"
                                            className={orderTab === 'all' ? 'order-tab active' : 'order-tab'}
                                            onClick={() => handleOrderTabChange('all')}
                                        >
                                            {tr('Tất cả', 'All')}
                                        </button>

                                        <button
                                            type="button"
                                            className={orderTab === 'confirmed' ? 'order-tab active' : 'order-tab'}
                                            onClick={() => handleOrderTabChange('confirmed')}
                                        >
                                            {tr('Chờ xác nhận', 'Pending')}
                                        </button>

                                        <button
                                            type="button"
                                            className={orderTab === 'shipping' ? 'order-tab active' : 'order-tab'}
                                            onClick={() => handleOrderTabChange('shipping')}
                                        >
                                            {tr('Đang vận chuyển', 'Shipping')}
                                        </button>

                                        <button
                                            type="button"
                                            className={orderTab === 'completed' ? 'order-tab active' : 'order-tab'}
                                            onClick={() => handleOrderTabChange('completed')}
                                        >
                                            {tr('Đã giao', 'Delivered')}
                                        </button>

                                        <button
                                            type="button"
                                            className={orderTab === 'cancelled' ? 'order-tab active' : 'order-tab'}
                                            onClick={() => handleOrderTabChange('cancelled')}
                                        >
                                            {tr('Đã hủy', 'Cancelled')}
                                        </button>
                                    </div>

                                    <div className="order-content">
                                        {filteredOrders.length === 0 ? (
                                            <p className="empty-text">{tr('Bạn chưa có đơn hàng nào.', 'You have no orders yet.')}</p>
                                        ) : (
                                            <>
                                                <div className="orders-table-wrapper">
                                                    <table className="orders-table">
                                                        <thead>
                                                            <tr>
                                                                <th>{tr('Mã đơn hàng', 'Order code')}</th>
                                                                <th>{tr('Ngày mua', 'Order date')}</th>
                                                                <th>{tr('Tổng tiền', 'Total')}</th>
                                                                <th>{tr('Trạng thái', 'Status')}</th>
                                                                <th>{tr('Thao tác', 'Actions')}</th>
                                                            </tr>
                                                        </thead>

                                                        <tbody>
                                                            {paginatedOrders.map((order) => {
                                                                const badge = getStatusBadge(order.status);
                                                                return (
                                                                    <tr key={order.raw_id || order.id}>
                                                                        <td className="order-code-cell">
                                                                            {order.id || tr('Chưa có mã', 'No code')}
                                                                        </td>
                                                                        <td>{order.date || formatDate(order.created_at)}</td>
                                                                        <td className="order-total-text">
                                                                            {order.total || formatCurrency(order.total_amount)}
                                                                        </td>
                                                                        <td>
                                                                            <span className={`status-badge ${badge.className}`}>
                                                                                {badge.label}
                                                                            </span>
                                                                        </td>
                                                                        <td>
                                                                            <button
                                                                                type="button"
                                                                                className="order-detail-btn"
                                                                                onClick={() => handleViewOrderDetail(order)}
                                                                            >
                                                                                {tr('Chi tiết', 'Details')}
                                                                            </button>
                                                                        </td>
                                                                    </tr>
                                                                );
                                                            })}
                                                        </tbody>
                                                    </table>
                                                </div>

                                                <div className="orders-pagination">
                                                    <span className="orders-pagination-info">
                                                        {tr('Hiển thị', 'Showing')} {paginatedOrders.length} {tr('trên', 'of')} {filteredOrders.length} {tr('đơn hàng', 'orders')}
                                                    </span>

                                                    <div className="pagination-controls">
                                                        <button
                                                            type="button"
                                                            className="page-arrow-btn"
                                                            disabled={orderPage === 1}
                                                            onClick={() => setOrderPage((p) => Math.max(1, p - 1))}
                                                        >
                                                            <FaChevronLeft />
                                                        </button>

                                                        {Array.from({ length: totalOrderPages }, (_, i) => i + 1).map((pageNum) => (
                                                            <button
                                                                key={pageNum}
                                                                type="button"
                                                                className={pageNum === orderPage ? 'page-number active' : 'page-number'}
                                                                onClick={() => setOrderPage(pageNum)}
                                                            >
                                                                {pageNum}
                                                            </button>
                                                        ))}

                                                        <button
                                                            type="button"
                                                            className="page-arrow-btn"
                                                            disabled={orderPage === totalOrderPages}
                                                            onClick={() => setOrderPage((p) => Math.min(totalOrderPages, p + 1))}
                                                        >
                                                            <FaChevronRight />
                                                        </button>
                                                    </div>
                                                </div>
                                            </>
                                        )}
                                    </div>
                                </>
                            ) : (
                                <div className="order-detail-page">
                                    <div className="order-detail-header">
                                        <button
                                            type="button"
                                            className="back-order-btn"
                                            onClick={() => setSelectedOrder(null)}
                                        >
                                            {tr('← Quay lại', '← Back')}
                                        </button>

                                        <span>{getStatusBadge(selectedOrder.status).label}</span>
                                    </div>

                                    {(Array.isArray(selectedOrder.items) ? selectedOrder.items : []).map((item) => {
                                        const image = item.image;

                                        return (
                                            <div className="order-product-row" key={item.id}>
                                                <div className="order-product-left">
                                                    {image ? (
                                                        <img
                                                            src={getImageUrl(image)}
                                                            alt={getField(item, 'name') || item.name || tr('Sản phẩm', 'Product')}
                                                            onError={(e) => {
                                                                e.currentTarget.src = 'https://via.placeholder.com/80x80?text=SP';
                                                            }}
                                                        />
                                                    ) : (
                                                        <div className="order-product-placeholder">{tr('Ảnh', 'Image')}</div>
                                                    )}

                                                    <div>
                                                        <h3>{getField(item, 'name') || item.name || tr('Sản phẩm', 'Product')}</h3>
                                                        <span>x{item.quantity}</span>
                                                    </div>
                                                </div>

                                                <div className="order-product-price">
                                                    {item.price || formatCurrency(item.price)}
                                                </div>
                                            </div>
                                        );
                                    })}

                                    <div className="order-detail-footer">
                                        <div className="order-total-box">
                                            <span>{tr('Thành tiền:', 'Total:')}</span>
                                            <strong>{selectedOrder.total || formatCurrency(selectedOrder.total_amount)}</strong>
                                        </div>

                                        {cancelError && !showCancelDialog && (
                                            <p className="cancel-error-text" style={{ color: '#e02424' }}>{cancelError}</p>
                                        )}

                                        <div className="order-action-buttons">
                                            {selectedOrder.status === 'pending' || selectedOrder.status === 'confirmed' ? (
                                                <>
                                                    <button type="button" className="contact-btn">
                                                        {tr('Liên hệ', 'Contact')}
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="cancel-order-btn"
                                                        onClick={handleOpenCancelOrder}
                                                    >
                                                        {tr('Hủy đơn hàng', 'Cancel order')}
                                                    </button>
                                                </>
                                            ) : selectedOrder.status === 'shipping' || selectedOrder.status === 'delivering' ? (
                                                <>
                                                    <button type="button" className="contact-btn">
                                                        {tr('Liên hệ', 'Contact')}
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="cancel-order-btn disabled"
                                                        disabled
                                                    >
                                                        {tr('Hủy đơn hàng', 'Cancel order')}
                                                    </button>
                                                </>
                                            ) : (
                                                <>
                                                    <button type="button" className="review-btn">
                                                        {tr('Đánh Giá', 'Review')}
                                                    </button>

                                                    <button type="button" className="buy-again-btn">
                                                        {tr('Mua Lại', 'Buy again')}
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* ===== Boundary HuyDonHang: 15. Form nhập lý do hủy đơn hàng ===== */}
                    {showCancelDialog && (
                        <div className="cancel-order-overlay" style={{
                            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000,
                        }}>
                            <div className="cancel-order-modal" style={{
                                background: '#fff', borderRadius: 12, padding: 24, width: 400, maxWidth: '90%',
                            }}>
                                <h3 style={{ marginTop: 0 }}>{tr('Hủy đơn hàng', 'Cancel order')}</h3>
                                <p>{tr('Vui lòng cho biết lý do bạn muốn hủy đơn hàng này:', 'Please tell us why you want to cancel this order:')}</p>

                                <textarea
                                    value={cancelReason}
                                    onChange={(e) => { setCancelReason(e.target.value); setCancelError(''); }}
                                    placeholder={tr('Nhập lý do hủy đơn hàng...', 'Enter cancellation reason...')}
                                    rows={4}
                                    style={{ width: '100%', resize: 'vertical', padding: 8, boxSizing: 'border-box' }}
                                />

                                {cancelError && (
                                    <p style={{ color: '#e02424', marginTop: 8 }}>{cancelError}</p>
                                )}

                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 16 }}>
                                    <button type="button" className="contact-btn" onClick={handleCancelAction}>
                                        {tr('Không', 'No')}
                                    </button>
                                    <button type="button" className="cancel-order-btn" onClick={handleSubmitCancelOrder}>
                                        {tr('Hủy đơn hàng', 'Cancel order')}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ===== MÃ GIẢM GIÁ CỦA TÔI ===== */}
                    {activeTab === 'coupons' && (
                        <div className="profile-card voucher-card">
                            <div className="voucher-header">
                                <div>
                                    <h2>{tr('Mã giảm giá của tôi', 'My vouchers')}</h2>
                                    <p className="profile-card-subtitle">
                                        {tr('Lưu và quản lý các mã ưu đãi độc quyền từ Elly Beauty.', 'Save and manage your exclusive Elly Beauty vouchers.')}
                                    </p>
                                </div>


                            </div>

                            {voucherActionMessage && (
                                <div className="voucher-action-message" role="status">
                                    {voucherActionMessage}
                                </div>
                            )}

                            {voucherLoading && (
                                <div className="voucher-state-box">
                                    {tr('Đang tải mã giảm giá...', 'Loading vouchers...')}
                                </div>
                            )}

                            {!voucherLoading && voucherError && (
                                <div className="voucher-state-box error">
                                    {voucherError}
                                </div>
                            )}

                            {!voucherLoading && !voucherError && myVouchers.length === 0 && (
                                <div className="voucher-state-box">
                                    {tr('Bạn chưa lưu mã giảm giá nào.', 'You have not saved any vouchers yet.')}
                                </div>
                            )}

                            {!voucherLoading && !voucherError && myVouchers.length > 0 && (
                                <div className="voucher-grid">
                                    {myVouchers.map((item, index) => {
                                        const voucher = item.voucher || item;
                                        const theme = getVoucherTheme(voucher, index);

                                        return (
                                            <div className="voucher-item" key={item.id || voucher.id}>
                                                <div className={`voucher-left theme-${theme}`}>
                                                    <span className="voucher-label">VOUCHER</span>
                                                    <span className="voucher-type">
                                                        {getVoucherType(voucher)}
                                                    </span>
                                                    <span className="voucher-code-pill">
                                                        {voucher.code}
                                                    </span>
                                                </div>

                                                <div className="voucher-right">
                                                    <div className="voucher-right-top">
                                                        <h3>{getVoucherTitle(voucher)}</h3>
                                                        <span className="voucher-usage">
                                                            {getVoucherUsage(voucher)}
                                                        </span>
                                                    </div>

                                                    <p className="voucher-condition">
                                                        {getVoucherCondition(voucher)}
                                                    </p>

                                                    <div className="voucher-right-bottom">
                                                        <button
                                                            type="button"
                                                            className="voucher-condition-link"
                                                            onClick={() => openVoucherDetail(voucher)}
                                                        >
                                                            {tr('Điều kiện', 'Conditions')}
                                                        </button>

                                                        <button
                                                            type="button"
                                                            className="voucher-use-btn"
                                                            onClick={() => navigate(`/voucher/${voucher.id}/products`)}
                                                        >
                                                            {tr('DÙNG NGAY', 'USE NOW')}
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}
                </main>
            </div>

            <VoucherDetailModal
                voucher={selectedVoucher}
                onClose={() => setSelectedVoucher(null)}
                onUseNow={(voucher) => {
                    setSelectedVoucher(null);
                    navigate(`/voucher/${voucher.id}/products`);
                }}
            />

            <Footer />
        </>
    );
}

export default Profile;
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
const API_URL = (
    import.meta.env.VITE_API_URL
    || 'http://127.0.0.1:8000/api'
).replace(/\/+$/, '');
const API_BASE = API_URL.replace(/\/api$/, '');
const ORDERS_PER_PAGE = 3;


function Profile() {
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
        info: 'Thông tin tài khoản',
        orders: 'Đơn hàng của tôi',
        coupons: 'Mã giảm giá của tôi',
        password: 'Đổi mật khẩu',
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
        return new Intl.NumberFormat('vi-VN').format(Number(value || 0)) + 'đ';
    };

    const formatDate = (dateValue) => {
        if (!dateValue) return '';
        const date = new Date(dateValue);
        return date.toLocaleDateString('vi-VN');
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
                return { label: 'CHỜ XÁC NHẬN', className: 'status-pending' };
            case 'shipping':
            case 'delivering':
                return { label: 'ĐANG VẬN CHUYỂN', className: 'status-shipping' };
            case 'completed':
            case 'delivered':
                return { label: 'ĐÃ GIAO', className: 'status-completed' };
            case 'cancelled':
            case 'canceled':
                return { label: 'ĐÃ HỦY', className: 'status-cancelled' };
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
                || 'Không tải được danh sách mã giảm giá.'
            );
        } finally {
            setVoucherLoading(false);
        }
    };

    const getVoucherTitle = (voucher) => {
        if (voucher?.is_free_shipping) return 'Miễn phí ship';

        if (voucher?.discount_type === 'percent') {
            return `Giảm ${Number(voucher.discount_value || 0)}%`;
        }

        return `Giảm ${formatCurrency(voucher?.discount_value || 0)}`;
    };

    const getVoucherCondition = (voucher) => {
        const parts = [];
        const maxDiscount = Number(voucher?.max_discount_value || 0);
        const minOrder = Number(voucher?.min_order_value || 0);

        if (maxDiscount > 0) {
            parts.push(`Tối đa ${formatCurrency(maxDiscount)}`);
        }

        parts.push(`Đơn tối thiểu ${formatCurrency(minOrder)}`);
        return parts.join(' • ');
    };

    const getVoucherUsage = (voucher) => {
        const remaining = voucher?.remaining_quantity;

        if (remaining !== null && remaining !== undefined) {
            return `x ${Number(remaining).toLocaleString('vi-VN')} lượt`;
        }

        const quantity = Number(voucher?.quantity || 0);
        return quantity > 0
            ? `x ${quantity.toLocaleString('vi-VN')} lượt`
            : 'Không giới hạn';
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
                setCancelError(res.data?.message || 'Không thể hủy đơn hàng ở trạng thái hiện tại');
                return;
            }

            // 15. Hiển thị form nhập lý do hủy đơn hàng
            setCancelError('');
            setCancelReason('');
            setShowCancelDialog(true);
        } catch (err) {
            console.error('CHECK ORDER STATUS ERROR:', err);
            setCancelError('Không thể hủy đơn hàng ở trạng thái hiện tại');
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
            setCancelError('Vui lòng nhập lý do hủy đơn hàng');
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
            setCancelError(err.response?.data?.message || 'Hủy đơn hàng thất bại, vui lòng thử lại');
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
            console.error("Lỗi đăng xuất:", error);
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
                    setError('Không tải được thông tin tài khoản');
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
                setError('Bạn chưa đăng nhập hoặc token không hợp lệ');
            }
        };

        loadProfile();
    }, []);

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

            alert('Cập nhật ảnh đại diện thành công!');
        } catch (err) {
            console.error(err.response?.data || err);
            alert(err.response?.data?.message || 'Upload avatar thất bại');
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

            alert('Cập nhật thông tin thành công!');
        } catch (err) {
            console.error(err.response?.data || err);
            alert(err.response?.data?.message || 'Cập nhật thông tin thất bại!');
        }
    };

    const handleChangePasswordSubmit = async (e) => {
        e.preventDefault();

        if (
            !passwordData.currentPassword ||
            !passwordData.newPassword ||
            !passwordData.confirmPassword
        ) {
            alert('Vui lòng nhập đầy đủ thông tin!');
            return;
        }

        if (passwordData.newPassword !== passwordData.confirmPassword) {
            alert('Mật khẩu xác nhận không khớp!');
            return;
        }

        if (passwordData.newPassword.length < 6) {
            alert('Mật khẩu mới phải từ 6 ký tự trở lên!');
            return;
        }

        try {
            await changePasswordApi({
                current_password: passwordData.currentPassword,
                password: passwordData.newPassword,
                password_confirmation: passwordData.confirmPassword,
            });

            alert('Đổi mật khẩu thành công!');

            setPasswordData({
                currentPassword: '',
                newPassword: '',
                confirmPassword: '',
            });
        } catch (err) {
            console.error(err.response?.data || err);
            alert(err.response?.data?.message || 'Đổi mật khẩu thất bại!');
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
            setVoucherActionMessage('Vui lòng nhập mã voucher.');
            return;
        }

        try {
            setVoucherActionMessage('Đang lưu mã giảm giá...');
            const res = await saveVoucherByCodeApi(code);

            setVoucherCode('');
            setVoucherActionMessage(
                res.data?.message
                || 'Đã lưu mã giảm giá vào tài khoản.'
            );

            await fetchMyVouchers();
        } catch (err) {
            setVoucherActionMessage(
                err.response?.data?.message
                || 'Không thể lưu mã giảm giá.'
            );
        }
    };

    if (error) return <h2 className="profile-error">{error}</h2>;
    if (!user) return <h2 className="profile-loading">Đang tải...</h2>;

    return (
        <>
            <Header />

            <div className={`profile-page ${profileMenuOpen ? 'profile-menu-open' : ''}`}>
                <button
                    type="button"
                    className={`profile-sidebar-overlay ${profileMenuOpen ? 'open' : ''}`}
                    onClick={() => setProfileMenuOpen(false)}
                    aria-label="Đóng menu tài khoản"
                    tabIndex={profileMenuOpen ? 0 : -1}
                />

                <div className="profile-mobile-nav">
                    <button
                        type="button"
                        className="profile-menu-toggle"
                        onClick={() => setProfileMenuOpen(true)}
                        aria-label="Mở menu tài khoản"
                        aria-controls="profile-navigation"
                        aria-expanded={profileMenuOpen}
                    >
                        <FaBars />
                    </button>
                    <div className="profile-mobile-title">
                        <span>Tài khoản của tôi</span>
                        <strong>{profileTabTitles[activeTab]}</strong>
                    </div>
                </div>

                <aside
                    id="profile-navigation"
                    className={`profile-sidebar ${profileMenuOpen ? 'open' : ''}`}
                    aria-label="Menu tài khoản"
                >
                    <div className="profile-sidebar-mobile-head">
                        <strong>Tài khoản của tôi</strong>
                        <button
                            type="button"
                            onClick={() => setProfileMenuOpen(false)}
                            aria-label="Đóng menu tài khoản"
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
                            <span>Thông tin tài khoản</span>
                        </li>

                        <li
                            className={activeTab === 'orders' ? 'active' : ''}
                            onClick={() => selectProfileTab('orders')}
                        >
                            <FaShoppingBag />
                            <span>Đơn hàng của tôi</span>
                        </li>

                        <li
                            className={activeTab === 'coupons' ? 'active' : ''}
                            onClick={() => selectProfileTab('coupons')}
                        >
                            <FaTicketAlt />
                            <span>Mã giảm giá của tôi</span>
                        </li>

                        <li
                            className={activeTab === 'password' ? 'active' : ''}
                            onClick={() => selectProfileTab('password')}
                        >
                            <FaLock />
                            <span>Đổi mật khẩu</span>
                        </li>
                    </ul>

                    <button
                        type="button"
                        className="sidebar-logout"
                        onClick={handleLogout}
                    >
                        <FaSignOutAlt />
                        <span>Đăng xuất</span>
                    </button>
                </aside>

                <main className="profile-content">
                    {/* ===== THÔNG TIN TÀI KHOẢN ===== */}
                    {activeTab === 'info' && (
                        <>
                            <form className="profile-card" onSubmit={handleSaveInfo}>
                                <h2>Thông tin tài khoản</h2>
                                <p className="profile-card-subtitle">
                                    Cập nhật thông tin cá nhân của bạn để nhận các ưu đãi tốt nhất từ Elly Beauty.
                                </p>

                                <div className="info-grid">
                                    <div className="form-group">
                                        <label>Họ và tên</label>
                                        <input
                                            type="text"
                                            name="name"
                                            value={formData.name}
                                            onChange={handleChangeInfo}
                                        />
                                    </div>

                                    <div className="form-group">
                                        <label>Tên đăng nhập</label>
                                        <input
                                            type="text"
                                            name="username"
                                            value={formData.username}
                                            disabled
                                        />
                                        <span className="field-hint">Tên đăng nhập không thể thay đổi</span>
                                    </div>

                                    <div className="form-group">
                                        <label>Địa chỉ Email</label>
                                        <input
                                            type="email"
                                            name="email"
                                            value={formData.email}
                                            onChange={handleChangeInfo}
                                        />
                                    </div>

                                    <div className="form-group">
                                        <label>Số điện thoại</label>
                                        <input
                                            type="text"
                                            name="phone"
                                            value={formData.phone}
                                            onChange={handleChangeInfo}
                                        />
                                    </div>

                                    <div className="form-group full-width">
                                        <label>Địa chỉ nhận hàng</label>
                                        <input
                                            type="text"
                                            name="address"
                                            value={formData.address}
                                            onChange={handleChangeInfo}
                                        />
                                    </div>

                                    <div className="form-group">
                                        <label>Giới tính</label>
                                        <div className="gender-options">
                                            <label className="radio-option">
                                                <input
                                                    type="radio"
                                                    name="gender"
                                                    value="female"
                                                    checked={formData.gender === 'female'}
                                                    onChange={handleChangeInfo}
                                                />
                                                <span>Nữ</span>
                                            </label>

                                            <label className="radio-option">
                                                <input
                                                    type="radio"
                                                    name="gender"
                                                    value="male"
                                                    checked={formData.gender === 'male'}
                                                    onChange={handleChangeInfo}
                                                />
                                                <span>Nam</span>
                                            </label>

                                            <label className="radio-option">
                                                <input
                                                    type="radio"
                                                    name="gender"
                                                    value="other"
                                                    checked={formData.gender === 'other'}
                                                    onChange={handleChangeInfo}
                                                />
                                                <span>Khác</span>
                                            </label>
                                        </div>
                                    </div>

                                    <div className="form-group">
                                        <label>Ngày sinh</label>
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
                                        Lưu thay đổi
                                    </button>
                                </div>
                            </form>

                            <div className="profile-card security-card">
                                <div className="security-info">
                                    <h4>Bảo mật tài khoản</h4>
                                    <p>Lần thay đổi mật khẩu cuối cùng là 3 tháng trước.</p>
                                </div>

                                <button
                                    type="button"
                                    className="change-password-now-btn"
                                    onClick={() => selectProfileTab('password')}
                                >
                                    <FaLock /> Đổi mật khẩu ngay
                                </button>
                            </div>
                        </>
                    )}

                    {/* ===== ĐỔI MẬT KHẨU ===== */}
                    {activeTab === 'password' && (
                        <form className="profile-card" onSubmit={handleChangePasswordSubmit}>
                            <h2>Đổi mật khẩu</h2>
                            <p className="profile-card-subtitle">
                                Để bảo mật tài khoản, vui lòng không chia sẻ mật khẩu cho người khác.
                            </p>

                            <div className="form-group full-width">
                                <label>Mật khẩu hiện tại</label>
                                <div className="password-input-wrapper">
                                    <input
                                        type={showCurrentPassword ? 'text' : 'password'}
                                        name="currentPassword"
                                        placeholder="Nhập mật khẩu hiện tại"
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
                                    <label>Mật khẩu mới</label>
                                    <div className="password-input-wrapper">
                                        <input
                                            type={showNewPassword ? 'text' : 'password'}
                                            name="newPassword"
                                            placeholder="Mật khẩu mới"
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
                                    <label>Xác nhận mật khẩu</label>
                                    <div className="password-input-wrapper">
                                        <input
                                            type={showConfirmPassword ? 'text' : 'password'}
                                            name="confirmPassword"
                                            placeholder="Nhập lại mật khẩu mới"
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
                                <h4>QUY ĐỊNH VỀ MẬT KHẨU AN TOÀN</h4>
                                <div className="password-rules-grid">
                                    <div className="rule-item">
                                        <FaCheckCircle /> <span>Ít nhất 8 ký tự</span>
                                    </div>
                                    <div className="rule-item">
                                        <FaCheckCircle /> <span>Bao gồm chữ cái và số</span>
                                    </div>
                                    <div className="rule-item">
                                        <FaCheckCircle /> <span>Chứa ký tự đặc biệt (!@#...)</span>
                                    </div>
                                    <div className="rule-item">
                                        <FaCheckCircle /> <span>Không chứa thông tin cá nhân</span>
                                    </div>
                                </div>
                            </div>

                            <div className="password-actions">
                                <button type="submit" className="update-password-btn">
                                    Cập nhật mật khẩu
                                </button>
                                <button type="button" className="cancel-btn" onClick={handleCancelPassword}>
                                    Hủy bỏ
                                </button>
                            </div>
                        </form>
                    )}

                    {/* ===== ĐƠN HÀNG CỦA TÔI ===== */}
                    {activeTab === 'orders' && (
                        <div className="profile-card order-card">
                            {!selectedOrder ? (
                                <>
                                    <h2>Đơn hàng của tôi</h2>

                                    <div className="order-tabs">
                                        <button
                                            type="button"
                                            className={orderTab === 'all' ? 'order-tab active' : 'order-tab'}
                                            onClick={() => handleOrderTabChange('all')}
                                        >
                                            Tất cả
                                        </button>

                                        <button
                                            type="button"
                                            className={orderTab === 'confirmed' ? 'order-tab active' : 'order-tab'}
                                            onClick={() => handleOrderTabChange('confirmed')}
                                        >
                                            Chờ xác nhận
                                        </button>

                                        <button
                                            type="button"
                                            className={orderTab === 'shipping' ? 'order-tab active' : 'order-tab'}
                                            onClick={() => handleOrderTabChange('shipping')}
                                        >
                                            Đang vận chuyển
                                        </button>

                                        <button
                                            type="button"
                                            className={orderTab === 'completed' ? 'order-tab active' : 'order-tab'}
                                            onClick={() => handleOrderTabChange('completed')}
                                        >
                                            Đã giao
                                        </button>

                                        <button
                                            type="button"
                                            className={orderTab === 'cancelled' ? 'order-tab active' : 'order-tab'}
                                            onClick={() => handleOrderTabChange('cancelled')}
                                        >
                                            Đã hủy
                                        </button>
                                    </div>

                                    <div className="order-content">
                                        {filteredOrders.length === 0 ? (
                                            <p className="empty-text">Bạn chưa có đơn hàng nào.</p>
                                        ) : (
                                            <>
                                                <div className="orders-table-wrapper">
                                                    <table className="orders-table">
                                                        <thead>
                                                            <tr>
                                                                <th>Mã đơn hàng</th>
                                                                <th>Ngày mua</th>
                                                                <th>Tổng tiền</th>
                                                                <th>Trạng thái</th>
                                                                <th>Thao tác</th>
                                                            </tr>
                                                        </thead>

                                                        <tbody>
                                                            {paginatedOrders.map((order) => {
                                                                const badge = getStatusBadge(order.status);
                                                                return (
                                                                    <tr key={order.raw_id || order.id}>
                                                                        <td className="order-code-cell">
                                                                            {order.id || 'Chưa có mã'}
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
                                                                                Chi tiết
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
                                                        Hiển thị {paginatedOrders.length} trên {filteredOrders.length} đơn hàng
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
                                            ← Quay lại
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
                                                            alt={item.name || 'Sản phẩm'}
                                                            onError={(e) => {
                                                                e.currentTarget.src = 'https://via.placeholder.com/80x80?text=SP';
                                                            }}
                                                        />
                                                    ) : (
                                                        <div className="order-product-placeholder">Ảnh</div>
                                                    )}

                                                    <div>
                                                        <h3>{item.name || 'Sản phẩm'}</h3>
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
                                            <span>Thành tiền:</span>
                                            <strong>{selectedOrder.total || formatCurrency(selectedOrder.total_amount)}</strong>
                                        </div>

                                        {cancelError && !showCancelDialog && (
                                            <p className="cancel-error-text" style={{ color: '#e02424' }}>{cancelError}</p>
                                        )}

                                        <div className="order-action-buttons">
                                            {selectedOrder.status === 'pending' || selectedOrder.status === 'confirmed' ? (
                                                <>
                                                    <button type="button" className="contact-btn">
                                                        Liên hệ
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="cancel-order-btn"
                                                        onClick={handleOpenCancelOrder}
                                                    >
                                                        Hủy đơn hàng
                                                    </button>
                                                </>
                                            ) : selectedOrder.status === 'shipping' || selectedOrder.status === 'delivering' ? (
                                                <>
                                                    <button type="button" className="contact-btn">
                                                        Liên hệ
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="cancel-order-btn disabled"
                                                        disabled
                                                    >
                                                        Hủy đơn hàng
                                                    </button>
                                                </>
                                            ) : (
                                                <>
                                                    <button type="button" className="review-btn">
                                                        Đánh Giá
                                                    </button>

                                                    <button type="button" className="buy-again-btn">
                                                        Mua Lại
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
                                <h3 style={{ marginTop: 0 }}>Hủy đơn hàng</h3>
                                <p>Vui lòng cho biết lý do bạn muốn hủy đơn hàng này:</p>

                                <textarea
                                    value={cancelReason}
                                    onChange={(e) => { setCancelReason(e.target.value); setCancelError(''); }}
                                    placeholder="Nhập lý do hủy đơn hàng..."
                                    rows={4}
                                    style={{ width: '100%', resize: 'vertical', padding: 8, boxSizing: 'border-box' }}
                                />

                                {cancelError && (
                                    <p style={{ color: '#e02424', marginTop: 8 }}>{cancelError}</p>
                                )}

                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 16 }}>
                                    <button type="button" className="contact-btn" onClick={handleCancelAction}>
                                        Không
                                    </button>
                                    <button type="button" className="cancel-order-btn" onClick={handleSubmitCancelOrder}>
                                        Hủy đơn hàng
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
                                    <h2>Mã giảm giá của tôi</h2>
                                    <p className="profile-card-subtitle">
                                        Lưu và quản lý các mã ưu đãi độc quyền từ Elly Beauty.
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
                                    Đang tải mã giảm giá...
                                </div>
                            )}

                            {!voucherLoading && voucherError && (
                                <div className="voucher-state-box error">
                                    {voucherError}
                                </div>
                            )}

                            {!voucherLoading && !voucherError && myVouchers.length === 0 && (
                                <div className="voucher-state-box">
                                    Bạn chưa lưu mã giảm giá nào.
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
                                                            Điều kiện
                                                        </button>

                                                        <button
                                                            type="button"
                                                            className="voucher-use-btn"
                                                            onClick={() => navigate(`/voucher/${voucher.id}/products`)}
                                                        >
                                                            DÙNG NGAY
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
// src/hooks/useTranslation.js
// Hook tiện ích để lấy text theo ngôn ngữ hiện tại

import { useCallback } from 'react';
import { useLanguage } from '../context/LanguageContext';

// ============================================================
// TẤT CẢ BẢN DỊCH TĨNH CỦA TOÀN BỘ TRANG WEB
// ============================================================
const translations = {
    vi: {
        // Header
        header: {
            search_placeholder: 'Tìm kiếm sản phẩm...',
            account: 'Tài khoản',
            cart: 'Giỏ hàng',
            product: 'Sản phẩm',
            promotions: 'Khuyến mãi',
            contact: 'Liên hệ',
            about: 'Giới thiệu',
        },
        // Home
        home: {
            skin_test: 'Kiểm tra da của bạn',
            lipstick_test: 'Test thử son mới',
            flash_sale: '⚡️ Flash sale ⚡️',
            see_all: 'Xem tất cả →',
            hot_categories: 'Danh mục hot',
            featured_brands: 'Thương hiệu nổi bật',
            buy_now: 'Mua ngay 🛒',
            days: 'Ngày',
            hours: 'Giờ',
            minutes: 'Phút',
            seconds: 'Giây',
            why_us: 'Tại sao chọn chúng tôi?',
            why_us_sub: 'Mang đến trải nghiệm mua sắm mỹ phẩm chất lượng và uy tín',
            why_authentic: 'Sản phẩm chính hãng',
            why_authentic_desc: 'Cam kết 100% mỹ phẩm chính hãng từ các thương hiệu uy tín.',
            why_ship: 'Giao hàng nhanh',
            why_ship_desc: 'Hỗ trợ giao hàng toàn quốc nhanh chóng và an toàn.',
            why_promo: 'Ưu đãi hấp dẫn',
            why_promo_desc: 'Nhiều chương trình khuyến mãi và quà tặng mỗi tuần.',
            why_support: 'Tư vấn tận tâm',
            why_support_desc: 'Đội ngũ hỗ trợ luôn sẵn sàng tư vấn sản phẩm phù hợp.',
        },
        // Voucher
        voucher: {
            condition: 'Điều kiện',
            min_order: 'Đơn hàng từ',
            expired: 'HSD:',
            save: 'Lưu mã',
            discount_percent: 'Giảm',
            discount_amount: 'Giảm',
        },
        // Footer
        footer: {
            newsletter_title: 'ĐĂNG KÝ NHẬN ƯU ĐÃI',
            newsletter_desc: 'Nhận ngay cẩm nang chăm sóc da và thông báo khuyến mãi mới nhất từ Elly Beauty.',
            newsletter_placeholder: 'Nhập email của bạn',
            newsletter_btn: 'ĐĂNG KÝ',
            newsletter_loading: 'ĐANG GỬI...',
            newsletter_success: 'Đăng ký nhận ưu đãi thành công.',
            newsletter_already: 'Email này đã đăng ký nhận ưu đãi trước đó.',
            newsletter_invalid: 'Vui lòng nhập email hợp lệ.',
            newsletter_error: 'Không thể đăng ký. Vui lòng thử lại.',
            company: 'CÔNG TY TNHH THƯƠNG MẠI ELLY BEAUTY',
            company_desc: 'Mang đến vẻ đẹp dịu thuần qua các sản phẩm mỹ phẩm chất lượng. Chăm sóc và bảo vệ làn da Việt theo cách riêng.',
            company_cert: 'Giấy chứng nhận đăng ký doanh nghiệp số 0333628823 do Sở Kế hoạch và Đầu tư TP. Hồ Chí Minh, cấp ngày 29/01/2025.',
            address: 'Trụ sở chính: 346 Bến Vân Đồn, Quận 4, TP. Hồ Chí Minh',
            hotline: 'Hotline:',
            about_us: 'Về chúng tôi',
            intro: 'Giới thiệu',
            news: 'Tin tức',
            beauty_guide: 'Cẩm nang làm đẹp',
            recruitment: 'Tuyển dụng',
            contact: 'Liên hệ',
            support: 'Hỗ trợ khách hàng',
            stores: 'Hệ thống cửa hàng',
            payments: 'Thanh toán',
            bank_qr: 'QR ngân hàng',
            follow: 'Theo dõi chúng tôi',
            copyright: 'Đã đăng ký bản quyền.',
            policy: 'Chính sách',
            payment_policy: 'Chính sách thanh toán',
            shipping_policy: 'Chính sách vận chuyển',
            return_policy: 'Chính sách đổi trả',
            privacy_policy: 'Chính sách bảo mật',
            buy_guide: 'Hướng dẫn mua hàng',
        },
        // Login
        login: {
            email: 'Email',
            password: 'Mật khẩu',
            remember: 'Ghi nhớ đăng nhập',
            forgot: 'Quên mật khẩu?',
            btn: 'Đăng nhập',
            loading: 'Đang đăng nhập...',
            no_account: 'Chưa có tài khoản?',
            register_link: 'Đăng ký',
            no_server: 'Không thể kết nối đến server!',
        },
        // Register
        register: {
            name: 'Họ và tên',
            email: 'Email',
            password: 'Mật khẩu',
            confirm_password: 'Xác nhận mật khẩu',
            btn: 'Đăng ký',
            loading: 'Đang xử lý...',
            has_account: 'Đã có tài khoản?',
            login_link: 'Đăng nhập',
            no_server: 'Không thể kết nối đến server!',
        },
    },

    en: {
        // Header
        header: {
            search_placeholder: 'Search products...',
            account: 'Account',
            cart: 'Cart',
            product: 'Products',
            promotions: 'Promotions',
            contact: 'Contact',
            about: 'About',
        },
        // Home
        home: {
            skin_test: 'Check your skin type',
            lipstick_test: 'Try on new lipstick',
            flash_sale: '⚡️ Flash sale ⚡️',
            see_all: 'See all →',
            hot_categories: 'Hot categories',
            featured_brands: 'Featured brands',
            buy_now: 'Buy now 🛒',
            days: 'Days',
            hours: 'Hours',
            minutes: 'Mins',
            seconds: 'Secs',
            why_us: 'Why choose us?',
            why_us_sub: 'Delivering a quality and trusted cosmetics shopping experience',
            why_authentic: 'Authentic products',
            why_authentic_desc: '100% genuine cosmetics from reputable brands guaranteed.',
            why_ship: 'Fast delivery',
            why_ship_desc: 'Nationwide delivery support, fast and safe.',
            why_promo: 'Great deals',
            why_promo_desc: 'Many promotions and weekly gifts available.',
            why_support: 'Dedicated support',
            why_support_desc: 'Our team is always ready to advise on the right product.',
        },
        // Voucher
        voucher: {
            condition: 'Condition',
            min_order: 'Orders from',
            expired: 'Exp:',
            save: 'Save code',
            discount_percent: 'Off',
            discount_amount: 'Off',
        },
        // Footer
        footer: {
            newsletter_title: 'SUBSCRIBE FOR OFFERS',
            newsletter_desc: 'Get skincare tips and the latest Elly Beauty promotion updates.',
            newsletter_placeholder: 'Enter your email',
            newsletter_btn: 'SUBSCRIBE',
            newsletter_loading: 'SENDING...',
            newsletter_success: 'Subscription completed successfully.',
            newsletter_already: 'This email is already subscribed.',
            newsletter_invalid: 'Please enter a valid email address.',
            newsletter_error: 'Unable to subscribe. Please try again.',
            company: 'ELLY BEAUTY TRADING CO., LTD',
            company_desc: 'Bringing gentle beauty through quality cosmetics and dedicated care for Vietnamese skin.',
            company_cert: 'Business registration certificate No. 0333628823 issued by the Department of Planning and Investment of Ho Chi Minh City, dated 29/01/2025.',
            address: 'Headquarters: 346 Ben Van Don, District 4, Ho Chi Minh City',
            hotline: 'Hotline:',
            about_us: 'About Us',
            intro: 'Introduction',
            news: 'News',
            beauty_guide: 'Beauty Guide',
            recruitment: 'Careers',
            contact: 'Contact',
            support: 'Customer Support',
            stores: 'Store System',
            payments: 'Payment',
            bank_qr: 'Bank QR',
            follow: 'Follow us',
            copyright: 'All rights reserved.',
            policy: 'Policies',
            payment_policy: 'Payment Policy',
            shipping_policy: 'Shipping Policy',
            return_policy: 'Return Policy',
            privacy_policy: 'Privacy Policy',
            buy_guide: 'Shopping Guide',
        },
        // Login
        login: {
            email: 'Email',
            password: 'Password',
            remember: 'Remember me',
            forgot: 'Forgot password?',
            btn: 'Login',
            loading: 'Logging in...',
            no_account: "Don't have an account?",
            register_link: 'Register',
            no_server: 'Cannot connect to server!',
        },
        // Register
        register: {
            name: 'Full name',
            email: 'Email',
            password: 'Password',
            confirm_password: 'Confirm password',
            btn: 'Register',
            loading: 'Processing...',
            has_account: 'Already have an account?',
            login_link: 'Login',
            no_server: 'Cannot connect to server!',
        },
    },
};

// Hook chính: useTranslation()
export function useTranslation() {
    const { language } = useLanguage();
    const t = translations[language] || translations['vi'];

    // Dùng cho các màn hình có nhiều câu riêng, tránh phải tạo hàng trăm key
    // chỉ để đổi một chuỗi tĩnh: tr('Tiếng Việt', 'English').
    const tr = useCallback(
        (viText, enText) => (language === 'en' ? enText : viText),
        [language]
    );

    return { t, language, tr };
}

export default useTranslation;
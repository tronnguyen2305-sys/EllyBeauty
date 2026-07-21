<?php
// lang/vi/messages.php

return [
    // ════ AUTH - ĐĂNG NHẬP/ĐĂNG KÝ ════
    'auth' => [
        'register_success' => 'Đăng ký thành công! Vui lòng kiểm tra email.',
        'register_failed' => 'Đăng ký thất bại!',
        'login_success' => 'Đăng nhập thành công!',
        'login_failed' => 'Đăng nhập thất bại!',
        'email_not_found' => 'Email không tồn tại trong hệ thống.',
        'password_wrong' => 'Mật khẩu không chính xác.',
        'account_inactive' => 'Tài khoản đã bị vô hiệu hóa.',
        'logout_success' => 'Đăng xuất thành công!',
        'please_login' => 'Vui lòng đăng nhập.',
        'token_invalid' => 'Token không hợp lệ.',
        'email_verified' => 'Email đã được xác minh.',
        'reset_password_sent' => 'Đã gửi liên kết đặt lại mật khẩu đến email của bạn.',
    ],

    // ════ VALIDATION - KIỂM TRA DỮ LIỆU ════
    'validation' => [
        'name_required' => 'Vui lòng nhập họ tên.',
        'email_required' => 'Vui lòng nhập email.',
        'email_invalid' => 'Email không hợp lệ.',
        'email_unique' => 'Email đã được sử dụng.',
        'password_required' => 'Vui lòng nhập mật khẩu.',
        'password_min' => 'Mật khẩu phải có ít nhất 8 ký tự.',
        'password_confirmed' => 'Xác nhận mật khẩu không khớp.',
        'phone_required' => 'Vui lòng nhập số điện thoại.',
        'address_required' => 'Vui lòng nhập địa chỉ.',
        'content_required' => 'Vui lòng nhập nội dung.',
        'title_required' => 'Vui lòng nhập tiêu đề.',
        'category_required' => 'Vui lòng chọn danh mục.',
    ],

    // ════ GENERAL - CHUNG ════
    'general' => [
        'success' => 'Thành công!',
        'failed' => 'Thất bại!',
        'error' => 'Đã xảy ra lỗi!',
        'not_found' => 'Không tìm thấy dữ liệu!',
        'server_error' => 'Lỗi server!',
        'unauthorized' => 'Bạn không có quyền truy cập.',
        'bad_request' => 'Yêu cầu không hợp lệ.',
        'not_acceptable' => 'Không chấp nhận được.',
    ],

    // ════ PAGINATION - PHÂN TRANG ════
    'pagination' => [
        'showing' => 'Hiển thị :from đến :to của :total sản phẩm',
        'previous' => 'Trước',
        'next' => 'Sau',
        'page' => 'Trang :page/:pages',
    ],

    // ════ CART - GIỎ HÀNG ════
    'cart' => [
        'added' => 'Đã thêm vào giỏ hàng!',
        'removed' => 'Đã xóa khỏi giỏ hàng!',
        'updated' => 'Đã cập nhật giỏ hàng!',
        'empty' => 'Giỏ hàng trống!',
        'total' => 'Tổng cộng',
        'subtotal' => 'Tạm tính',
        'checkout' => 'Thanh toán',
    ],

    // ════ ORDER - ĐƠN HÀNG ════
    'order' => [
        'created' => 'Đặt hàng thành công!',
        'failed' => 'Đặt hàng thất bại!',
        'cancelled' => 'Đơn hàng đã bị hủy.',
        'completed' => 'Đơn hàng đã hoàn thành.',
        'processing' => 'Đơn hàng đang xử lý.',
        'shipping' => 'Đơn hàng đang giao hàng.',
    ],

    // ════ REVIEW - ĐÁNH GIÁ ════
    'review' => [
        'created' => 'Cảm ơn bạn đã đánh giá!',
        'failed' => 'Gửi đánh giá thất bại!',
        'pending' => 'Đánh giá đang chờ duyệt.',
    ],
];
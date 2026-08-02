<?php

return [
    'frontend_url' => env('FRONTEND_URL', 'http://localhost:5173'),

    'bank' => [
        // Mã BIN hoặc mã ngân hàng VietQR, ví dụ: MB, VCB, ACB, 970422...
        'id' => env('BANK_ID', ''),
        'name' => env('BANK_NAME', ''),
        'account_no' => env('BANK_ACCOUNT_NO', ''),
        'account_name' => env('BANK_ACCOUNT_NAME', ''),
        'qr_template' => env('BANK_QR_TEMPLATE', 'compact2'),
        'expire_minutes' => (int) env('BANK_PAYMENT_EXPIRE_MINUTES', env('BANK_QR_EXPIRE_MINUTES', 15)),

        // Secret do bạn tự tạo để bảo vệ endpoint webhook ngân hàng.
        'webhook_secret' => env('BANK_WEBHOOK_SECRET', ''),
    ],

    'vnpay' => [
        'pay_url' => env(
            'VNPAY_PAY_URL',
            'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html'
        ),
        'tmn_code' => env('VNPAY_TMN_CODE', ''),
        'hash_secret' => env('VNPAY_HASH_SECRET', ''),
        'return_url' => env(
            'VNPAY_RETURN_URL',
            'http://127.0.0.1:8000/api/payments/vnpay/return'
        ),
        'expire_minutes' => (int) env('VNPAY_EXPIRE_MINUTES', 15),

        // Để trống: khách tự chọn trên VNPAY.
        // Có thể dùng VNPAYQR, VNBANK, INTCARD hoặc mã ngân hàng được VNPAY hỗ trợ.
        // Đây là kênh/ngân hàng của người thanh toán, KHÔNG phải tài khoản thụ hưởng.
        'bank_code' => env('VNPAY_BANK_CODE', ''),
    ],
];

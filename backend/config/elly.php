<?php

return [
    'frontend_url' => env('FRONTEND_URL', 'http://127.0.0.1:5173'),

    'store' => [
        // Giá trị mặc định khớp địa chỉ đang hiển thị tại Footer.
        'address' => env(
            'STORE_ADDRESS',
            '346 Bến Vân Đồn, Phường 1, Quận 4, Thành phố Hồ Chí Minh, Việt Nam'
        ),
    ],

    'shipping' => [
        'google_maps_api_key' => env('GOOGLE_MAPS_API_KEY'),
        'base_km' => (float) env('SHIPPING_BASE_KM', 3),
        'base_fee' => (int) env('SHIPPING_BASE_FEE', 15000),
        'per_km_fee' => (int) env('SHIPPING_PER_KM_FEE', 5000),
        'maximum_fee' => (int) env('SHIPPING_MAXIMUM_FEE', 150000),
        'free_from' => (int) env('SHIPPING_FREE_FROM', 0),
    ],

    'bank' => [
        // BANK_ID là mã BIN/NAPAS, ví dụ BIDV = 970418.
        'id' => env('BANK_ID'),
        'name' => env('BANK_NAME'),
        'account_no' => env('BANK_ACCOUNT_NO'),
        'account_name' => env('BANK_ACCOUNT_NAME'),
        'qr_template' => env('BANK_QR_TEMPLATE', 'compact2'),
        'expire_minutes' => (int) env('BANK_PAYMENT_EXPIRE_MINUTES', 15),
        'webhook_secret' => env('BANK_WEBHOOK_SECRET'),
    ],

    'vnpay' => [
        'tmn_code' => env('VNPAY_TMN_CODE'),
        'hash_secret' => env('VNPAY_HASH_SECRET'),
        'pay_url' => env('VNPAY_PAY_URL', 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html'),
        'return_url' => env(
            'VNPAY_RETURN_URL',
            'http://127.0.0.1:8000/api/payments/vnpay/return'
        ),
        'expire_minutes' => (int) env('VNPAY_EXPIRE_MINUTES', 15),
    ],
];

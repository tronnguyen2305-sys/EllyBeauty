$defaultStoreAddress = '1168 Lê Văn Lương, Nhà Bè, Thành phố Hồ Chí Minh, Việt Nam';

$storeAddress = trim((string) env('STORE_ADDRESS', ''));
if ($storeAddress === '') {
    $storeAddress = $defaultStoreAddress;
}

$openRouteServiceApiKey = trim((string) env('OPENROUTESERVICE_API_KEY', ''));

$storeLongitude = trim((string) env('STORE_LONGITUDE', ''));
$storeLatitude = trim((string) env('STORE_LATITUDE', ''));

return [
    /*
    |--------------------------------------------------------------------------
    | Frontend
    |--------------------------------------------------------------------------
    */
    'frontend_url' => env(
        'FRONTEND_URL',
        'http://127.0.0.1:5173'
    ),

    /*
    | Tương thích với ShippingFeeService phiên bản cũ từng đọc key phẳng.
    | Phiên bản mới dùng elly.store.address và elly.shipping.*.
    */
    'store_address' => $storeAddress,
    'openrouteservice_api_key' => $openRouteServiceApiKey,

    /*
    |--------------------------------------------------------------------------
    | Thông tin cửa hàng
    |--------------------------------------------------------------------------
    |
    | STORE_LONGITUDE và STORE_LATITUDE nên là tọa độ tại cổng cửa hàng
    | hoặc một điểm nằm sát đường ô tô.
    |
    */
    'store' => [
        'address' => $storeAddress,

        /*
        |--------------------------------------------------------------------------
        | Không ép kiểu float tại đây
        |--------------------------------------------------------------------------
        |
        | Nếu biến môi trường đang trống, việc ép kiểu sẽ biến null thành 0.0,
        | dẫn đến tọa độ không hợp lệ.
        |
        */
        'longitude' => $storeLongitude !== '' ? $storeLongitude : null,

        'latitude' => $storeLatitude !== '' ? $storeLatitude : null,
    ],

    /*
    |--------------------------------------------------------------------------
    | Tính phí vận chuyển
    |--------------------------------------------------------------------------
    */
    'shipping' => [
        /*
        |--------------------------------------------------------------------------
        | OpenRouteService API key
        |--------------------------------------------------------------------------
        */
        'openrouteservice_api_key' => $openRouteServiceApiKey,

        /*
        |--------------------------------------------------------------------------
        | Geocoding API
        |--------------------------------------------------------------------------
        |
        | Chuyển địa chỉ văn bản thành tọa độ.
        |
        */
        'openrouteservice_geocode_url' => env(
            'OPENROUTESERVICE_GEOCODE_URL',
            'https://api.openrouteservice.org/geocode/search'
        ),

        /*
        |--------------------------------------------------------------------------
        | Directions API
        |--------------------------------------------------------------------------
        |
        | Tính quãng đường và thời gian di chuyển.
        |
        */
        'openrouteservice_directions_url' => env(
            'OPENROUTESERVICE_DIRECTIONS_URL',
            'https://api.openrouteservice.org/v2/directions'
        ),

        /*
        |--------------------------------------------------------------------------
        | Snapping API
        |--------------------------------------------------------------------------
        |
        | Ghép tọa độ Geocoding trả về vào đường ô tô gần nhất.
        |
        */
        'openrouteservice_snap_url' => env(
            'OPENROUTESERVICE_SNAP_URL',
            'https://api.openrouteservice.org/v2/snap'
        ),

        /*
        |--------------------------------------------------------------------------
        | Bán kính tìm đường gần nhất
        |--------------------------------------------------------------------------
        |
        | Đơn vị: mét.
        | Ví dụ 1500 nghĩa là tìm đường trong phạm vi tối đa 1,5 km.
        |
        */
        'openrouteservice_snap_radius' => max(
            100,
            (int) env(
                'OPENROUTESERVICE_SNAP_RADIUS',
                1500
            )
        ),

        /*
        |--------------------------------------------------------------------------
        | Phương tiện tính tuyến đường
        |--------------------------------------------------------------------------
        */
        'openrouteservice_profile' => env(
            'OPENROUTESERVICE_PROFILE',
            'driving-car'
        ),

        /*
        |--------------------------------------------------------------------------
        | Quốc gia giới hạn kết quả Geocoding
        |--------------------------------------------------------------------------
        */
        'openrouteservice_country' => env(
            'OPENROUTESERVICE_COUNTRY',
            'VN'
        ),

        /*
        |--------------------------------------------------------------------------
        | Công thức tính phí vận chuyển
        |--------------------------------------------------------------------------
        |
        | Trong base_km đầu tiên, hệ thống áp dụng base_fee.
        | Mỗi km vượt quá base_km sẽ cộng thêm per_km_fee.
        |
        */
        'base_km' => max(
            0,
            (float) env(
                'SHIPPING_BASE_KM',
                3
            )
        ),

        'base_fee' => max(
            0,
            (int) env(
                'SHIPPING_BASE_FEE',
                15000
            )
        ),

        'per_km_fee' => max(
            0,
            (int) env(
                'SHIPPING_PER_KM_FEE',
                5000
            )
        ),

        'maximum_fee' => max(
            0,
            (int) env(
                'SHIPPING_MAXIMUM_FEE',
                150000
            )
        ),

        /*
        |--------------------------------------------------------------------------
        | Miễn phí vận chuyển
        |--------------------------------------------------------------------------
        |
        | Đặt bằng 0 nếu không áp dụng miễn phí vận chuyển.
        | Ví dụ 500000 nghĩa là đơn từ 500.000 đồng được miễn phí.
        |
        */
        'free_from' => max(
            0,
            (int) env(
                'SHIPPING_FREE_FROM',
                0
            )
        ),
    ],

    /*
    |--------------------------------------------------------------------------
    | Thanh toán chuyển khoản ngân hàng/VietQR
    |--------------------------------------------------------------------------
    */
    'bank' => [
        /*
        |--------------------------------------------------------------------------
        | Mã BIN/NAPAS của ngân hàng
        |--------------------------------------------------------------------------
        |
        | Ví dụ:
        | BIDV: 970418
        | MB Bank: 970422
        |
        */
        'id' => env(
            'BANK_ID'
        ),

        'name' => env(
            'BANK_NAME'
        ),

        'account_no' => env(
            'BANK_ACCOUNT_NO'
        ),

        'account_name' => env(
            'BANK_ACCOUNT_NAME'
        ),

        'qr_template' => env(
            'BANK_QR_TEMPLATE',
            'compact2'
        ),

        'expire_minutes' => max(
            1,
            (int) env(
                'BANK_PAYMENT_EXPIRE_MINUTES',
                15
            )
        ),

        'webhook_secret' => env(
            'BANK_WEBHOOK_SECRET'
        ),
    ],

    /*
    |--------------------------------------------------------------------------
    | Thanh toán VNPAY
    |--------------------------------------------------------------------------
    */
    'vnpay' => [
        'tmn_code' => env(
            'VNPAY_TMN_CODE'
        ),

        'hash_secret' => env(
            'VNPAY_HASH_SECRET'
        ),

        'pay_url' => env(
            'VNPAY_PAY_URL',
            'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html'
        ),

        'return_url' => env(
            'VNPAY_RETURN_URL',
            'https://ellybeauty-api.onrender.com/api/payments/vnpay/return'
        ),

        'expire_minutes' => max(
            1,
            (int) env(
                'VNPAY_EXPIRE_MINUTES',
                15
            )
        ),
    ],
];
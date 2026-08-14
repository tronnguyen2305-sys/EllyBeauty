<?php

$defaultOrigins = [
    'https://ellybeauty.io.vn',
    'https://www.ellybeauty.io.vn',
    'https://ellybeauty-frontend.onrender.com',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
];

$environmentOrigins = array_filter(array_map(
    static fn (string $origin): string => rtrim(trim($origin), '/'),
    explode(',', (string) env('CORS_ALLOWED_ORIGINS', ''))
));

return [
    'paths' => [
        'api/*',
        'sanctum/csrf-cookie',
    ],

    'allowed_methods' => ['*'],

    'allowed_origins' => array_values(array_unique([
        ...$defaultOrigins,
        ...$environmentOrigins,
    ])),

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    // Project đang xác thực bằng Bearer token, không dùng cookie cross-site.
    'supports_credentials' => false,
];

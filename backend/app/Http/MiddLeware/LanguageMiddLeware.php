<?php
// app/Http/Middleware/LanguageMiddleware.php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;
use Symfony\Component\HttpFoundation\Response;

class LanguageMiddleware
{
    /**
     * Xử lý ngôn ngữ cho mỗi request
     */
    public function handle(Request $request, Closure $next): Response
    {
        // 1️⃣ Lấy ngôn ngữ từ header (ưu tiên)
        $lang = $request->header('Accept-Language');

        // 2️⃣ Nếu không có header, thử lấy từ query string
        if (!$lang) {
            $lang = $request->query('lang');
        }

        // 3️⃣ Nếu không có query, thử lấy từ session
        if (!$lang) {
            $lang = $request->session()->get('locale');
        }

        // 4️⃣ Danh sách ngôn ngữ hỗ trợ
        $supportedLangs = ['vi', 'en'];

        // 5️⃣ Kiểm tra ngôn ngữ có hợp lệ không
        if (!$lang || !in_array($lang, $supportedLangs)) {
            $lang = 'vi'; // Mặc định tiếng Việt
        }

        // 6️⃣ Đặt ngôn ngữ cho ứng dụng
        App::setLocale($lang);

        // 7️⃣ Tiếp tục xử lý request
        return $next($request);
    }
}
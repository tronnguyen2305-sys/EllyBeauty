<?php

namespace App\Providers;

use Illuminate\Support\Facades\App;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        /*
        |--------------------------------------------------------------------------
        | Ngôn ngữ mặc định
        |--------------------------------------------------------------------------
        |
        | Lấy ngôn ngữ từ APP_LOCALE trong file .env hoặc Render Environment.
        | Nếu chưa khai báo thì mặc định sử dụng tiếng Việt.
        |
        */
        App::setLocale(config('app.locale', 'vi'));

        /*
        |--------------------------------------------------------------------------
        | Bắt buộc sử dụng HTTPS khi chạy production
        |--------------------------------------------------------------------------
        |
        | Render xử lý chứng chỉ HTTPS ở proxy phía trước. Thiết lập này giúp
        | Laravel tạo URL ảnh, route và callback bằng https:// thay vì http://.
        |
        */
        if ($this->app->environment('production')) {
            URL::forceScheme('https');
        }
    }
}
<?php
// app/Providers/AppServiceProvider.php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Facades\App;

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
        // ✅ Đặt ngôn ngữ mặc định là tiếng Việt
        // Nếu chưa có ngôn ngữ nào được đặt
        if (!App::getLocale()) {
            App::setLocale('vi');
        }
    }
}
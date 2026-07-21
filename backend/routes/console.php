<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Tự đóng QR/VNPAY hết hạn và hoàn tồn kho ngay cả khi khách đã đóng trình duyệt.
Schedule::command('payments:expire')->everyMinute()->withoutOverlapping();

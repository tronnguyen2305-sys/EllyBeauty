<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class ProductImage extends Model
{
    protected $table = 'product_images';

    protected $fillable = [
        'product_id',
        'image_url',
        'image',
        'is_main',
    ];

    protected $casts = [
        'is_main' => 'boolean',
    ];


    public function getImageUrlAttribute($value): ?string
    {
        return $this->resolveImageUrl($value);
    }

    /** Hỗ trợ database cũ dùng cột `image` thay cho `image_url`. */
    public function getImageAttribute($value): ?string
    {
        return $this->resolveImageUrl($value);
    }

    private function resolveImageUrl($value): ?string
    {
        if ($value === null || trim((string) $value) === '') {
            return null;
        }

        $value = trim((string) $value);

        // Giữ nguyên URL tuyệt đối, data URL hoặc blob URL.
        if (Str::startsWith($value, ['http://', 'https://', 'data:', 'blob:'])) {
            return $value;
        }

        // Chuẩn hóa các kiểu đường dẫn cũ thường gặp.
        $value = str_replace('\\', '/', $value);
        $value = preg_replace('#^(?:\./)+#', '', $value);
        $value = preg_replace('#^public/#', '', $value);
        $value = ltrim($value, '/');

        return rtrim((string) config('app.url'), '/') . '/' . ltrim($value, '/');
    }

    public function product()
    {
        return $this->belongsTo(Product::class, 'product_id');
    }
}

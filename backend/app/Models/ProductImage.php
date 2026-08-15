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

        // data URL / blob URL giữ nguyên.
        if (Str::startsWith($value, ['data:', 'blob:'])) {
            return $value;
        }

        // Nếu là URL tuyệt đối.
        if (Str::startsWith($value, ['http://', 'https://'])) {
            $host = parse_url($value, PHP_URL_HOST);

            // URL localhost cũ:
            // http://127.0.0.1:8000/uploads/... -> /uploads/...
            if (in_array($host, ['127.0.0.1', 'localhost'], true)) {
                $value = parse_url($value, PHP_URL_PATH) ?? '';
            } else {
                // Pinterest, Cloudinary, domain ngoài... giữ nguyên.
                return $value;
            }
        }

        // Chuẩn hóa đường dẫn tương đối.
        $value = str_replace('\\', '/', $value);
        $value = preg_replace('#^(?:\./)+#', '', $value);
        $value = preg_replace('#^public/#', '', $value);
        $value = ltrim($value, '/');

        return rtrim((string) config('app.url'), '/') . '/' . $value;
    }

    public function product()
    {
        return $this->belongsTo(Product::class, 'product_id');
    }
}

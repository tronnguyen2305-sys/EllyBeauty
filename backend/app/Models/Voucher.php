<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class Voucher extends Model
{
    protected $table = 'vouchers';

    protected $fillable = [
        'code',
        'discount_type',
        'discount_value',
        'min_order_value',
        'max_discount_value',
        'quantity',
        'used_count',
        'start_date',
        'expired_at',
        'description',
        'status',
        'is_active',
        'brand_id',
        'category_id',
        'user_id',
        'is_free_shipping',
        'max_use_per_user',
    ];

    protected $casts = [
        'discount_value' => 'float',
        'min_order_value' => 'float',
        'max_discount_value' => 'float',
        'quantity' => 'integer',
        'used_count' => 'integer',
        'is_active' => 'boolean',
        'start_date' => 'datetime',
        'expired_at' => 'datetime',
    ];


    /**
     * Các sản phẩm được áp dụng voucher thông qua bảng voucher_products.
     */
    public function products()
    {
        return $this->belongsToMany(
            Product::class,
            'voucher_products',
            'voucher_id',
            'product_id'
        )->withTimestamps();
    }

    /**
     * Các bản ghi voucher đã được người dùng lưu.
     */
    public function userVouchers()
    {
        return $this->hasMany(UserVoucher::class, 'voucher_id');
    }

    /**
     * Các phương thức thanh toán được phép dùng voucher.
     */
    public function paymentMethods()
    {
        return $this->belongsToMany(
            PaymentMethod::class,
            'voucher_payment_methods',
            'voucher_id',
            'payment_method_id'
        );
    }

    private static function money($value): string
    {
        return number_format((float) $value, 0, ',', '.') . 'đ';
    }

    private static function number($value): string
    {
        return number_format((float) $value, 0, ',', '.');
    }

    private static function dateVN($value): string
    {
        if (!$value) return '—';
        return Carbon::parse($value)->format('d/m/Y');
    }

    private static function dateInput($value): string
    {
        if (!$value) return '';
        return Carbon::parse($value)->format('Y-m-d\TH:i');
    }

    private static function isEnabledFlag($value, bool $default = true): bool
    {
        if ($value === null || $value === '') {
            return $default;
        }

        if (is_bool($value)) {
            return $value;
        }

        if (is_numeric($value)) {
            return (int) $value === 1;
        }

        $normalized = mb_strtolower(trim((string) $value));

        if (in_array($normalized, ['0', 'false', 'inactive', 'disabled', 'không hoạt động', 'tạm ngưng'], true)) {
            return false;
        }

        if (in_array($normalized, ['1', 'true', 'active', 'enabled', 'hoạt động', 'đang áp dụng'], true)) {
            return true;
        }

        return $default;
    }

    public static function formatVoucher($v): array
    {
        $now = now();
        $discountType = $v->discount_type ?? 'fixed';
        $discountValue = (float) ($v->discount_value ?? 0);
        $minOrder = (float) ($v->min_order_value ?? 0);
        $maxDiscount = $v->max_discount_value ?? null;
        $quantity = (int) ($v->quantity ?? 0);
        $usedCount = (int) ($v->used_count ?? 0);

        // status và is_active trong database đều là cờ bật/tắt.
        // Không dùng trạng thái theo ngày để ghi ngược vào hai cột này.
        $enabledByStatus = self::isEnabledFlag($v->status ?? null, true);
        $enabledByActive = self::isEnabledFlag($v->is_active ?? null, true);
        $configuredActive = $enabledByStatus && $enabledByActive;

        if (! $configuredActive) {
            $status = 'disabled';
        } elseif (! empty($v->expired_at) && Carbon::parse($v->expired_at)->lt($now)) {
            $status = 'expired';
        } elseif (! empty($v->start_date) && Carbon::parse($v->start_date)->gt($now)) {
            $status = 'upcoming';
        } elseif ($quantity > 0 && $usedCount >= $quantity) {
            $status = 'exhausted';
        } else {
            $status = 'active';
        }

        return [
            'id' => $v->id,
            'code' => $v->code,
            'discount_type' => $discountType,
            'discount_value' => $discountValue,
            'min_order_value' => $minOrder,
            'max_discount_value' => $maxDiscount === null ? '' : (float) $maxDiscount,
            'quantity' => $quantity,
            'used_count' => $usedCount,
            'start_input' => self::dateInput($v->start_date ?? null),
            'expire_input' => self::dateInput($v->expired_at ?? null),
            'start_date' => self::dateInput($v->start_date ?? null),
            'expired_at' => self::dateInput($v->expired_at ?? null),
            'description' => $v->description ?? null,
            'active_flag' => $configuredActive,
            'configured_active' => $configuredActive,
            'is_active' => $configuredActive,
            'type' => $discountType === 'percent' ? 'Giảm %' : 'Giảm số tiền',
            'value' => $discountType === 'percent'
    ? rtrim(
        rtrim(
            number_format($discountValue, 2, '.', ''),
            '0'
        ),
        '.'
    ) . '%'
    : self::money($discountValue),
            'condition' => $minOrder > 0 ? 'Đơn từ ' . self::money($minOrder) : 'Không giới hạn',
            'usage' => self::number($usedCount) . ' / ' . ($quantity > 0 ? self::number($quantity) : '—'),
            'expire' => self::dateVN($v->expired_at ?? null),
            'status' => $status,
            'brand_id' => $v->brand_id ?? null,
            'category_id' => $v->category_id ?? null,
            'is_free_shipping' => (bool) ($v->is_free_shipping ?? false),
            'max_use_per_user' => (int) ($v->max_use_per_user ?? 1),
            'products_count' => (int) ($v->products_count ?? 0),
            'remaining_quantity' => $quantity > 0
                ? max(0, $quantity - $usedCount)
                : null,
        ];
    }

    // Entity method trong sơ đồ XemMaGiamGia
    public static function getAllVoucher()
    {
        return DB::table('vouchers')
            ->orderByDesc('id')
            ->get()
            ->map(fn ($v) => self::formatVoucher($v))
            ->values();
    }

    // Entity method trong sơ đồ XemMaGiamGia
    public static function getVoucherById($voucherId): ?array
    {
        $voucher = DB::table('vouchers')->where('id', $voucherId)->first();
        return $voucher ? self::formatVoucher($voucher) : null;
    }

    // Entity method trong sơ đồ CậpNhậtMaGiamGia
    public static function findById($voucherId)
    {
        return DB::table('vouchers')->where('id', $voucherId)->first();
    }

    // Entity method trong sơ đồ TìmKiếmMaGiamGia
    public static function findByName($keyword)
    {
        return DB::table('vouchers')
            ->where('code', 'LIKE', "%{$keyword}%")
            ->orWhere('description', 'LIKE', "%{$keyword}%")
            ->orderByDesc('id')
            ->get()
            ->map(fn ($v) => self::formatVoucher($v))
            ->values();
    }

    // Entity method trong sơ đồ ThêmMaGiamGia
    public static function checkDuplicateCode($code, $ignoreId = null): bool
    {
        $query = DB::table('vouchers')->whereRaw('UPPER(code) = ?', [strtoupper(trim($code))]);
        if ($ignoreId) {
            $query->where('id', '<>', $ignoreId);
        }
        return $query->exists();
    }

    // Entity method tương ứng save(voucherData)
    public static function saveVoucher(array $voucherData): int
    {
        $payload = self::preparePayload($voucherData);
        $payload['used_count'] = 0;
        $payload['created_at'] = now();
        $payload['updated_at'] = now();

        return DB::table('vouchers')->insertGetId($payload);
    }

    // Entity method trong sơ đồ CậpNhậtMaGiamGia
    public static function updateVoucher($voucherId, array $voucherData): bool
    {
        $payload = self::preparePayload($voucherData, true);
        $payload['updated_at'] = now();

        return DB::table('vouchers')->where('id', $voucherId)->update($payload) >= 0;
    }

    private static function preparePayload(array $data, bool $partial = false): array
    {
        $payload = [];
        $columns = Schema::getColumnListing('vouchers');
        $has = fn ($column) => in_array($column, $columns, true);

        $map = [
            'code',
            'discount_type',
            'discount_value',
            'min_order_value',
            'max_discount_value',
            'quantity',
            'description',
        ];

        foreach ($map as $field) {
            if (array_key_exists($field, $data) && $has($field)) {
                $payload[$field] = $field === 'code' ? strtoupper(trim((string) $data[$field])) : $data[$field];
            } elseif (!$partial && $has($field)) {
                if ($field === 'code') $payload[$field] = strtoupper(trim((string) ($data[$field] ?? '')));
                if ($field === 'discount_type') $payload[$field] = $data[$field] ?? 'fixed';
                if ($field === 'discount_value') $payload[$field] = $data[$field] ?? 0;
                if ($field === 'min_order_value') $payload[$field] = $data[$field] ?? 0;
                if ($field === 'quantity') $payload[$field] = $data[$field] ?? 1;
            }
        }

        if (array_key_exists('start_date', $data) && $has('start_date')) {
            $payload['start_date'] = Carbon::parse($data['start_date']);
        }
        if (array_key_exists('expired_at', $data) && $has('expired_at')) {
            $payload['expired_at'] = Carbon::parse($data['expired_at']);
        }

        if (array_key_exists('is_active', $data)) {
            if ($has('status')) $payload['status'] = $data['is_active'] ? 1 : 0;
            if ($has('is_active')) $payload['is_active'] = $data['is_active'] ? 1 : 0;
        } elseif (!$partial) {
            if ($has('status')) $payload['status'] = 1;
            if ($has('is_active')) $payload['is_active'] = 1;
        }

        return $payload;
    }

    // Entity method trong sơ đồ XoaMaGiamGia
    public static function checkVoucherUsedInOrders($voucherId): bool
    {
        $voucher = DB::table('vouchers')->where('id', $voucherId)->first();
        if (!$voucher) return false;

        if (Schema::hasTable('orders')) {
            if (Schema::hasColumn('orders', 'voucher_id') && DB::table('orders')->where('voucher_id', $voucherId)->exists()) return true;
            if (Schema::hasColumn('orders', 'voucher_code') && DB::table('orders')->where('voucher_code', $voucher->code)->exists()) return true;
            if (Schema::hasColumn('orders', 'coupon_code') && DB::table('orders')->where('coupon_code', $voucher->code)->exists()) return true;
        }

        return (int) ($voucher->used_count ?? 0) > 0;
    }

    // Entity method trong sơ đồ XoaMaGiamGia
    public static function setStatus($voucherId, string $status): bool
    {
        $inactive = str_contains(mb_strtolower($status), 'không') || str_contains(strtolower($status), 'disabled');
        $update = ['updated_at' => now()];
        if (Schema::hasColumn('vouchers', 'status')) $update['status'] = $inactive ? 0 : 1;
        if (Schema::hasColumn('vouchers', 'is_active')) $update['is_active'] = $inactive ? 0 : 1;

        return DB::table('vouchers')->where('id', $voucherId)->update($update) >= 0;
    }

    // Entity method trong sơ đồ XoaMaGiamGia
    public static function deleteVoucher($voucherId): bool
    {
        if (Schema::hasTable('voucher_payment_methods')) DB::table('voucher_payment_methods')->where('voucher_id', $voucherId)->delete();
        if (Schema::hasTable('voucher_products')) DB::table('voucher_products')->where('voucher_id', $voucherId)->delete();
        if (Schema::hasTable('user_vouchers')) DB::table('user_vouchers')->where('voucher_id', $voucherId)->delete();

        return DB::table('vouchers')->where('id', $voucherId)->delete() > 0;
    }
}

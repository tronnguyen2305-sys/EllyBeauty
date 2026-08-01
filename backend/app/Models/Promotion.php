<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class Promotion extends Model
{
    protected $table = 'promotions';

    public $timestamps = false;

    protected $fillable = [
        'name',
        'discount_type',
        'discount_value',
        'start_date',
        'end_date',
        'apply_scope',
        'status',
    ];

    /**
     * Entity Promotion
     * getAllPromotion()
     */
    public static function getAllPromotion(): Collection
    {
        return DB::table('promotions as p')
            ->select(self::selectPromotionColumns())
            ->orderByDesc('p.id')
            ->get()
            ->map(fn ($promotion) => self::formatPromotion($promotion));
    }

    /**
     * Entity Promotion
     * getPromotionById(promotionId)
     */
    public static function getPromotionById(int $promotionId): ?array
    {
        $promotion = DB::table('promotions as p')
            ->select(self::selectPromotionColumns())
            ->where('p.id', $promotionId)
            ->first();

        if (!$promotion) {
            return null;
        }

        $formatted = self::formatPromotion($promotion);
        $appliedProductIds = self::getAppliedProductIds($promotionId);
        $scopeIds = self::getAppliedScopeIds(
            $formatted['apply_scope'],
            $appliedProductIds
        );

        // scopeIds/selectedIds dùng để nạp đúng checkbox khi Admin sửa.
        // applied_products luôn chứa ID sản phẩm thực tế được gắn khuyến mãi.
        $formatted['selectedIds'] = $scopeIds;
        $formatted['scopeIds'] = $scopeIds;
        $formatted['applied_products'] = $appliedProductIds;
        $formatted['applied_count'] = count($appliedProductIds);

        return $formatted;
    }

    /**
     * Entity Promotion
     * findById(promotionId)
     */
    public static function findById(int $promotionId): ?array
    {
        return self::getPromotionById($promotionId);
    }

    /**
     * Entity Promotion
     * findByName(keyword)
     */
    public static function findByName(string $keyword): Collection
    {
        $keyword = trim($keyword);

        if ($keyword === '') {
            return collect();
        }

        return DB::table('promotions as p')
            ->select(self::selectPromotionColumns())
            ->where('p.name', 'LIKE', "%{$keyword}%")
            ->orderByDesc('p.id')
            ->get()
            ->map(fn ($promotion) => self::formatPromotion($promotion));
    }

    /**
     * Entity Promotion
     * insertPromotion(promotionData)
     */
    public static function insertPromotion(array $promotionData): int
    {
        $insert = [
            'name' => $promotionData['name'],
            'discount_value' => $promotionData['discount_value'],
            'start_date' => Carbon::parse($promotionData['start_date']),
            'end_date' => Carbon::parse($promotionData['end_date']),
        ];

        if (self::hasPromotionColumn('discount_type')) {
            $insert['discount_type'] = self::normalizeDiscountType($promotionData['discount_type'] ?? 'amount');
        }

        if (self::hasPromotionColumn('apply_scope')) {
            $insert['apply_scope'] = self::normalizeScopeType($promotionData['apply_scope'] ?? 'product');
        }

        if (self::hasPromotionColumn('status')) {
            $insert['status'] = self::normalizeStatus($promotionData['status'] ?? 'active');
        }

        if (self::hasPromotionColumn('created_at')) {
            $insert['created_at'] = now();
        }

        if (self::hasPromotionColumn('updated_at')) {
            $insert['updated_at'] = now();
        }

        return (int) DB::table('promotions')->insertGetId($insert);
    }

    /**
     * Entity Promotion
     * savePromotion(promotionData)
     */
    public static function savePromotion(array $promotionData): ?array
    {
        $promotionId = self::insertPromotion($promotionData);

        self::applyPromotionToScope(
            $promotionId,
            $promotionData['apply_scope'] ?? 'product',
            $promotionData['scope_ids'] ?? []
        );

        return self::getPromotionById($promotionId);
    }

    /**
     * Entity Promotion
     * updatePromotion(promotionId, name, discountType, discountValue, startDate, endDate, applyScope, status)
     */
    public static function updatePromotion(
        int $promotionId,
        string $name,
        string $discountType,
        float $discountValue,
        string $startDate,
        string $endDate,
        string $applyScope = 'product',
        string $status = 'active'
    ): ?array {
        $update = [
            'name' => trim($name),
            'discount_value' => $discountValue,
            'start_date' => Carbon::parse($startDate),
            'end_date' => Carbon::parse($endDate),
        ];

        if (self::hasPromotionColumn('discount_type')) {
            $update['discount_type'] = self::normalizeDiscountType($discountType);
        }

        if (self::hasPromotionColumn('apply_scope')) {
            $update['apply_scope'] = self::normalizeScopeType($applyScope);
        }

        if (self::hasPromotionColumn('status')) {
            $update['status'] = self::normalizeStatus($status);
        }

        if (self::hasPromotionColumn('updated_at')) {
            $update['updated_at'] = now();
        }

        DB::table('promotions')->where('id', $promotionId)->update($update);

        return self::getPromotionById($promotionId);
    }

    /**
     * Entity Promotion
     * removePromotionFromProducts(promotionId)
     */
    public static function removePromotionFromProducts(int $promotionId): bool
    {
        if (!Schema::hasTable('promotion_products')) {
            return true;
        }

        DB::table('promotion_products')->where('promotion_id', $promotionId)->delete();

        return true;
    }

    /**
     * Entity Promotion
     * deletePromotion(promotionId)
     */
    public static function deletePromotion(int $promotionId): bool
    {
        return DB::table('promotions')->where('id', $promotionId)->delete() > 0;
    }

    /**
     * Entity Promotion
     * restoreOriginalPrices(promotionId)
     * Hệ thống hiện tại không ghi đè giá gốc trong bảng products, nên method này giữ dạng no-op để đúng sơ đồ.
     */
    public static function restoreOriginalPrices(int $promotionId): bool
    {
        return true;
    }

    /**
     * Alias theo trường hợp sơ đồ/văn bản bị gõ thiếu chữ "g".
     */
    public static function restoreOrinalPrices(int $promotionId): bool
    {
        return self::restoreOriginalPrices($promotionId);
    }

    /**
     * Entity Promotion
     * applyPromotionToScope(promotionId, scopeType, scope...)
     */
    public static function applyPromotionToScope(int $promotionId, string $scopeType, array $scopeIds = []): int
    {
        if (!Schema::hasTable('promotion_products')) {
            return 0;
        }

        $scopeType = self::normalizeScopeType($scopeType);
        $productIds = self::resolveProductIdsByScope($scopeType, $scopeIds);

        DB::table('promotion_products')->where('promotion_id', $promotionId)->delete();

        if (empty($productIds)) {
            return 0;
        }

        $hasCreatedAt = Schema::hasColumn('promotion_products', 'created_at');
        $hasUpdatedAt = Schema::hasColumn('promotion_products', 'updated_at');

        $rows = collect($productIds)
            ->unique()
            ->map(function ($productId) use ($promotionId, $hasCreatedAt, $hasUpdatedAt) {
                $row = [
                    'promotion_id' => $promotionId,
                    'product_id' => (int) $productId,
                ];

                if ($hasCreatedAt) {
                    $row['created_at'] = now();
                }

                if ($hasUpdatedAt) {
                    $row['updated_at'] = now();
                }

                return $row;
            })
            ->values()
            ->all();

        foreach (array_chunk($rows, 500) as $chunk) {
            DB::table('promotion_products')->insert($chunk);
        }

        return count($rows);
    }

    /**
     * Entity SanPham theo sơ đồ thêm khuyến mãi
     * getAllProducts()
     */
    public static function getAllProducts(): Collection
    {
        if (!Schema::hasTable('products')) {
            return collect();
        }

        $selects = ['id', 'name'];
        $selects[] = Schema::hasColumn('products', 'price') ? 'price' : DB::raw('0 as price');
        $selects[] = Schema::hasColumn('products', 'category_id') ? 'category_id' : DB::raw('NULL as category_id');
        $selects[] = Schema::hasColumn('products', 'brand_id') ? 'brand_id' : DB::raw('NULL as brand_id');
        $selects[] = Schema::hasColumn('products', 'is_active') ? 'is_active' : DB::raw('1 as is_active');

        return DB::table('products')
            ->select($selects)
            ->orderByDesc('id')
            ->get()
            ->map(fn ($product) => [
                'id' => (int) $product->id,
                'name' => $product->name,
                'price' => (float) ($product->price ?? 0),
                'category_id' => $product->category_id ?? null,
                'brand_id' => $product->brand_id ?? null,
                'is_active' => (int) ($product->is_active ?? 1),
            ]);
    }

    /**
     * Entity DanhMuc theo sơ đồ thêm khuyến mãi
     * getAllCatergories()
     */
    public static function getAllCatergories(): Collection
    {
        if (!Schema::hasTable('categories')) {
            return collect();
        }

        $selects = ['id', 'name'];
        $selects[] = Schema::hasColumn('categories', 'parent_id') ? 'parent_id' : DB::raw('NULL as parent_id');
        $selects[] = Schema::hasColumn('categories', 'status') ? 'status' : DB::raw("'active' as status");

        return DB::table('categories')
            ->select($selects)
            ->orderByDesc('id')
            ->get()
            ->map(fn ($category) => [
                'id' => (int) $category->id,
                'name' => $category->name,
                'parent_id' => $category->parent_id ?? null,
                'status' => $category->status ?? 'active',
            ]);
    }

    /**
     * Alias sửa chính tả, vẫn giữ method getAllCatergories() đúng sơ đồ.
     */
    public static function getAllCategories(): Collection
    {
        return self::getAllCatergories();
    }

    /**
     * Entity ThuongHieu theo sơ đồ thêm khuyến mãi
     * getAllBrands()
     */
    public static function getAllBrands(): Collection
    {
        if (!Schema::hasTable('brands')) {
            return collect();
        }

        $selects = ['id', 'name'];
        $selects[] = Schema::hasColumn('brands', 'image') ? 'image' : DB::raw("'' as image");
        $selects[] = Schema::hasColumn('brands', 'status') ? 'status' : DB::raw("'active' as status");

        return DB::table('brands')
            ->select($selects)
            ->orderByDesc('id')
            ->get()
            ->map(fn ($brand) => [
                'id' => (int) $brand->id,
                'name' => $brand->name,
                'image' => $brand->image ?? '',
                'status' => $brand->status ?? 'active',
            ]);
    }

    /**
     * Alias nếu sơ đồ ghi rút gọn getAllBrds().
     */
    public static function getAllBrds(): Collection
    {
        return self::getAllBrands();
    }

    private static function getAppliedProductIds(int $promotionId): array
    {
        if (!Schema::hasTable('promotion_products')) {
            return [];
        }

        return DB::table('promotion_products')
            ->where('promotion_id', $promotionId)
            ->pluck('product_id')
            ->map(fn ($id) => (int) $id)
            ->unique()
            ->values()
            ->all();
    }

    /**
     * Chuyển danh sách sản phẩm đã gắn thành đúng ID phạm vi để form sửa
     * có thể chọn lại sản phẩm/danh mục/thương hiệu ban đầu.
     */
    private static function getAppliedScopeIds(string $scopeType, array $productIds): array
    {
        $scopeType = self::normalizeScopeType($scopeType);

        if ($scopeType === 'all' || empty($productIds) || !Schema::hasTable('products')) {
            return [];
        }

        if ($scopeType === 'product') {
            return collect($productIds)
                ->map(fn ($id) => (int) $id)
                ->filter(fn ($id) => $id > 0)
                ->unique()
                ->values()
                ->all();
        }

        $column = $scopeType === 'category' ? 'category_id' : 'brand_id';

        if (!Schema::hasColumn('products', $column)) {
            return [];
        }

        return DB::table('products')
            ->whereIn('id', $productIds)
            ->whereNotNull($column)
            ->pluck($column)
            ->map(fn ($id) => (int) $id)
            ->filter(fn ($id) => $id > 0)
            ->unique()
            ->values()
            ->all();
    }

    private static function resolveProductIdsByScope(string $scopeType, array $scopeIds): array
    {
        if (!Schema::hasTable('products')) {
            return [];
        }

        $query = DB::table('products')->select('id');

        if (Schema::hasColumn('products', 'is_active')) {
            $query->where('is_active', true);
        }

        if ($scopeType === 'product') {
            $query->whereIn('id', $scopeIds);
        } elseif ($scopeType === 'category') {
            if (!Schema::hasColumn('products', 'category_id')) {
                return [];
            }
            $query->whereIn('category_id', $scopeIds);
        } elseif ($scopeType === 'brand') {
            if (!Schema::hasColumn('products', 'brand_id')) {
                return [];
            }
            $query->whereIn('brand_id', $scopeIds);
        }

        return $query
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->unique()
            ->values()
            ->all();
    }

    private static function selectPromotionColumns(): array
    {
        return [
            'p.id',
            'p.name',
            'p.discount_value',
            'p.start_date',
            'p.end_date',
            self::hasPromotionColumn('discount_type') ? 'p.discount_type' : DB::raw("'amount' as discount_type"),
            self::hasPromotionColumn('apply_scope') ? 'p.apply_scope' : DB::raw("'product' as apply_scope"),
            self::hasPromotionColumn('status') ? 'p.status' : DB::raw("'active' as status"),
        ];
    }

    private static function formatPromotion(object $promotion): array
    {
        $discountType = self::normalizeDiscountType($promotion->discount_type ?? 'amount');
        $discountValue = (float) ($promotion->discount_value ?? 0);
        $startDate = $promotion->start_date ?? null;
        $endDate = $promotion->end_date ?? null;
        $status = self::resolveStatus($promotion->status ?? 'active', $startDate, $endDate);
        $applyScope = self::normalizeScopeType($promotion->apply_scope ?? 'product');

        return [
            'id' => (int) $promotion->id,
            'name' => $promotion->name,
            'discount_type' => $discountType,
            'discountType' => $discountType,
            'type' => $discountType === 'percent' ? 'Giảm theo phần trăm' : 'Giảm theo số tiền',
            'discount_value' => $discountValue,
            'discountValue' => $discountValue,
            'value' => $discountType === 'percent' ? rtrim(rtrim(number_format($discountValue, 2, '.', ''), '0'), '.') . '%' : self::money($discountValue),
            'start_date' => $startDate,
            'end_date' => $endDate,
            'start' => self::dateVN($startDate),
            'end' => self::dateVN($endDate),
            'start_input' => self::dateInput($startDate),
            'end_input' => self::dateInput($endDate),
            'startDate' => self::dateInput($startDate),
            'endDate' => self::dateInput($endDate),
            'apply_scope' => $applyScope,
            'applyScope' => $applyScope,
            'status' => $status,
        ];
    }

    private static function resolveStatus(?string $rawStatus, $startDate, $endDate): string
    {
        $rawStatus = mb_strtolower(trim((string) $rawStatus));

        if (in_array($rawStatus, ['inactive', 'disabled', '0', 'khong_hoat_dong', 'không hoạt động'], true)) {
            return 'inactive';
        }

        if (!$startDate || !$endDate) {
            return 'active';
        }

        $now = now();
        $start = Carbon::parse($startDate);
        $end = Carbon::parse($endDate);

        if ($start->gt($now)) {
            return 'upcoming';
        }

        if ($end->lt($now)) {
            return 'ended';
        }

        return 'active';
    }

    private static function normalizeDiscountType(?string $discountType): string
    {
        $discountType = mb_strtolower(trim((string) $discountType));

        return match ($discountType) {
            'percent', 'percentage', 'phan_tram', 'phần trăm' => 'percent',
            default => 'amount',
        };
    }

    private static function normalizeScopeType(?string $scopeType): string
    {
        $scopeType = mb_strtolower(trim((string) $scopeType));

        return match ($scopeType) {
            'product', 'products', 'san_pham', 'sanpham', 'sản phẩm' => 'product',
            'category', 'categories', 'danh_muc', 'danhmuc', 'danh mục' => 'category',
            'brand', 'brands', 'thuong_hieu', 'thuonghieu', 'thương hiệu' => 'brand',
            'all', 'tat_ca', 'tất cả', 'all_products' => 'all',
            default => 'product',
        };
    }

    private static function normalizeStatus(?string $status): string
    {
        $status = mb_strtolower(trim((string) $status));

        return in_array($status, ['inactive', 'disabled', '0', 'khong_hoat_dong', 'không hoạt động'], true)
            ? 'inactive'
            : 'active';
    }

    private static function hasPromotionColumn(string $column): bool
    {
        return Schema::hasColumn('promotions', $column);
    }

    private static function money($value): string
    {
        return number_format((float) $value, 0, ',', '.') . 'đ';
    }

    private static function dateVN($value): string
    {
        if (!$value) {
            return '—';
        }

        return Carbon::parse($value)->format('d/m/Y H:i');
    }

    private static function dateInput($value): string
    {
        if (!$value) {
            return '';
        }

        return Carbon::parse($value)->format('Y-m-d\TH:i');
    }
}

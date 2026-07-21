<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class Brand extends Model
{
    protected $table = 'brands';

    public $timestamps = false;

    protected $fillable = [
        'name',
        'image',
        'status',
    ];

    public function products()
    {
        return $this->hasMany(Product::class, 'brand_id');
    }

    /**
     * Entity Brand
     * getAllBrand()
     */
    public static function getAllBrand(): Collection
    {
        $hasImage = Schema::hasColumn('brands', 'image');
        $hasStatus = Schema::hasColumn('brands', 'status');

        $productCounts = DB::table('products')
            ->select('brand_id', DB::raw('COUNT(*) as product_count'))
            ->groupBy('brand_id');

        $selects = [
            'b.id',
            'b.name',
            DB::raw('COALESCE(pc.product_count, 0) as product_count'),
        ];

        $selects[] = $hasImage ? 'b.image' : DB::raw("'' as image");
        $selects[] = $hasStatus ? 'b.status' : DB::raw("'active' as status");

        return DB::table('brands as b')
            ->leftJoinSub($productCounts, 'pc', 'pc.brand_id', '=', 'b.id')
            ->select($selects)
            ->orderByDesc('b.id')
            ->get()
            ->map(fn ($brand) => self::formatBrand($brand));
    }

    /**
     * Entity Brand
     * getBrandById(brandId)
     */
    public static function getBrandById(int $brandId): ?array
    {
        $hasImage = Schema::hasColumn('brands', 'image');
        $hasStatus = Schema::hasColumn('brands', 'status');

        $productCounts = DB::table('products')
            ->select('brand_id', DB::raw('COUNT(*) as product_count'))
            ->groupBy('brand_id');

        $selects = [
            'b.id',
            'b.name',
            DB::raw('COALESCE(pc.product_count, 0) as product_count'),
        ];

        $selects[] = $hasImage ? 'b.image' : DB::raw("'' as image");
        $selects[] = $hasStatus ? 'b.status' : DB::raw("'active' as status");

        $brand = DB::table('brands as b')
            ->leftJoinSub($productCounts, 'pc', 'pc.brand_id', '=', 'b.id')
            ->select($selects)
            ->where('b.id', $brandId)
            ->first();

        return $brand ? self::formatBrand($brand) : null;
    }

    /**
     * Entity Brand
     * findById(brandId)
     */
    public static function findById(int $brandId): ?array
    {
        return self::getBrandById($brandId);
    }

    /**
     * Entity Brand
     * checkBrandNameExists(tenThuongHieu)
     */
    public static function checkBrandNameExists(string $tenThuongHieu): bool
    {
        return DB::table('brands')
            ->whereRaw('LOWER(name) = ?', [mb_strtolower(trim($tenThuongHieu))])
            ->exists();
    }

    /**
     * Entity Brand
     * saveBrand(tenThuongHieu, anh, trangThai)
     */
    public static function saveBrand(string $tenThuongHieu, ?string $anh = '', string $trangThai = 'active'): ?array
    {
        $insert = [
            'name' => trim($tenThuongHieu),
        ];

        if (Schema::hasColumn('brands', 'image')) {
            $insert['image'] = $anh ?? '';
        }

        if (Schema::hasColumn('brands', 'status')) {
            $insert['status'] = self::normalizeStatus($trangThai);
        }

        if (Schema::hasColumn('brands', 'created_at')) {
            $insert['created_at'] = now();
        }

        if (Schema::hasColumn('brands', 'updated_at')) {
            $insert['updated_at'] = now();
        }

        $id = DB::table('brands')->insertGetId($insert);

        return self::getBrandById($id);
    }

    /**
     * Entity Brand
     * updateBrand(brandId, name, image, status)
     */
    public static function updateBrand(int $brandId, ?string $name = null, ?string $image = null, ?string $status = null): ?array
    {
        $update = [];

        if ($name !== null) {
            $update['name'] = trim($name);
        }

        if ($image !== null && Schema::hasColumn('brands', 'image')) {
            $update['image'] = $image;
        }

        if ($status !== null && Schema::hasColumn('brands', 'status')) {
            $update['status'] = self::normalizeStatus($status);
        }

        if (Schema::hasColumn('brands', 'updated_at')) {
            $update['updated_at'] = now();
        }

        if (!empty($update)) {
            DB::table('brands')->where('id', $brandId)->update($update);
        }

        return self::getBrandById($brandId);
    }

    /**
     * Entity Brand
     * checkHasProductsOrChildren(brandId)
     */
    public static function checkHasProductsOrChildren(int $brandId): bool
    {
        return DB::table('products')->where('brand_id', $brandId)->exists();
    }

    /**
     * Entity Brand
     * deleteBrand(brandId)
     */
    public static function deleteBrand(int $brandId): bool
    {
        return DB::table('brands')->where('id', $brandId)->delete() > 0;
    }

    /**
     * Entity Brand
     * refreshBrand()
     */
    public static function refreshBrand(): Collection
    {
        return self::getAllBrand();
    }

    /**
     * Entity Brand
     * findByName(keyword)
     */
    public static function findByName(string $keyword): Collection
    {
        $keyword = trim($keyword);

        if ($keyword === '') {
            return collect();
        }

        $hasImage = Schema::hasColumn('brands', 'image');
        $hasStatus = Schema::hasColumn('brands', 'status');

        $productCounts = DB::table('products')
            ->select('brand_id', DB::raw('COUNT(*) as product_count'))
            ->groupBy('brand_id');

        $selects = [
            'b.id',
            'b.name',
            DB::raw('COALESCE(pc.product_count, 0) as product_count'),
        ];

        $selects[] = $hasImage ? 'b.image' : DB::raw("'' as image");
        $selects[] = $hasStatus ? 'b.status' : DB::raw("'active' as status");

        return DB::table('brands as b')
            ->leftJoinSub($productCounts, 'pc', 'pc.brand_id', '=', 'b.id')
            ->select($selects)
            ->where('b.name', 'LIKE', "%{$keyword}%")
            ->orderByDesc('b.id')
            ->get()
            ->map(fn ($brand) => self::formatBrand($brand));
    }

    private static function normalizeStatus(?string $status): string
    {
        return $status === 'inactive' ? 'inactive' : 'active';
    }

    private static function formatBrand(object $brand): array
    {
        $image = $brand->image ?? '';

        return [
            'id' => $brand->id,
            'name' => $brand->name,
            'image' => $image,
            'logo' => $image,
            'origin' => '—',
            'productCount' => (int) ($brand->product_count ?? 0),
            'product_count' => (int) ($brand->product_count ?? 0),
            'status' => self::normalizeStatus($brand->status ?? 'active'),
        ];
    }
}

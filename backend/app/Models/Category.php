<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Schema;

class Category extends Model
{
    protected $table = 'categories';

    protected $fillable = [
        'name',
        'name_en',
        'parent_id',
        'image',
        'status',
    ];

    public $timestamps = false;

    public function parent(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'parent_id');
    }

    public function children(): HasMany
    {
        return $this->hasMany(Category::class, 'parent_id');
    }

    public function products(): HasMany
    {
        return $this->hasMany(Product::class, 'category_id');
    }

    public static function formatForAdmin(Category $category): array
    {
        return [
            'id' => $category->id,
            'parent_id' => $category->parent_id,
            'name' => $category->name,
            'name_en' => $category->name_en ?? '',
            'image' => $category->image ?? '',
            'parent' => $category->parent?->name ?: '—',
            'productCount' => (int) ($category->products_count ?? $category->products()->count()),
            'childrenCount' => (int) ($category->children_count ?? $category->children()->count()),
            'status' => Schema::hasColumn('categories', 'status')
                ? (($category->status === 'hidden') ? 'hidden' : 'active')
                : 'active',
        ];
    }

    /* Sơ đồ XemDanhMuc: getAllCategory() */
    public static function getAllCategory()
    {
        return self::query()
            ->with('parent')
            ->withCount(['products', 'children'])
            ->orderByRaw('parent_id IS NOT NULL')
            ->orderBy('parent_id')
            ->orderBy('id')
            ->get()
            ->map(fn (Category $category) => self::formatForAdmin($category))
            ->values();
    }

    /* Sơ đồ XemDanhMuc: getCategoryById(categoryId) */
    public static function getCategoryById($categoryId): ?array
    {
        $category = self::query()
            ->with('parent')
            ->withCount(['products', 'children'])
            ->find($categoryId);

        return $category ? self::formatForAdmin($category) : null;
    }

    /* Sơ đồ CậpNhatDanhMuc: findById(categoryId) */
    public static function findById($categoryId): ?array
    {
        return self::getCategoryById($categoryId);
    }

    /* Sơ đồ TimKiemDanhMuc: findByName(keyword) */
    public static function findByName(string $keyword)
    {
        return self::query()
            ->with('parent')
            ->withCount(['products', 'children'])
            ->where('name', 'LIKE', '%' . $keyword . '%')
            ->orWhere('name_en', 'LIKE', '%' . $keyword . '%')
            ->orderByRaw('parent_id IS NOT NULL')
            ->orderBy('parent_id')
            ->orderBy('id')
            ->get()
            ->map(fn (Category $category) => self::formatForAdmin($category))
            ->values();
    }

    /* Sơ đồ ThêmDanhMuc: checkCategoryExists(tenDanhMuc, danhMucCha) */
    public static function checkCategoryExists(string $tenDanhMuc, $danhMucCha = null, $exceptId = null): bool
    {
        return self::query()
            ->whereRaw('LOWER(name) = ?', [mb_strtolower(trim($tenDanhMuc))])
            ->where(function ($query) use ($danhMucCha) {
                if ($danhMucCha) {
                    $query->where('parent_id', $danhMucCha);
                } else {
                    $query->whereNull('parent_id');
                }
            })
            ->when($exceptId, fn ($query) => $query->where('id', '<>', $exceptId))
            ->exists();
    }

    /* Sơ đồ ThêmDanhMuc: saveCategory(tenDanhMuc, danhMucCha, trangThai) */
    public static function saveCategory(string $tenDanhMuc, $danhMucCha, string $trangThai): bool
    {
        $category = new self();
        $category->name = trim($tenDanhMuc);

        if (Schema::hasColumn('categories', 'name_en')) {
            $category->name_en = request('name_en') ?: trim($tenDanhMuc);
        }

        $category->parent_id = $danhMucCha ?: null;

        if (Schema::hasColumn('categories', 'image')) {
            $category->image = request('image') ?: null;
        }

        if (Schema::hasColumn('categories', 'status')) {
            $category->status = $trangThai === 'hidden' ? 'hidden' : 'active';
        }

        return (bool) $category->save();
    }

    /* Sơ đồ CậpNhatDanhMuc: updateCategory(categoryId, name, image, parentid, status) */
    public static function updateCategory($categoryId, string $name, $image, $parentid, string $status): bool
    {
        $category = self::find($categoryId);
        if (!$category) {
            return false;
        }

        $category->name = trim($name);

        if (Schema::hasColumn('categories', 'name_en')) {
            $category->name_en = request('name_en') ?: trim($name);
        }

        if (Schema::hasColumn('categories', 'image')) {
            $category->image = $image ?: null;
        }

        $category->parent_id = $parentid ?: null;

        if (Schema::hasColumn('categories', 'status')) {
            $category->status = $status === 'hidden' ? 'hidden' : 'active';
        }

        return (bool) $category->save();
    }

    /* Sơ đồ XoaDanhMuc: checkHasProductsOrChildren(categoryId) */
    public static function checkHasProductsOrChildren($categoryId): array
    {
        $category = self::query()->withCount(['products', 'children'])->find($categoryId);

        if (!$category) {
            return [
                'exists' => false,
                'has_blocker' => true,
                'message' => 'Không tìm thấy danh mục.',
            ];
        }

        if ((int) $category->products_count > 0 || (int) $category->children_count > 0) {
            return [
                'exists' => true,
                'has_blocker' => true,
                'message' => 'Danh mục có sản phẩm hoặc danh mục con, không thể xoá.',
                'category' => self::formatForAdmin($category),
            ];
        }

        return [
            'exists' => true,
            'has_blocker' => false,
            'message' => 'Có thể xoá danh mục.',
            'category' => self::formatForAdmin($category),
        ];
    }

    /* Sơ đồ XoaDanhMuc: deleteCategory(categoryId) */
    public static function deleteCategory($categoryId): bool
    {
        $category = self::find($categoryId);
        return $category ? (bool) $category->delete() : false;
    }
}

<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Cloudinary\Cloudinary;
use Cloudinary\Configuration\Configuration;
use App\Models\ProductReview;
use App\Models\ProductImage;
use App\Models\ProductColor;
use App\Models\ProductPromotion;
use App\Models\Brand;
use App\Models\Category;

class Product extends Model
{
    protected $table = 'products';

    protected $appends = ['rating_avg', 'rating_count'];

    protected $fillable = [
        'category_id',
        'brand_id',
        'name',
        'name_en',
        'description',
        'description_en',
        'short_description',
        'short_description_en',
        'ingredients',
        'ingredients_en',
        'usage',
        'usage_en',
        'price',
        'stock',
        'stock_count',
        'quantity',
        'sold_count',
        'is_active',
        'status',
        'image',
    ];

    protected $casts = [
        'price' => 'float',
        'is_active' => 'boolean',
    ];

    public function brand()
    {
        return $this->belongsTo(Brand::class, 'brand_id');
    }

    public function category()
    {
        return $this->belongsTo(Category::class, 'category_id');
    }

    public function images()
    {
        return $this->hasMany(ProductImage::class, 'product_id')
            ->orderByDesc('is_main')
            ->orderBy('id');
    }

    public function reviews()
    {
        return $this->hasMany(ProductReview::class, 'product_id');
    }


    public function getRatingAvgAttribute()
    {
        $reviews = $this->relationLoaded('reviews')
            ? $this->reviews
            : $this->reviews()->get(['rating']);

        if ($reviews->isEmpty()) {
            return 0;
        }

        return round((float) $reviews->avg('rating'), 1);
    }

    /** Tổng số lượt đánh giá của sản phẩm. */
    public function getRatingCountAttribute()
    {
        return $this->relationLoaded('reviews')
            ? $this->reviews->count()
            : $this->reviews()->count();
    }

    public function promotions()
    {
        return $this->belongsToMany(
            ProductPromotion::class,
            'promotion_products',
            'product_id',
            'promotion_id'
        );
    }

    public function colors(): HasMany
    {
        return $this->hasMany(ProductColor::class);
    }

    /** Entity method theo sơ đồ Thêm sản phẩm: getCategories() */
    public static function getCategories()
    {
        if (!Schema::hasTable('categories')) {
            return collect();
        }

        $selects = ['id', 'name'];
        if (Schema::hasColumn('categories', 'name_en')) $selects[] = 'name_en';
        if (Schema::hasColumn('categories', 'parent_id')) $selects[] = 'parent_id';
        if (Schema::hasColumn('categories', 'image')) $selects[] = 'image';

        return DB::table('categories')
            ->select($selects)
            ->orderBy('name')
            ->get();
    }


    public static function getBrands()
    {
        if (!Schema::hasTable('brands')) {
            return collect();
        }

        $selects = ['id', 'name'];
        if (Schema::hasColumn('brands', 'image')) $selects[] = 'image';

        return DB::table('brands')
            ->select($selects)
            ->orderBy('name')
            ->get();
    }


    public static function fetchAllProducts()
    {
        return static::with(['brand', 'category', 'images'])
            ->orderByDesc('id')
            ->get();
    }


    public static function findById($productId): ?self
    {
        return static::with(['brand', 'category', 'images'])->find($productId);
    }

    /** Entity method theo sơ đồ Xem sản phẩm: fetchProductById(productId) */
    public static function fetchProductById($productId): ?self
    {
        return static::findById($productId);
    }

    public static function findProductByKeyword($keyword)
    {
        $keyword = trim((string) $keyword);
        if ($keyword === '') {
            return collect();
        }

        return static::with(['brand', 'category', 'images'])
            ->where(function ($query) use ($keyword) {
                $query->where('name', 'LIKE', "%{$keyword}%");

                if (Schema::hasColumn('products', 'name_en')) {
                    $query->orWhere('name_en', 'LIKE', "%{$keyword}%");
                }

                $query->orWhereHas('brand', fn($q) => $q->where('name', 'LIKE', "%{$keyword}%"));
                $query->orWhereHas('category', fn($q) => $q->where('name', 'LIKE', "%{$keyword}%"));
            })
            ->orderByDesc('id')
            ->get();
    }


    public static function validateImages(array $images): array
    {
        if (count($images) > 9) {
            return [
                'valid' => false,
                'message' => 'Ảnh không hợp lệ: chỉ được tải tối đa 9 ảnh.',
            ];
        }

        foreach ($images as $image) {
            if (!$image instanceof UploadedFile) {
                continue;
            }

            $mime = $image->getMimeType();
            if (!in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true)) {
                return [
                    'valid' => false,
                    'message' => 'Ảnh không hợp lệ: chỉ chấp nhận ảnh JPG, PNG hoặc WEBP.',
                ];
            }

            if ($image->getSize() > 5 * 1024 * 1024) {
                return [
                    'valid' => false,
                    'message' => 'Ảnh không hợp lệ: mỗi ảnh phải nhỏ hơn hoặc bằng 5MB.',
                ];
            }
        }

        return [
            'valid' => true,
            'message' => 'Xác nhận hợp lệ',
        ];
    }

    /**
     * Entity method theo sơ đồ Thêm sản phẩm:
     * saveProduct(tenSP, tenSP_en, danhMuc, thuongHieu, moTa, giaBan, soLuong, trangThai, images, bienThe)
     */
    public static function saveProduct(
        $tenSP,
        $tenSP_en,
        $danhMuc,
        $thuongHieu,
        $moTa,
        $giaBan,
        $soLuong,
        $trangThai,
        array $images = [],
        $bienThe = null
    ): self {
        return DB::transaction(function () use (
            $tenSP,
            $tenSP_en,
            $danhMuc,
            $thuongHieu,
            $moTa,
            $giaBan,
            $soLuong,
            $trangThai,
            $images,
            $bienThe
        ) {
            $productData = [
                'name' => trim((string) $tenSP),
                'category_id' => (int) $danhMuc,
                'brand_id' => (int) $thuongHieu,
                'description' => $moTa,
                'price' => (float) $giaBan,
            ];

            if (Schema::hasColumn('products', 'name_en')) {
                $englishName = trim((string) $tenSP_en);

                $productData['name_en'] = $englishName !== ''
                    ? $englishName
                    : trim((string) $tenSP);
            }

            $initialTextColumns = [
                'description_en' => trim((string) $moTa),
                'short_description' => '',
                'short_description_en' => '',
                'ingredients' => '',
                'ingredients_en' => '',
                'usage' => '',
                'usage_en' => '',
            ];

            foreach ($initialTextColumns as $column => $value) {
                if (Schema::hasColumn('products', $column)) {
                    $productData[$column] = $value;
                }
            }

            if (Schema::hasColumn('products', 'stock_count')) {
                $productData['stock_count'] = (int) $soLuong;
            } elseif (Schema::hasColumn('products', 'quantity')) {
                $productData['quantity'] = (int) $soLuong;
            } elseif (Schema::hasColumn('products', 'stock')) {
                $productData['stock'] = (int) $soLuong;
            }
            if (Schema::hasColumn('products', 'sold_count')) {
                $productData['sold_count'] = 0;
            }
            if (Schema::hasColumn('products', 'is_active')) {
                $productData['is_active'] =
                    $trangThai === 'active' ? 1 : 0;
            }

            if (Schema::hasColumn('products', 'status')) {
                $productData['status'] =
                    $trangThai === 'active'
                    ? 'active'
                    : 'inactive';
            }

            if (Schema::hasColumn('products', 'created_at')) {
                $productData['created_at'] = now();
            }

            if (Schema::hasColumn('products', 'updated_at')) {
                $productData['updated_at'] = now();
            }

            $productId = DB::table('products')
                ->insertGetId($productData);

            static::storeImagesForProduct(
                $productId,
                $images
            );

            static::saveBienTheIfSupported(
                $productId,
                $bienThe
            );

            return static::with([
                'brand',
                'category',
                'images',
            ])->findOrFail($productId);
        });
    }

    public static function updateProduct($productId, $name, $name_en, $image, $category, $brand, $description, $price, $quantity, $status): ?self
    {
        return DB::transaction(function () use ($productId, $name, $name_en, $image, $category, $brand, $description, $price, $quantity, $status) {
            $product = static::find($productId);
            if (!$product) {
                return null;
            }

            $productData = [
                'name' => $name,
                'name_en' => $name_en,
                'category_id' => $category,
                'brand_id' => $brand,
                'description' => $description,
                'price' => $price,
            ];

            static::putQuantityIntoData($productData, $quantity);
            static::putStatusIntoData($productData, $status);

            if (Schema::hasColumn('products', 'updated_at')) $productData['updated_at'] = now();

            DB::table('products')->where('id', $productId)->update($productData);

            if ($image instanceof UploadedFile) {
                static::replaceMainImage($productId, $image);
            } elseif (is_string($image) && trim($image) !== '' && Schema::hasColumn('products', 'image')) {
                DB::table('products')->where('id', $productId)->update(['image' => trim($image)]);
            }

            return static::with(['brand', 'category', 'images'])->findOrFail($productId);
        });
    }

    /** Entity method theo sơ đồ Xóa sản phẩm: checkProductInOrders(productId) */
    public static function checkProductInOrders($productId): bool
    {
        return Schema::hasTable('order_items')
            && DB::table('order_items')->where('product_id', $productId)->exists();
    }

    /** Entity method theo sơ đồ Xóa sản phẩm: updateProductStatus(productId, "không hoạt động") */
    public static function updateProductStatus($productId, $status): ?self
    {
        $product = static::find($productId);
        if (!$product) {
            return null;
        }

        $data = [];
        $normalized = mb_strtolower((string) $status);
        $inactive = in_array($normalized, ['không hoạt động', 'khong hoat dong', 'inactive', 'out_of_stock'], true);

        if (Schema::hasColumn('products', 'is_active')) {
            $data['is_active'] = $inactive ? 0 : 1;
        }
        if (Schema::hasColumn('products', 'status')) {
            $data['status'] = $inactive ? 'inactive' : 'active';
        }
        if (Schema::hasColumn('products', 'updated_at')) {
            $data['updated_at'] = now();
        }

        if (!empty($data)) {
            DB::table('products')->where('id', $productId)->update($data);
        }

        return static::with(['brand', 'category', 'images'])->find($productId);
    }

    /** Entity method theo sơ đồ Xóa sản phẩm: deleteProduct(productId) */
    public static function deleteProduct($productId): bool
    {
        return DB::transaction(function () use ($productId) {
            if (!static::where('id', $productId)->exists()) {
                return false;
            }

            if (Schema::hasTable('product_images')) {
                DB::table('product_images')->where('product_id', $productId)->delete();
            }

            DB::table('products')->where('id', $productId)->delete();

            return true;
        });
    }

    private static function putQuantityIntoData(array &$productData, $quantity): void
    {
        if (Schema::hasColumn('products', 'stock_count')) {
            $productData['stock_count'] = $quantity;
        } elseif (Schema::hasColumn('products', 'quantity')) {
            $productData['quantity'] = $quantity;
        } elseif (Schema::hasColumn('products', 'stock')) {
            $productData['stock'] = $quantity;
        }
    }

    private static function putStatusIntoData(array &$productData, $status): void
    {
        if (Schema::hasColumn('products', 'is_active')) {
            $productData['is_active'] = $status === 'active' ? 1 : 0;
        }
        if (Schema::hasColumn('products', 'status')) {
            $productData['status'] = $status === 'active' ? 'active' : 'inactive';
        }
    }

    private static function storeImagesForProduct(int $productId, array $images): void
    {
        if (!Schema::hasTable('product_images')) return;

        foreach ($images as $index => $image) {
            if (!$image instanceof UploadedFile) continue;

            $url = static::storeImageFile($image);
            static::insertProductImage($productId, $url, $index === 0);

            if ($index === 0 && Schema::hasColumn('products', 'image')) {
                DB::table('products')->where('id', $productId)->update(['image' => $url]);
            }
        }
    }

    private static function replaceMainImage(int $productId, UploadedFile $image): void
    {
        $newUrl = static::storeImageFile($image);

        if (Schema::hasTable('product_images')) {
            // Form cập nhật hiện chỉ chọn 1 ảnh. Vì vậy ảnh mới phải thay thế
            // danh sách ảnh cũ, không chèn thêm ở cuối làm xuất hiện thumbnail hỏng.
            DB::table('product_images')
                ->where('product_id', $productId)
                ->delete();

            static::insertProductImage($productId, $newUrl, true);
        }

        if (Schema::hasColumn('products', 'image')) {
            DB::table('products')
                ->where('id', $productId)
                ->update(['image' => $newUrl]);
        }
    }

    private static function storeImageFile(UploadedFile $image): string
    {
        if (!$image->isValid()) {
            throw new \RuntimeException(
                'Ảnh tải lên không hợp lệ: ' . $image->getErrorMessage()
            );
        }

        $mimeType = (string) $image->getMimeType();
        if (!in_array($mimeType, ['image/jpeg', 'image/png', 'image/webp'], true)) {
            throw new \RuntimeException('Định dạng ảnh không được hỗ trợ.');
        }

        $cloudinaryUrl = trim((string) config('services.cloudinary.url', ''));
        if ($cloudinaryUrl === '') {
            throw new \RuntimeException(
                'Thiếu cấu hình CLOUDINARY_URL. Hãy cấu hình trong .env và Render Environment.'
            );
        }

        try {
            $configuration = new Configuration($cloudinaryUrl);
            $cloudinary = new Cloudinary($configuration);

            $result = $cloudinary->uploadApi()->upload(
                $image->getRealPath(),
                [
                    'resource_type' => 'image',
                    'folder' => 'ellybeauty/products',
                    'public_id' => (string) Str::uuid(),
                    'overwrite' => false,
                ]
            );

            $secureUrl = trim((string) ($result['secure_url'] ?? ''));
            if ($secureUrl === '') {
                throw new \RuntimeException('Cloudinary không trả về secure_url.');
            }

            return $secureUrl;
        } catch (\Throwable $e) {
            throw new \RuntimeException(
                'Không thể upload ảnh lên Cloudinary: ' . $e->getMessage(),
                0,
                $e
            );
        }
    }

    private static function insertProductImage(int $productId, string $url, bool $isMain): void
    {
        $imageData = ['product_id' => $productId];

        if (Schema::hasColumn('product_images', 'image_url')) {
            $imageData['image_url'] = $url;
        } elseif (Schema::hasColumn('product_images', 'image')) {
            $imageData['image'] = $url;
        }

        if (Schema::hasColumn('product_images', 'is_main')) $imageData['is_main'] = $isMain ? 1 : 0;
        if (Schema::hasColumn('product_images', 'created_at')) $imageData['created_at'] = now();
        if (Schema::hasColumn('product_images', 'updated_at')) $imageData['updated_at'] = now();

        $inserted = DB::table('product_images')->insert($imageData);

        if (!$inserted) {
            throw new \RuntimeException(
                'Không thể lưu URL ảnh vào bảng product_images.'
            );
        }
    }

    private static function saveBienTheIfSupported(int $productId, $bienThe): void
    {
        if (!$bienThe) return;

        if (Schema::hasColumn('products', 'variant_note')) {
            DB::table('products')->where('id', $productId)->update(['variant_note' => $bienThe]);
            return;
        }

        if (Schema::hasTable('product_colors')) {
            $data = ['product_id' => $productId];
            if (Schema::hasColumn('product_colors', 'name')) {
                $data['name'] = $bienThe;
            } elseif (Schema::hasColumn('product_colors', 'color_name')) {
                $data['color_name'] = $bienThe;
            } else {
                return;
            }
            if (Schema::hasColumn('product_colors', 'created_at')) $data['created_at'] = now();
            if (Schema::hasColumn('product_colors', 'updated_at')) $data['updated_at'] = now();

            DB::table('product_colors')->insert($data);
        }
    }
}

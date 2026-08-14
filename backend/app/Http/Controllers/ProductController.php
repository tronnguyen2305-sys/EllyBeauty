<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Services\ProductDetailContentService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Validator;

class ProductController extends Controller
{

    public function index(Request $request): JsonResponse
    {
        $products = Product::with(['brand', 'category', 'images', 'reviews', 'promotions'])
            ->whereHas('promotions', function ($query) {
                $query->where('start_date', '<=', now())
                    ->where('end_date', '>=', now());
            })
            ->inRandomOrder()
            ->take(8)
            ->get();

        $this->applyLocale($products, $this->resolveLocale($request));

        return response()->json($products);
    }

    public function all(Request $request): JsonResponse
    {
        $query = Product::with(['brand', 'category', 'images', 'reviews', 'promotions'])
            ->where('is_active', true);

        if ($request->filled('category')) {
            $ids = array_filter(explode(',', $request->category));
            if (count($ids)) {
                $query->whereIn('category_id', $ids);
            }
        }

        if ($request->filled('brand')) {
            $ids = array_filter(explode(',', $request->brand));
            if (count($ids)) {
                $query->whereIn('brand_id', $ids);
            }
        }

        if ($request->filled('min_price')) {
            $query->where('price', '>=', (float) $request->min_price);
        }
        if ($request->filled('max_price')) {
            $query->where('price', '<=', (float) $request->max_price);
        }

        match ($request->input('sort', '')) {
            'price_asc'  => $query->orderBy('price', 'asc'),
            'price_desc' => $query->orderBy('price', 'desc'),
            'newest'     => $query->orderBy('id', 'desc'),
            'popular'    => $query->orderBy('sold_count', 'desc'),
            default      => $query->orderBy('id', 'desc'),
        };

        $perPage = min((int) $request->input('per_page', 12), 100);
        $result  = $query->paginate($perPage);

        $items = collect($result->items());
        $this->applyLocale($items, $this->resolveLocale($request));

        return response()->json([
            'data'         => $items->values(),
            'total'        => $result->total(),
            'per_page'     => $result->perPage(),
            'current_page' => $result->currentPage(),
            'last_page'    => $result->lastPage(),
        ]);
    }


    public function show(Request $request, int $id): JsonResponse
    {
        $product = Product::with([
            'brand',
            'category',
            'images',
            'reviews',
            'promotions',
        ])->findOrFail($id);

        $locale = $this->resolveLocale($request);
        $detailContent = app(ProductDetailContentService::class)
            ->forProduct($product, $locale);

        // Giữ cả dữ liệu VI/EN từ DB và đồng thời gán field hiển thị theo ngôn ngữ request.
        $this->localizeProduct($product, $locale);

        $product->setAttribute(
            'short_description',
            $detailContent['short_description']
        );

        $product->setAttribute(
            'detail_description',
            $detailContent['description']
        );

        $product->setAttribute(
            'ingredients',
            $detailContent['ingredients']
        );

        $product->setAttribute(
            'usage',
            $detailContent['usage']
        );

        $product->setAttribute('detail_sections', [
            'description' => $detailContent['description'],
            'ingredients' => $detailContent['ingredients'],
            'usage' => $detailContent['usage'],
        ]);

        return response()->json($product);
    }
    public function flashSaleProducts(Request $request): JsonResponse
    {
        $now = Carbon::now();
        $flashSaleDiscount = 15000;

        // Chỉ chọn một chương trình đang diễn ra có mức giảm trực tiếp 15.000đ.
        // Nếu có nhiều chương trình 15.000đ, ưu tiên chương trình mới nhất.
        $promotion = DB::table('promotions')
            ->where('discount_value', $flashSaleDiscount)
            ->where('start_date', '<=', $now)
            ->where('end_date', '>=', $now)
            ->orderByDesc('start_date')
            ->orderByDesc('id')
            ->first();

        if (!$promotion) {
            return response()->json([]);
        }

        $products = Product::with([
            'brand',
            'category',
            'images',
            'reviews',
            'promotions' => function ($query) use ($promotion) {
                // Chỉ trả promotion 15.000đ đã chọn để frontend tính đúng giá.
                $query->where('promotions.id', $promotion->id);
            },
        ])
            ->where('products.is_active', true)
            ->whereIn(
                'products.id',
                DB::table('promotion_products')
                    ->where('promotion_id', $promotion->id)
                    ->select('product_id')
            )
            ->orderByDesc('products.sold_count')
            ->orderBy('products.id')
            ->get();

        $this->applyLocale($products, $this->resolveLocale($request));

        return response()->json($products);
    }


    public function search(Request $request, $keyword): JsonResponse
    {
        $products = Product::with(['brand', 'category', 'images', 'reviews', 'promotions'])
            ->where('name', 'LIKE', "%{$keyword}%")
            ->orWhere('name_en', 'LIKE', "%{$keyword}%")
            ->orWhereHas('brand', fn($q) => $q->where('name', 'LIKE', "%{$keyword}%"))
            ->orWhereHas('category', fn($q) => $q
                ->where('name', 'LIKE', "%{$keyword}%")
                ->orWhere('name_en', 'LIKE', "%{$keyword}%"))
            ->get();

        $this->applyLocale($products, $this->resolveLocale($request));

        return response()->json($products);
    }


    public function suggestions(Request $request, $keyword): JsonResponse
    {
        $products = Product::with(['category'])
            ->where('name', 'LIKE', "%{$keyword}%")
            ->orWhere('name_en', 'LIKE', "%{$keyword}%")
            ->orWhereHas('category', fn($q) => $q
                ->where('name', 'LIKE', "%{$keyword}%")
                ->orWhere('name_en', 'LIKE', "%{$keyword}%"))
            ->limit(8)
            ->get();

        $locale = $this->resolveLocale($request);
        $this->applyLocale($products, $locale);

        $suggestions = $products->map(fn($p) => [
            'text'       => $p->name,
            'text_vi'    => $p->name_vi ?? $p->getRawOriginal('name'),
            'text_en'    => $p->name_en,
            'type'       => 'product',
            'category'   => $p->category?->name,
        ])->values();

        return response()->json($suggestions);
    }


    public function productsByBrand(Request $request, $id): JsonResponse
    {
        if (!Schema::hasTable('brands') || !DB::table('brands')->where('id', $id)->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'Không tìm thấy thương hiệu.',
                'data' => [],
                'products' => [],
                'total' => 0,
            ], 404);
        }

        $query = Product::query()
            ->with(['brand', 'category', 'images', 'reviews', 'promotions'])
            ->where('brand_id', $id);

        if (Schema::hasColumn('products', 'is_active')) {
            $query->where('is_active', 1);
        }

        // Lọc danh mục: hỗ trợ cả category và category_id.
        $categoryIds = $request->input('category', $request->input('category_id'));
        if (!empty($categoryIds)) {
            $categoryIds = is_array($categoryIds)
                ? $categoryIds
                : array_filter(explode(',', (string) $categoryIds));

            if (!empty($categoryIds)) {
                $query->whereIn('category_id', $categoryIds);
            }
        }

        if ($request->filled('min_price')) {
            $query->where('price', '>=', (float) $request->input('min_price'));
        }

        if ($request->filled('max_price')) {
            $query->where('price', '<=', (float) $request->input('max_price'));
        }

        if ($request->filled('rating')) {
            $rating = max(1, min(5, (float) $request->input('rating')));
            $query->whereHas('reviews', fn ($reviewQuery) =>
                $reviewQuery->where('rating', '>=', $rating)
            );
        }

        switch ($request->input('sort', '')) {
            case 'price_asc':
            case 'price-low-high':
                $query->orderBy('price', 'asc');
                break;

            case 'price_desc':
            case 'price-high-low':
                $query->orderBy('price', 'desc');
                break;

            case 'newest':
                $query->orderByDesc('id');
                break;

            case 'popular':
            case 'most_popular':
                if (Schema::hasColumn('products', 'sold_count')) {
                    $query->orderByDesc('sold_count');
                } else {
                    $query->orderByDesc('id');
                }
                break;

            default:
                $query->orderByDesc('id');
                break;
        }

        $perPage = max(1, min((int) $request->input('per_page', 12), 100));
        $result = $query->paginate($perPage);
        $items = collect($result->items());
        $this->applyLocale($items, $this->resolveLocale($request));

        $brand = DB::table('brands')->where('id', $id)->first();

        return response()->json([
            'success' => true,
            'brand' => [
                'id' => $brand->id,
                'name' => $brand->name,
            ],
            'data' => $items->values(),
            'products' => $items->values(),
            'total' => $result->total(),
            'per_page' => $result->perPage(),
            'current_page' => $result->currentPage(),
            'last_page' => $result->lastPage(),
        ]);
    }


    public function loadProductPage(Request $request): JsonResponse
    {
        $products = Product::fetchAllProducts()
            ->map(fn(Product $product) => $this->formatAdminProduct($product));

        return response()->json([
            'products'   => $products,
            'data'       => $products,
            'total'      => $products->count(),
            'categories' => Product::getCategories(),
            'brands'     => Product::getBrands(),
            'stats'      => $this->adminStats(),
        ]);
    }

    /** 3. getCategories() */
    public function getCategories(): JsonResponse
    {
        return response()->json(['categories' => Product::getCategories()]);
    }

    /** 3. getBrands() */
    public function getBrands(): JsonResponse
    {
        return response()->json(['brands' => Product::getBrands()]);
    }

    public function getProductList(): JsonResponse
    {
        $products = Product::fetchAllProducts()
            ->map(fn(Product $product) => $this->formatAdminProduct($product));

        return response()->json([
            'products' => $products,
            'data'     => $products,
            'total'    => $products->count(),
            'stats'    => $this->adminStats(),
        ]);
    }


    public function getProductDetail($productId): JsonResponse
    {
        $product = Product::fetchProductById($productId);

        if (!$product) {
            return response()->json(['message' => 'Không tìm thấy sản phẩm.'], 404);
        }

        return response()->json([
            'product' => $this->formatAdminProduct($product, true),
        ]);
    }


    public function searchProduct(Request $request): JsonResponse
    {
        $keyword = trim((string) $request->input('keyword', ''));

        if ($keyword === '') {
            return response()->json([
                'success' => false,
                'message' => 'Vui lòng nhập từ khóa để tìm kiếm',
            ], 422);
        }

        $products = Product::findProductByKeyword($keyword)
            ->map(fn(Product $product) => $this->formatAdminProduct($product));

        return response()->json([
            'success'  => true,
            'message'  => $products->isEmpty() ? 'Không tìm thấy sản phẩm phù hợp' : 'Tìm thấy sản phẩm phù hợp',
            'products' => $products,
            'data'     => $products,
            'total'    => $products->count(),
        ]);
    }


    public function validateImages(Request $request): JsonResponse
    {
        $result = Product::validateImages($request->file('images', []));

        if (!$result['valid']) {
            return response()->json([
                'success' => false,
                'message' => $result['message'],
            ], 422);
        }

        return response()->json([
            'success' => true,
            'message' => 'Xác nhận hợp lệ',
        ]);
    }


    public function submitProduct(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'tenSP'      => ['required', 'string', 'max:255'],
            'tenSP_en'   => ['nullable', 'string', 'max:255'],
            'danhMuc'    => ['required', 'integer', 'exists:categories,id'],
            'thuongHieu' => ['required', 'integer', 'exists:brands,id'],
            'moTa'       => ['nullable', 'string'],
            'moTaNgan'   => ['nullable', 'string'],
            'thanhPhan'  => ['nullable', 'string'],
            'huongDan'   => ['nullable', 'string'],
            'giaBan'     => ['required', 'numeric', 'min:0'],
            'soLuong'    => ['required', 'integer', 'min:0'],
            'trangThai'  => ['required', 'in:active,out_of_stock'],
            'bienThe'    => ['nullable', 'string'],
            'images'     => ['nullable', 'array', 'max:9'],
            'images.*'   => ['file', 'mimes:jpg,jpeg,png', 'max:5120'],
        ], $this->productValidationMessages());

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => $validator->errors()->first(),
                'errors'  => $validator->errors(),
            ], 422);
        }

        $images = $request->file('images', []);
        $imageCheck = Product::validateImages($images);

        if (!$imageCheck['valid']) {
            return response()->json([
                'success' => false,
                'message' => $imageCheck['message'],
            ], 422);
        }

        try {
            $product = Product::saveProduct(
                $request->input('tenSP'),
                $request->input('tenSP_en'),
                $request->input('danhMuc'),
                $request->input('thuongHieu'),
                $request->input('moTa'),
                $request->input('giaBan'),
                $request->input('soLuong'),
                $request->input('trangThai'),
                $images,
                $request->input('bienThe')
            );

            $product = $this->saveProductDetailFields($product, [
                'short_description' => $request->input('moTaNgan'),
                'ingredients'       => $request->input('thanhPhan'),
                'usage'             => $request->input('huongDan'),
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Thêm sản phẩm thành công',
                'product' => $this->formatAdminProduct($product, true),
            ], 201);
        } catch (\Throwable $exception) {
            $errorId = (string) \Illuminate\Support\Str::uuid();

            Log::error('ADMIN CREATE PRODUCT ERROR', [
                'error_id' => $errorId,
                'message'  => $exception->getMessage(),
                'class'    => get_class($exception),
                'file'     => $exception->getFile(),
                'line'     => $exception->getLine(),
                'trace'    => $exception->getTraceAsString(),
            ]);

            return response()->json([
                'success'     => false,
                'message'     => 'Không thể thêm sản phẩm.',
                'error_id'    => $errorId,
                'error'       => $exception->getMessage(),
                'error_class' => get_class($exception),
                'error_file'  => basename($exception->getFile()),
                'error_line'  => $exception->getLine(),
            ], 500);
        }
    }

    public function submitUpdateProduct(Request $request, $productId): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'name'        => ['required', 'string', 'max:255'],
            'name_en'     => ['nullable', 'string', 'max:255'],
            'image'       => ['nullable'],
            'category'    => ['required', 'integer', 'exists:categories,id'],
            'brand'       => ['required', 'integer', 'exists:brands,id'],
            'description'       => ['nullable', 'string'],
            'short_description' => ['sometimes', 'nullable', 'string'],
            'ingredients'       => ['sometimes', 'nullable', 'string'],
            'usage'             => ['sometimes', 'nullable', 'string'],
            'price'       => ['required', 'numeric', 'min:0'],
            'quantity'    => ['required', 'integer', 'min:0'],
            'status'      => ['required', 'in:active,out_of_stock'],
        ], $this->productValidationMessages());

        if ($request->hasFile('image')) {
            $fileValidator = Validator::make($request->all(), [
                'image' => ['file', 'mimes:jpg,jpeg,png', 'max:5120'],
            ], $this->productValidationMessages());

            if ($fileValidator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => $fileValidator->errors()->first(),
                ], 422);
            }
        }

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Vui lòng điền đầy đủ thông tin bắt buộc',
                'errors'  => $validator->errors(),
            ], 422);
        }

        $product = Product::updateProduct(
            $productId,
            $request->input('name'),
            $request->input('name_en'),
            $request->file('image') ?: $request->input('image'),
            $request->input('category'),
            $request->input('brand'),
            $request->input('description'),
            $request->input('price'),
            $request->input('quantity'),
            $request->input('status')
        );

        if (!$product) {
            return response()->json(['message' => 'Không tìm thấy sản phẩm.'], 404);
        }

        $detailFields = [];

        foreach (['short_description', 'ingredients', 'usage'] as $field) {
            if ($request->has($field)) {
                $detailFields[$field] = $request->input($field);
            }
        }

        $product = $this->saveProductDetailFields($product, $detailFields);

        return response()->json([
            'success' => true,
            'message' => 'Cập nhật sản phẩm thành công',
            'product' => $this->formatAdminProduct($product, true),
        ]);
    }


    public function updateProduct(Request $request, $productId): JsonResponse
    {
        return $this->submitUpdateProduct($request, $productId);
    }

    public function requestDeleteProduct($productId): JsonResponse
    {
        $product = Product::findById($productId);

        if (!$product) {
            return response()->json(['message' => 'Không tìm thấy sản phẩm.'], 404);
        }

        return response()->json([
            'success' => true,
            'message' => 'Hiển thị hộp thoại xác nhận xóa',
            'product' => $this->formatAdminProduct($product, true),
        ]);
    }


    public function confirmDeleteProduct($productId): JsonResponse
    {
        $product = Product::findById($productId);

        if (!$product) {
            return response()->json(['message' => 'Không tìm thấy sản phẩm.'], 404);
        }

        if (Product::checkProductInOrders($productId)) {
            $updated = Product::updateProductStatus($productId, 'không hoạt động');

            return response()->json([
                'success'      => true,
                'soft_deleted' => true,
                'message'      => 'Không thể xóa, sản phẩm đã chuyển sang trạng thái Không hoạt động',
                'product'      => $updated ? $this->formatAdminProduct($updated, true) : null,
            ]);
        }

        Product::deleteProduct($productId);

        return response()->json([
            'success' => true,
            'deleted' => true,
            'message' => 'Xóa sản phẩm thành công',
        ]);
    }

    /** Alias giữ route DELETE /admin/products/{id} cũ không bị lỗi. */
    public function deleteProduct($productId): JsonResponse
    {
        return $this->confirmDeleteProduct($productId);
    }

    private function productValidationMessages(): array
    {
        return [
            'tenSP.required'      => 'Vui lòng điền đầy đủ thông tin bắt buộc',
            'danhMuc.required'    => 'Vui lòng điền đầy đủ thông tin bắt buộc',
            'thuongHieu.required' => 'Vui lòng điền đầy đủ thông tin bắt buộc',
            'giaBan.required'     => 'Vui lòng điền đầy đủ thông tin bắt buộc',
            'soLuong.required'    => 'Vui lòng điền đầy đủ thông tin bắt buộc',
            'trangThai.required'  => 'Vui lòng điền đầy đủ thông tin bắt buộc',
            'name.required'       => 'Vui lòng điền đầy đủ thông tin bắt buộc',
            'category.required'   => 'Vui lòng điền đầy đủ thông tin bắt buộc',
            'brand.required'      => 'Vui lòng điền đầy đủ thông tin bắt buộc',
            'price.required'      => 'Vui lòng điền đầy đủ thông tin bắt buộc',
            'quantity.required'   => 'Vui lòng điền đầy đủ thông tin bắt buộc',
            'status.required'     => 'Vui lòng điền đầy đủ thông tin bắt buộc',
            'images.max'          => 'Ảnh không hợp lệ: chỉ được tải tối đa 9 ảnh.',
            'images.*.mimes'      => 'Ảnh không hợp lệ: chỉ chấp nhận ảnh JPG hoặc PNG.',
            'images.*.max'        => 'Ảnh không hợp lệ: mỗi ảnh phải nhỏ hơn hoặc bằng 5MB.',
            'image.mimes'         => 'Ảnh không hợp lệ: chỉ chấp nhận ảnh JPG hoặc PNG.',
            'image.max'           => 'Ảnh không hợp lệ: mỗi ảnh phải nhỏ hơn hoặc bằng 5MB.',
        ];
    }

    private function formatAdminProduct(Product $product, bool $detail = false): array
    {
        $mainImage = $product->images?->firstWhere('is_main', 1) ?: $product->images?->first();
        $image = $mainImage?->image_url ?? $mainImage?->image ?? $product->image ?? null;

        $stock = 0;
        if (Schema::hasColumn('products', 'stock_count')) {
            $stock = (int) ($product->stock_count ?? 0);
        } elseif (Schema::hasColumn('products', 'quantity')) {
            $stock = (int) ($product->quantity ?? 0);
        } elseif (Schema::hasColumn('products', 'stock')) {
            $stock = (int) ($product->stock ?? 0);
        }

        $status = 'active';
        if (Schema::hasColumn('products', 'is_active')) {
            $status = (int) ($product->is_active ?? 1) === 1 ? 'active' : 'out_of_stock';
        } elseif (Schema::hasColumn('products', 'status')) {
            $rawStatus = (string) ($product->status ?? 'active');
            $status = in_array($rawStatus, ['active', 'đang bán', 'dang ban'], true) ? 'active' : 'out_of_stock';
        }

        $data = [
            'raw_id'      => $product->id,
            'id'          => '#EB-' . str_pad((string) $product->id, 5, '0', STR_PAD_LEFT),
            'name'        => $product->name,
            'sku'         => 'EB-' . str_pad((string) $product->id, 5, '0', STR_PAD_LEFT),
            'category'    => $product->category?->name ?: '—',
            'category_id' => $product->category_id,
            'brand'       => $product->brand?->name ?: '—',
            'brand_id'    => $product->brand_id,
            'price'       => $this->money($product->price),
            'price_value' => (float) ($product->price ?? 0),
            'stock'       => $stock,
            'quantity'    => $stock,
            'status'      => $status,
            'image'       => $image,
        ];

        if ($detail) {
            $data['description'] = $product->description ?? '';
            $data['short_description'] = $product->short_description ?? '';
            $data['ingredients'] = $product->ingredients ?? '';
            $data['usage'] = $product->usage ?? '';
            $data['images'] = $product->images?->map(fn($img) => [
                'id'       => $img->id,
                'image'    => $img->image_url ?? $img->image ?? null,
                'is_main'  => (bool) ($img->is_main ?? false),
            ])->values() ?? [];
        }

        return $data;
    }

    private function saveProductDetailFields(
        Product $product,
        array $detailFields
    ): Product {
        $updates = [];

        foreach ($detailFields as $column => $value) {
            if (!Schema::hasColumn('products', $column)) {
                continue;
            }

            $updates[$column] = is_string($value)
                ? trim($value)
                : $value;
        }

        if ($updates !== []) {
            $product->forceFill($updates)->save();
        }

        return Product::with(['brand', 'category', 'images'])
            ->findOrFail($product->id);
    }

    private function adminStats(): array
    {
        $revenue = Schema::hasTable('payments') ? DB::table('payments')->where('status', 'paid')->sum('amount') : 0;
        $orders = Schema::hasTable('orders') ? DB::table('orders')->count() : 0;
        $products = Schema::hasTable('products') ? DB::table('products')->count() : 0;
        $customers = Schema::hasTable('users')
            ? DB::table('users')->where(function ($query) {
                $query->where('role_id', '<>', 1)->orWhereNull('role_id');
            })->count()
            : 0;

        return [
            ['id' => 'revenue', 'label' => 'Tổng doanh thu', 'value' => $this->money($revenue), 'badge' => 'Tổng cộng', 'badgeType' => 'neutral', 'icon' => 'wallet'],
            ['id' => 'orders', 'label' => 'Tổng đơn hàng', 'value' => $this->number($orders), 'badge' => 'Tổng cộng', 'badgeType' => 'neutral', 'icon' => 'bag'],
            ['id' => 'products', 'label' => 'Tổng sản phẩm', 'value' => $this->number($products), 'badge' => 'Tổng cộng', 'badgeType' => 'neutral', 'icon' => 'clipboard'],
            ['id' => 'customers', 'label' => 'Khách hàng', 'value' => $this->number($customers), 'badge' => 'Tổng cộng', 'badgeType' => 'neutral', 'icon' => 'users'],
        ];
    }

    private function money($value): string
    {
        return number_format((float) $value, 0, ',', '.') . 'đ';
    }

    private function number($value): string
    {
        return number_format((float) $value, 0, ',', '.');
    }

    /**
     * Ưu tiên query ?lang=vi|en, sau đó Accept-Language.
     * Không phụ thuộc session nên React đổi VI/EN là API trả đúng ngay.
     */
    private function resolveLocale(Request $request): string
    {
        $rawLanguage = $request->query('lang');

        if (!$rawLanguage) {
            $rawLanguage = $request->header('Accept-Language', App::getLocale());
        }

        $rawLanguage = strtolower(trim((string) $rawLanguage));

        return str_starts_with($rawLanguage, 'en') ? 'en' : 'vi';
    }

    /**
     * Giữ nguyên cả hai cột DB:
     * - name / description        : dữ liệu tiếng Việt gốc
     * - name_en / description_en  : dữ liệu tiếng Anh gốc
     *
     * Đồng thời thêm name_vi, description_vi và gán name/description
     * theo locale để các frontend cũ vẫn hoạt động.
     */
    private function localizeProduct(Product $product, string $locale): void
    {
        $nameVi = trim((string) (
            $product->getRawOriginal('name')
            ?? $product->name
            ?? ''
        ));
        $nameEn = trim((string) (
            $product->getRawOriginal('name_en')
            ?? $product->name_en
            ?? ''
        ));

        $descriptionVi = (string) (
            $product->getRawOriginal('description')
            ?? $product->description
            ?? ''
        );
        $descriptionEn = (string) (
            $product->getRawOriginal('description_en')
            ?? $product->description_en
            ?? ''
        );

        // Alias rõ ràng để React luôn có thể chọn đúng VI/EN.
        $product->setAttribute('name_vi', $nameVi);
        $product->setAttribute('name_en', $nameEn);
        $product->setAttribute('description_vi', $descriptionVi);
        $product->setAttribute('description_en', $descriptionEn);

        // Field mặc định tương thích với code cũ.
        $product->setAttribute(
            'name',
            $locale === 'en' && $nameEn !== '' ? $nameEn : $nameVi
        );
        $product->setAttribute(
            'description',
            $locale === 'en' && trim($descriptionEn) !== ''
                ? $descriptionEn
                : $descriptionVi
        );

        $product->setAttribute('localized_name', $product->name);
        $product->setAttribute('localized_description', $product->description);
    }

    private function applyLocale($collection, string $locale): void
    {
        $collection->each(function ($product) use ($locale) {
            if ($product instanceof Product) {
                $this->localizeProduct($product, $locale);
            }
        });
    }
}
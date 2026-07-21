<?php

namespace App\Http\Controllers;

use App\Models\Category;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;
use Illuminate\Support\Facades\Schema;
use App\Models\Product;

class CategoryController extends Controller
{
    /* ==========================================================
       USER SIDE - giữ chức năng cũ cho trang khách hàng
       ========================================================== */

    /** GET /api/categories */
    public function index(): JsonResponse
    {
        $categories = Category::query()
            ->whereNull('parent_id')
            ->with('children')
            ->inRandomOrder()
            ->take(8)
            ->get();

        $this->applyLocale($categories);

        return response()->json($categories);
    }

    /** GET /api/categories/menu */
    public function menu(): JsonResponse
    {
        $categories = Category::query()
            ->whereNull('parent_id')
            ->with(['children' => function ($query) {
                $query->orderBy('id');
            }])
            ->orderBy('id')
            ->get();

        $this->applyLocale($categories);
        $categories->each(fn ($category) => $this->applyLocale($category->children));

        return response()->json($categories);
    }

    /** GET /api/categories/{id} - nếu phía user đang dùng */
    public function show($id): JsonResponse
    {
        $category = Category::query()->with(['parent', 'children'])->findOrFail($id);

        if (App::getLocale() === 'en' && !empty($category->name_en)) {
            $category->name = $category->name_en;
        }

        return response()->json($category);
    }


    /**
     * GET /api/categories/{id}/products
     * Lấy sản phẩm của danh mục hiện tại và các danh mục con.
     */
    public function products(Request $request, $id): JsonResponse
    {
        $category = Category::query()->find($id);

        if (!$category) {
            return response()->json([
                'success' => false,
                'message' => 'Không tìm thấy danh mục.',
                'data' => [],
                'products' => [],
                'total' => 0,
            ], 404);
        }

        // Bao gồm danh mục hiện tại và các danh mục con trực tiếp.
        $categoryIds = Category::query()
            ->where('parent_id', $id)
            ->pluck('id')
            ->prepend((int) $id)
            ->unique()
            ->values();

        $query = Product::query()
            ->with(['brand', 'category', 'images', 'reviews', 'promotions'])
            ->whereIn('category_id', $categoryIds);

        if (Schema::hasColumn('products', 'is_active')) {
            $query->where('is_active', 1);
        }

        // Lọc thương hiệu: hỗ trợ cả brand và brand_id.
        $brandIds = $request->input('brand', $request->input('brand_id'));
        if (!empty($brandIds)) {
            $brandIds = is_array($brandIds)
                ? $brandIds
                : array_filter(explode(',', (string) $brandIds));

            if (!empty($brandIds)) {
                $query->whereIn('brand_id', $brandIds);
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

        if (App::getLocale() === 'en') {
            $items->transform(function ($product) {
                if (!empty($product->name_en)) {
                    $product->name = $product->name_en;
                }
                if (!empty($product->description_en)) {
                    $product->description = $product->description_en;
                }
                return $product;
            });
        }

        return response()->json([
            'success' => true,
            'category' => [
                'id' => $category->id,
                'name' => App::getLocale() === 'en' && !empty($category->name_en)
                    ? $category->name_en
                    : $category->name,
            ],
            'data' => $items->values(),
            'products' => $items->values(),
            'total' => $result->total(),
            'per_page' => $result->perPage(),
            'current_page' => $result->currentPage(),
            'last_page' => $result->lastPage(),
        ]);
    }

    /* ==========================================================
       ADMIN SIDE - đúng sơ đồ Sequence Diagram
       Boundary/View: Category
       Controller: CategoryController
       Entity: Category
       ========================================================== */

    /* Sơ đồ XemDanhMuc: requestCategoryList() */
    public function requestCategoryList(): JsonResponse
    {
        $danhSachCategory = Category::getAllCategory();

        return response()->json([
            'categories' => $danhSachCategory,
            'data' => $danhSachCategory,
            'danhSachCategory' => $danhSachCategory,
            'total' => $danhSachCategory->count(),
        ]);
    }

    /* Sơ đồ XemDanhMuc: requestDetailCategory(categoryId) */
    public function requestDetailCategory($categoryId): JsonResponse
    {
        $categoryDetail = Category::getCategoryById($categoryId);

        if (!$categoryDetail) {
            return response()->json(['message' => 'Không tìm thấy danh mục.'], 404);
        }

        return response()->json([
            'category' => $categoryDetail,
            'categoryDetail' => $categoryDetail,
            'data' => $categoryDetail,
        ]);
    }

    /* Sơ đồ CậpNhatDanhMuc: getCategory(categoryId) */
    public function getCategory($categoryId): JsonResponse
    {
        $category = Category::findById($categoryId);

        if (!$category) {
            return response()->json(['message' => 'Không tìm thấy danh mục.'], 404);
        }

        return response()->json([
            'category' => $category,
            'data' => $category,
        ]);
    }

    /* Sơ đồ ThêmDanhMuc: submitAddCategory(tenDanhMuc, danhMucCha, trangThai) */
    public function submitAddCategory(Request $request): JsonResponse
    {
        $tenDanhMuc = trim((string) $request->input('name', ''));
        $danhMucCha = $request->input('parent_id');
        $trangThai = $request->input('status', 'active');

        // 7. Kiểm tra trường rỗng
        if ($tenDanhMuc === '') {
            return response()->json([
                'message' => 'Vui lòng điền đầy đủ thông tin.',
            ], 422);
        }

        if ($danhMucCha && !Category::query()->where('id', $danhMucCha)->exists()) {
            return response()->json([
                'message' => 'Danh mục cha không tồn tại.',
            ], 422);
        }

        // 10. checkCategoryExists(tenDanhMuc, danhMucCha)
        if (Category::checkCategoryExists($tenDanhMuc, $danhMucCha)) {
            return response()->json([
                'message' => 'Tên danh mục đã tồn tại.',
            ], 422);
        }

        // 14. saveCategory(tenDanhMuc, danhMucCha, trangThai)
        $saved = Category::saveCategory($tenDanhMuc, $danhMucCha, $trangThai);

        if (!$saved) {
            return response()->json(['message' => 'Thêm danh mục thất bại.'], 500);
        }

        return response()->json([
            'message' => 'Thêm danh mục thành công.',
            'success' => true,
        ], 201);
    }

    /* Sơ đồ CậpNhatDanhMuc: submitUpdateCategory(categoryId, name, image, parentid, status) */
    public function submitUpdateCategory(Request $request, $categoryId): JsonResponse
    {
        $name = trim((string) $request->input('name', ''));
        $image = $request->input('image');
        $parentid = $request->input('parent_id');
        $status = $request->input('status', 'active');

        // 10. Kiểm tra trường bắt buộc không rỗng
        if ($name === '') {
            return response()->json([
                'message' => 'Vui lòng điền đầy đủ thông tin bắt buộc.',
            ], 422);
        }

        if (!Category::query()->where('id', $categoryId)->exists()) {
            return response()->json(['message' => 'Không tìm thấy danh mục.'], 404);
        }

        if ($parentid && (int) $parentid === (int) $categoryId) {
            return response()->json([
                'message' => 'Danh mục cha không được trùng với chính nó.',
            ], 422);
        }

        if ($parentid && !Category::query()->where('id', $parentid)->exists()) {
            return response()->json([
                'message' => 'Danh mục cha không tồn tại.',
            ], 422);
        }

        if (Category::checkCategoryExists($name, $parentid, $categoryId)) {
            return response()->json([
                'message' => 'Tên danh mục đã tồn tại.',
            ], 422);
        }

        // 13. updateCategory(categoryId, name, image, parentid, status)
        $updated = Category::updateCategory($categoryId, $name, $image, $parentid, $status);

        if (!$updated) {
            return response()->json(['message' => 'Cập nhật danh mục thất bại.'], 500);
        }

        return response()->json([
            'message' => 'Cập nhật danh mục thành công.',
            'success' => true,
        ]);
    }

    /* Sơ đồ XoaDanhMuc: requestDeleteCategory(categoryId) */
    public function requestDeleteCategory($categoryId): JsonResponse
    {
        // 3. checkHasProductsOrChildren(categoryId)
        $result = Category::checkHasProductsOrChildren($categoryId);

        if (!$result['exists']) {
            return response()->json(['message' => 'Không tìm thấy danh mục.'], 404);
        }

        if ($result['has_blocker']) {
            return response()->json([
                'message' => $result['message'],
                'result' => $result,
            ], 422);
        }

        // 7. Trả về xác nhận xoá
        return response()->json([
            'message' => 'Trả về xác nhận xoá.',
            'canDelete' => true,
            'result' => $result,
            'category' => $result['category'],
        ]);
    }

    /* Sơ đồ XoaDanhMuc: confirmDeleteCategory(categoryId) */
    public function confirmDeleteCategory($categoryId): JsonResponse
    {
        $result = Category::checkHasProductsOrChildren($categoryId);

        if (!$result['exists']) {
            return response()->json(['message' => 'Không tìm thấy danh mục.'], 404);
        }

        if ($result['has_blocker']) {
            return response()->json([
                'message' => $result['message'],
                'result' => $result,
            ], 422);
        }

        // 11. deleteCategory(categoryId)
        $deleted = Category::deleteCategory($categoryId);

        if (!$deleted) {
            return response()->json(['message' => 'Xoá danh mục thất bại.'], 500);
        }

        // 13. refreshCategory()
        $danhSachCategory = Category::getAllCategory();

        return response()->json([
            'message' => 'Đã xoá danh mục.',
            'success' => true,
            'categories' => $danhSachCategory,
            'data' => $danhSachCategory,
        ]);
    }

    /* Sơ đồ TimKiemDanhMuc: searchCategory(keyword) */
    public function searchCategory($keyword = ''): JsonResponse
    {
        $keyword = trim((string) $keyword);

        // 4. Kiểm tra keyword rỗng
        if ($keyword === '') {
            return response()->json([
                'message' => 'Vui lòng nhập từ khoá để tìm kiếm.',
                'categories' => [],
                'data' => [],
            ], 422);
        }

        // 8. findByName(keyword)
        $danhSachCategory = Category::findByName($keyword);

        if ($danhSachCategory->isEmpty()) {
            return response()->json([
                'message' => 'Không tìm thấy.',
                'categories' => [],
                'data' => [],
                'danhSachCategory' => [],
            ]);
        }

        return response()->json([
            'message' => 'Danh sách danh mục.',
            'categories' => $danhSachCategory,
            'data' => $danhSachCategory,
            'danhSachCategory' => $danhSachCategory,
            'total' => $danhSachCategory->count(),
        ]);
    }

    /* ==========================================================
       Alias giữ tương thích nếu code cũ còn gọi tên cũ
       ========================================================== */

    public function categories(): JsonResponse
    {
        return $this->requestCategoryList();
    }

    public function createCategory(Request $request): JsonResponse
    {
        return $this->submitAddCategory($request);
    }

    public function updateCategory(Request $request, $id): JsonResponse
    {
        return $this->submitUpdateCategory($request, $id);
    }

    public function deleteCategory($id): JsonResponse
    {
        return $this->confirmDeleteCategory($id);
    }

    private function applyLocale($collection): void
    {
        if (App::getLocale() !== 'en') {
            return;
        }

        $collection->transform(function ($category) {
            if (!empty($category->name_en)) {
                $category->name = $category->name_en;
            }
            return $category;
        });
    }
}
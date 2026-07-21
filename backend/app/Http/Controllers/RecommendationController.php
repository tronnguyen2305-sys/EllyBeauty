<?php

namespace App\Http\Controllers;

use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class RecommendationController extends Controller
{
    private function getUserIdFromRequest(Request $request): ?int
    {
        if ($request->user()) {
            return (int) $request->user()->id;
        }

        $token = $request->bearerToken();

        if (
            $token &&
            Schema::hasTable('users') &&
            Schema::hasColumn('users', 'api_token')
        ) {
            $userId = DB::table('users')
                ->where('api_token', $token)
                ->value('id');

            return $userId ? (int) $userId : null;
        }

        return null;
    }

    private function productQuery()
    {
        $query = Product::with(['images', 'brand', 'promotions']);

        if (Schema::hasColumn('products', 'is_active')) {
            $query->where('is_active', 1);
        }

        return $query;
    }

    public function index(Request $request)
    {
        $userId = $this->getUserIdFromRequest($request);

        $limit = (int) $request->query('limit', 80);
        $limit = max(20, min(120, $limit));

        $categoryReasons = [];
        $productReasons = [];
        $productScores = [];

        $addCategoryReason = function ($categoryId, $reason, $score) use (&$categoryReasons) {
            if (!$categoryId) return;

            $categoryId = (int) $categoryId;

            if (!isset($categoryReasons[$categoryId])) {
                $categoryReasons[$categoryId] = [
                    'reasons' => [],
                    'score' => 0,
                ];
            }

            if (!in_array($reason, $categoryReasons[$categoryId]['reasons'])) {
                $categoryReasons[$categoryId]['reasons'][] = $reason;
            }

            $categoryReasons[$categoryId]['score'] += $score;
        };

        /*
    |--------------------------------------------------------------------------
    | 1. Lấy danh mục từ sản phẩm đã mua
    |--------------------------------------------------------------------------
    */
        if (
            $userId &&
            Schema::hasTable('orders') &&
            Schema::hasTable('order_items') &&
            Schema::hasTable('products') &&
            Schema::hasColumn('orders', 'user_id') &&
            Schema::hasColumn('order_items', 'order_id') &&
            Schema::hasColumn('order_items', 'product_id') &&
            Schema::hasColumn('products', 'category_id')
        ) {
            $purchasedCategoryIds = DB::table('order_items')
                ->join('orders', 'order_items.order_id', '=', 'orders.id')
                ->join('products', 'order_items.product_id', '=', 'products.id')
                ->where('orders.user_id', $userId)
                ->whereNotNull('products.category_id')
                ->pluck('products.category_id')
                ->unique()
                ->values();

            foreach ($purchasedCategoryIds as $categoryId) {
                $addCategoryReason(
                    $categoryId,
                    'Cùng danh mục với sản phẩm bạn từng mua',
                    90
                );
            }
        }

        /*
    |--------------------------------------------------------------------------
    | 2. Lấy danh mục từ lịch sử tìm kiếm
    |--------------------------------------------------------------------------
    */
        if (
            $userId &&
            Schema::hasTable('search_histories') &&
            Schema::hasTable('products') &&
            Schema::hasColumn('products', 'category_id')
        ) {
            $keywords = DB::table('search_histories')
                ->where('user_id', $userId)
                ->whereNotNull('keyword')
                ->orderByDesc('created_at')
                ->limit(10)
                ->pluck('keyword')
                ->map(function ($keyword) {
                    return trim($keyword);
                })
                ->filter()
                ->unique()
                ->values();

            $searchColumns = [];

            foreach (['name', 'name_vi', 'name_en', 'description'] as $column) {
                if (Schema::hasColumn('products', $column)) {
                    $searchColumns[] = $column;
                }
            }

            if ($keywords->isNotEmpty() && count($searchColumns) > 0) {
                $searchedCategoryIds = DB::table('products')
                    ->select('category_id')
                    ->whereNotNull('category_id')
                    ->when(Schema::hasColumn('products', 'is_active'), function ($query) {
                        $query->where('is_active', 1);
                    })
                    ->where(function ($query) use ($keywords, $searchColumns) {
                        foreach ($keywords as $keywordIndex => $keyword) {
                            foreach ($searchColumns as $columnIndex => $column) {
                                if ($keywordIndex === 0 && $columnIndex === 0) {
                                    $query->where($column, 'LIKE', "%{$keyword}%");
                                } else {
                                    $query->orWhere($column, 'LIKE', "%{$keyword}%");
                                }
                            }
                        }
                    })
                    ->pluck('category_id')
                    ->unique()
                    ->values();

                foreach ($searchedCategoryIds as $categoryId) {
                    $addCategoryReason(
                        $categoryId,
                        'Cùng danh mục với sản phẩm bạn đã tìm kiếm',
                        80
                    );
                }
            }
        }

        /*
    |--------------------------------------------------------------------------
    | 3. Lấy danh mục từ AI phân tích da
    |--------------------------------------------------------------------------
    */
        if (
            Schema::hasTable('ai_recommendations') &&
            Schema::hasTable('products') &&
            Schema::hasColumn('ai_recommendations', 'product_id') &&
            Schema::hasColumn('products', 'category_id')
        ) {
            $analysisIds = collect();

            $analysisId = $request->query('analysis_id');

            if ($analysisId) {
                $analysisIds = collect([(int) $analysisId]);
            } elseif ($userId) {
                $possibleAnalysisTables = [
                    'skin_analyses',
                    'skin_analysis',
                    'ai_analyses',
                ];

                foreach ($possibleAnalysisTables as $table) {
                    if (
                        Schema::hasTable($table) &&
                        Schema::hasColumn($table, 'user_id')
                    ) {
                        $analysisIds = DB::table($table)
                            ->where('user_id', $userId)
                            ->orderByDesc('id')
                            ->limit(5)
                            ->pluck('id');

                        break;
                    }
                }
            }

            if ($analysisIds->isNotEmpty()) {
                $aiCategoryRows = DB::table('ai_recommendations')
                    ->join('products', 'ai_recommendations.product_id', '=', 'products.id')
                    ->whereIn('ai_recommendations.analysis_id', $analysisIds)
                    ->whereNotNull('products.category_id')
                    ->select(
                        'products.category_id',
                        DB::raw('MAX(ai_recommendations.score) as max_score')
                    )
                    ->groupBy('products.category_id')
                    ->get();

                foreach ($aiCategoryRows as $row) {
                    $addCategoryReason(
                        $row->category_id,
                        'Cùng danh mục với sản phẩm phù hợp tình trạng da của bạn',
                        100 + ((float) ($row->max_score ?? 0) * 10)
                    );
                }
            }
        }
        /*
    |--------------------------------------------------------------------------
    | 4. Mở rộng danh mục: lấy cả danh mục cha, danh mục con, danh mục cùng nhóm
    |--------------------------------------------------------------------------
    */
        $expandCategoryIds = function ($categoryIds) {
            $ids = collect($categoryIds)
                ->filter()
                ->map(function ($id) {
                    return (int) $id;
                })
                ->unique()
                ->values();

            if ($ids->isEmpty()) {
                return [];
            }

            if (
                !Schema::hasTable('categories') ||
                !Schema::hasColumn('categories', 'parent_id')
            ) {
                return $ids->all();
            }

            /*
            | Nếu category hiện tại là danh mục con:
            | lấy parent_id để gom thêm các category anh em.
            */
            $parentIds = DB::table('categories')
                ->whereIn('id', $ids)
                ->whereNotNull('parent_id')
                ->pluck('parent_id');

            /*
            | Nếu category hiện tại là danh mục cha:
            | lấy luôn các category con.
            */
            $parentAndCurrentIds = $ids
                ->merge($parentIds)
                ->unique()
                ->values();

            $childrenIds = DB::table('categories')
                ->whereIn('parent_id', $parentAndCurrentIds)
                ->pluck('id');

            return $ids
                ->merge($parentIds)
                ->merge($childrenIds)
                ->filter()
                ->unique()
                ->values()
                ->all();
        };

        /*
    |--------------------------------------------------------------------------
    | 5. Nếu chưa có dữ liệu cá nhân thì random sản phẩm
    |--------------------------------------------------------------------------
    */
        if (empty($categoryReasons)) {
            $products = $this->productQuery()
                ->inRandomOrder()
                ->limit($limit)
                ->get()
                ->map(function ($product) {
                    $product->recommend_score = 0;
                    $product->recommend_reason = 'Gợi ý ngẫu nhiên cho bạn';
                    $product->recommend_reasons = ['Gợi ý ngẫu nhiên cho bạn'];

                    return $product;
                });

            return response()->json($products);
        }

        /*
    |--------------------------------------------------------------------------
    | 6. Lấy TẤT CẢ sản phẩm cùng danh mục đã mua / đã tìm / phù hợp da
    |    Có mở rộng sang danh mục cha/con để không bị quá ít sản phẩm
    |--------------------------------------------------------------------------
    */
        $baseCategoryIds = array_keys($categoryReasons);
        $expandedCategoryIds = $expandCategoryIds($baseCategoryIds);

        $recommendedProducts = $this->productQuery()
            ->whereIn('category_id', $expandedCategoryIds)
            ->get()
            ->map(function ($product) use ($categoryReasons, $baseCategoryIds) {
                $categoryData = $categoryReasons[$product->category_id] ?? null;

                if ($categoryData) {
                    $product->recommend_score = $categoryData['score'] ?? 0;
                    $product->recommend_reason = $categoryData['reasons'][0] ?? 'Sản phẩm cùng danh mục phù hợp với bạn';
                    $product->recommend_reasons = $categoryData['reasons'] ?? [];
                } else {
                    /*
                    | Sản phẩm thuộc danh mục cha/con/cùng nhóm
                    */
                    $product->recommend_score = 50;
                    $product->recommend_reason = 'Cùng nhóm danh mục với sản phẩm bạn quan tâm';
                    $product->recommend_reasons = ['Cùng nhóm danh mục với sản phẩm bạn quan tâm'];
                }

                return $product;
            })
            ->sortByDesc(function ($product) {
                return $product->recommend_score;
            })
            ->take($limit)
            ->values();

        return response()->json($recommendedProducts);

    
    }

    public function trackView(Request $request, $productId)
    {
        if (!Schema::hasTable('product_views')) {
            return response()->json([
                'success' => false,
                'message' => 'Chưa tạo bảng product_views',
            ], 500);
        }

        $userId = $this->getUserIdFromRequest($request);

        DB::table('product_views')->insert([
            'user_id' => $userId,
            'product_id' => (int) $productId,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Đã lưu lịch sử xem sản phẩm',
        ]);
    }

    public function trackSearch(Request $request)
    {
        $request->validate([
            'keyword' => 'required|string|max:255',
        ]);

        if (!Schema::hasTable('search_histories')) {
            return response()->json([
                'success' => false,
                'message' => 'Chưa tạo bảng search_histories',
            ], 500);
        }

        $userId = $this->getUserIdFromRequest($request);

        DB::table('search_histories')->insert([
            'user_id' => $userId,
            'keyword' => trim($request->keyword),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Đã lưu lịch sử tìm kiếm',
        ]);
    }
}

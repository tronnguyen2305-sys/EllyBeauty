<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class PublicPromotionController extends Controller
{
    /**
     * Danh sách khuyến mãi công khai lấy trực tiếp từ bảng promotions.
     * GET /api/promotions
     */
    public function index(Request $request): JsonResponse
    {
        $now = Carbon::now();

        $promotions = DB::table('promotions as p')
            ->leftJoin('promotion_products as pp', 'pp.promotion_id', '=', 'p.id')
            ->select([
                'p.id',
                'p.name',
                'p.discount_value',
                'p.start_date',
                'p.end_date',
                DB::raw('COUNT(DISTINCT pp.product_id) AS product_count'),
            ])
            ->groupBy(
                'p.id',
                'p.name',
                'p.discount_value',
                'p.start_date',
                'p.end_date'
            )
            ->orderByDesc('p.start_date')
            ->get()
            ->map(function ($promotion) use ($now) {
                return [
                    'id' => (int) $promotion->id,
                    'name' => $promotion->name,
                    'discount_value' => (float) $promotion->discount_value,
                    'start_date' => $promotion->start_date,
                    'end_date' => $promotion->end_date,
                    'product_count' => (int) $promotion->product_count,
                    'status' => $this->resolveStatus(
                        $promotion->start_date,
                        $promotion->end_date,
                        $now
                    ),
                ];
            })
            ->values();

        return response()->json([
            'promotions' => $promotions,
        ]);
    }

    /**
     * Danh sách sản phẩm thuộc một chương trình khuyến mãi.
     * GET /api/promotions/{promotionId}/products
     */
    public function products(Request $request, int $promotionId): JsonResponse
    {
        $promotion = DB::table('promotions')->where('id', $promotionId)->first();

        if (!$promotion) {
            return response()->json([
                'message' => 'Không tìm thấy chương trình khuyến mãi.',
            ], 404);
        }

        $language = strtolower((string) $request->query('lang', 'vi'));
        $useEnglish = str_starts_with($language, 'en');

        $productRows = DB::table('products as p')
            ->join('promotion_products as pp', 'pp.product_id', '=', 'p.id')
            ->leftJoin('brands as b', 'b.id', '=', 'p.brand_id')
            ->leftJoin('categories as c', 'c.id', '=', 'p.category_id')
            ->where('pp.promotion_id', $promotionId)
            ->where('p.is_active', 1)
            ->select([
                'p.id',
                'p.category_id',
                'p.brand_id',
                'p.name',
                'p.name_en',
                'p.price',
                'p.quantity',
                'p.sold_count',
                'p.stock_count',
                'p.description',
                'p.description_en',
                'p.is_active',
                'b.name as brand_name',
                'c.name as category_name',
                'c.name_en as category_name_en',
            ])
            ->orderByDesc('p.sold_count')
            ->get();

        $productIds = $productRows
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();

        $imagesByProduct = empty($productIds)
            ? collect()
            : DB::table('product_images')
                ->whereIn('product_id', $productIds)
                ->orderByDesc('is_main')
                ->orderBy('id')
                ->get()
                ->groupBy('product_id');

        $reviewsByProduct = empty($productIds)
            ? collect()
            : DB::table('reviews')
                ->whereIn('product_id', $productIds)
                ->select(['id', 'product_id', 'user_id', 'rating', 'comment', 'created_at'])
                ->get()
                ->groupBy('product_id');

        $promotionPayload = [
            'id' => (int) $promotion->id,
            'name' => $promotion->name,
            'discount_value' => (float) $promotion->discount_value,
            'discount_type' => 'amount',
            'start_date' => $promotion->start_date,
            'end_date' => $promotion->end_date,
            'status' => $this->resolveStatus(
                $promotion->start_date,
                $promotion->end_date,
                Carbon::now()
            ),
        ];

        $products = $productRows->map(function ($product) use (
            $useEnglish,
            $imagesByProduct,
            $reviewsByProduct,
            $promotionPayload
        ) {
            $productImages = collect($imagesByProduct->get($product->id, []))
                ->map(fn ($image) => [
                    'id' => (int) $image->id,
                    'product_id' => (int) $image->product_id,
                    'image_url' => $image->image_url,
                    'is_main' => (bool) $image->is_main,
                ])
                ->values();

            $reviews = collect($reviewsByProduct->get($product->id, []))
                ->map(fn ($review) => [
                    'id' => (int) $review->id,
                    'user_id' => $review->user_id ? (int) $review->user_id : null,
                    'product_id' => (int) $review->product_id,
                    'rating' => (int) $review->rating,
                    'comment' => $review->comment,
                    'created_at' => $review->created_at,
                ])
                ->values();

            $localizedName = $useEnglish && trim((string) $product->name_en) !== ''
                ? $product->name_en
                : $product->name;

            $localizedDescription = $useEnglish && trim((string) $product->description_en) !== ''
                ? $product->description_en
                : $product->description;

            $localizedCategory = $useEnglish && trim((string) $product->category_name_en) !== ''
                ? $product->category_name_en
                : $product->category_name;

            return [
                'id' => (int) $product->id,
                'category_id' => $product->category_id ? (int) $product->category_id : null,
                'brand_id' => $product->brand_id ? (int) $product->brand_id : null,
                'name' => $localizedName,
                'name_vi' => $product->name,
                'name_en' => $product->name_en,
                'price' => (float) $product->price,
                'quantity' => (int) ($product->quantity ?? 0),
                'sold_count' => (int) ($product->sold_count ?? 0),
                'stock_count' => (int) ($product->stock_count ?? 0),
                'description' => $localizedDescription,
                'description_vi' => $product->description,
                'description_en' => $product->description_en,
                'is_active' => (bool) $product->is_active,
                'brand_name' => $product->brand_name,
                'category_name' => $localizedCategory,
                'brand' => $product->brand_id ? [
                    'id' => (int) $product->brand_id,
                    'name' => $product->brand_name,
                ] : null,
                'category' => $product->category_id ? [
                    'id' => (int) $product->category_id,
                    'name' => $localizedCategory,
                    'name_vi' => $product->category_name,
                    'name_en' => $product->category_name_en,
                ] : null,
                'images' => $productImages,
                'image' => $productImages->first()['image_url'] ?? null,
                'reviews' => $reviews,
                'promotions' => [$promotionPayload],
            ];
        })->values();

        return response()->json([
            'promotion' => array_merge($promotionPayload, [
                'product_count' => $products->count(),
            ]),
            'products' => $products,
        ]);
    }

    private function resolveStatus($startDate, $endDate, Carbon $now): string
    {
        $start = $startDate ? Carbon::parse($startDate) : null;
        $end = $endDate ? Carbon::parse($endDate) : null;

        if ($start && $now->lt($start)) {
            return 'upcoming';
        }

        if ($end && $now->gt($end)) {
            return 'ended';
        }

        return 'active';
    }
}

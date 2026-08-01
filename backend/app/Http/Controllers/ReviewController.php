<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductReview;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;

/**
 * Boundary/Controller: Đánh giá sản phẩm (Product Review).
 * - index()   : danh sách đánh giá của 1 sản phẩm (mới nhất trước), kèm tóm tắt số sao.
 * - summary() : tóm tắt điểm trung bình + số lượt đánh giá + phân bố theo từng mức sao.
 * - store()   : gửi đánh giá mới (yêu cầu đăng nhập, chỉ cho phép 1 lần / sản phẩm).
 */
class ReviewController extends Controller
{
    private function formatReview(ProductReview $review): array
    {
        return [
            'id'                    => $review->id,
            'rating'                => (int) $review->rating,
            'comment'               => $review->comment,
            'is_verified_purchase'  => (bool) $review->is_verified_purchase,
            'created_at'            => optional($review->created_at)->toIso8601String(),
            'user' => [
                'id'     => $review->user?->id,
                'name'   => $review->user?->name ?? 'Khách hàng Elly',
                'avatar' => $review->user?->avatar,
            ],
        ];
    }

    private function buildSummary(int $productId): array
    {
        $reviews = ProductReview::where('product_id', $productId)->get(['rating']);
        $total   = $reviews->count();

        $breakdown = [5 => 0, 4 => 0, 3 => 0, 2 => 0, 1 => 0];
        foreach ($reviews as $review) {
            $star = (int) $review->rating;
            if (isset($breakdown[$star])) {
                $breakdown[$star]++;
            }
        }

        return [
            'average'   => $total > 0 ? round((float) $reviews->avg('rating'), 1) : 0,
            'total'     => $total,
            'breakdown' => $breakdown,
        ];
    }

    /**
     * GET /api/products/{productId}/reviews
     * Mặc định trả 3 đánh giá mới nhất (dùng cho trang chi tiết sản phẩm).
     * Truyền ?all=1 (hoặc per_page lớn hơn) để lấy danh sách đầy đủ có phân trang
     * cho nút "Xem tất cả".
     */
    public function index(Request $request, int $productId): JsonResponse
    {
        $product = Product::find($productId);

        if (!$product) {
            return response()->json(['message' => 'Không tìm thấy sản phẩm.'], 404);
        }

        $showAll = $request->boolean('all');
        $perPage = $showAll
            ? min((int) $request->input('per_page', 10), 50)
            : 3;

        $paginator = ProductReview::with('user:id,name,avatar')
            ->where('product_id', $productId)
            ->orderByDesc('created_at')
            ->paginate($perPage, ['*'], 'page', (int) $request->input('page', 1));

        $formatted = collect($paginator->items())->map(fn ($r) => $this->formatReview($r));

        return response()->json([
            'data'         => $formatted->values(),
            'summary'      => $this->buildSummary($productId),
            'current_page' => $paginator->currentPage(),
            'last_page'    => $paginator->lastPage(),
            'total'        => $paginator->total(),
            'per_page'     => $paginator->perPage(),
        ]);
    }

    /**
     * Kiểm tra người dùng đã mua & nhận hàng thành công sản phẩm này chưa
     * (đơn hàng ở trạng thái "completed"), dùng để gắn nhãn "Đã mua hàng"
     * và làm điều kiện cho phép gửi đánh giá.
     */
    private function hasVerifiedPurchase(int $userId, int $productId): ?int
    {
        $orderItem = OrderItem::query()
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->where('order_items.product_id', $productId)
            ->where('orders.user_id', $userId)
            ->whereIn('orders.status', ['completed', 'success', 'done'])
            ->orderByDesc('orders.id')
            ->value('orders.id');

        return $orderItem ? (int) $orderItem : null;
    }

    /**
     * POST /api/products/{productId}/reviews
     * Yêu cầu đăng nhập. Mỗi người dùng chỉ được đánh giá 1 lần / sản phẩm
     * và chỉ khi đã mua + nhận hàng thành công (giống cơ chế của Shopee).
     */
    public function store(Request $request, int $productId): JsonResponse
    {
        $product = Product::find($productId);

        if (!$product) {
            return response()->json(['message' => 'Không tìm thấy sản phẩm.'], 404);
        }

        $user = Auth::user();

        $validator = Validator::make($request->all(), [
            'rating'  => ['required', 'integer', 'min:1', 'max:5'],
            'comment' => ['nullable', 'string', 'max:1000'],
        ], [
            'rating.required' => 'Vui lòng chọn số sao đánh giá.',
            'rating.min'      => 'Số sao đánh giá phải từ 1 đến 5.',
            'rating.max'      => 'Số sao đánh giá phải từ 1 đến 5.',
            'comment.max'     => 'Nội dung đánh giá tối đa 1000 ký tự.',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors'  => $validator->errors(),
            ], 422);
        }

        $already = ProductReview::where('product_id', $productId)
            ->where('user_id', $user->id)
            ->exists();

        if ($already) {
            return response()->json([
                'message' => 'Bạn đã đánh giá sản phẩm này rồi.',
            ], 409);
        }

        $orderId = $this->hasVerifiedPurchase($user->id, $productId);

        if (!$orderId) {
            return response()->json([
                'message' => 'Bạn cần mua và nhận sản phẩm thành công trước khi đánh giá.',
            ], 403);
        }

        $review = ProductReview::create([
            'product_id'            => $productId,
            'user_id'                => $user->id,
            'order_id'               => $orderId,
            'rating'                 => (int) $request->input('rating'),
            'comment'                => $request->input('comment'),
            'is_verified_purchase'   => true,
        ]);

        $review->load('user:id,name,avatar');

        return response()->json([
            'message' => 'Cảm ơn bạn đã đánh giá sản phẩm!',
            'data'    => $this->formatReview($review),
            'summary' => $this->buildSummary($productId),
        ], 201);
    }

    /**
     * GET /api/products/{productId}/reviews/eligibility
     * Cho frontend biết người dùng hiện tại có thể gửi đánh giá hay không
     * (đã đăng nhập, đã mua hàng, chưa đánh giá trước đó).
     */
    public function eligibility(int $productId): JsonResponse
    {
        $user = Auth::user();

        $alreadyReviewed = ProductReview::where('product_id', $productId)
            ->where('user_id', $user->id)
            ->exists();

        $orderId = $this->hasVerifiedPurchase($user->id, $productId);

        return response()->json([
            'can_review'        => !$alreadyReviewed && (bool) $orderId,
            'already_reviewed'  => $alreadyReviewed,
            'has_purchased'     => (bool) $orderId,
        ]);
    }
}

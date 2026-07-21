<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;

use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Product;
use App\Models\Voucher;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Http\JsonResponse;

class CartController extends Controller
{
    /**
     * Lấy giỏ hàng của user hiện tại (kèm items + sản phẩm + ảnh)
     */
    public function index(): JsonResponse
    {
        $user = Auth::user();

        $cart = Cart::with([
            'items.product.images',
            'items.product.colors',
            'items.color',
        ])->firstOrCreate(['user_id' => $user->id]);

        $items = $cart->items->map(function ($item) {
            $product = $item->product;
            $image = $product->images->first()?->image_url ?? null;

            return [
                'id'          => $item->id,
                'product_id'  => $product->id,
                'name'        => $product->name,
                'description' => $product->description,
                'price'       => (float) $product->price,
                'quantity'    => $item->quantity,
                'image'       => $image,
                'color'       => $item->color?->color_name ?? null,
                'color_id'    => $item->color_id,
                'subtotal'    => (float) $product->price * $item->quantity,
            ];
        });

        $subtotal  = $items->sum('subtotal');
        $shipping  = $subtotal >= 500000 ? 0 : 30000;
        $discount  = 0;
        $total     = $subtotal + $shipping - $discount;

        return response()->json([
            'success' => true,
            'data'    => [
                'cart_id'  => $cart->id,
                'items'    => $items->values(),
                'summary'  => [
                    'subtotal'  => $subtotal,
                    'shipping'  => $shipping,
                    'discount'  => $discount,
                    'total'     => $total,
                ],
            ],
        ]);
    }

    /**
     * Thêm sản phẩm vào giỏ hàng
     */
   public function addItem(Request $request): JsonResponse
{
    $request->validate([
        'product_id' => 'required|exists:products,id',
        'quantity'   => 'integer|min:1',
        'color_id'   => 'nullable|exists:product_colors,id',
    ]);

    $user = $request->user();

    if (!$user) {
        return response()->json([
            'success' => false,
            'message' => 'Bạn cần đăng nhập để thêm sản phẩm vào giỏ hàng.',
        ], 401);
    }

    $cart = Cart::firstOrCreate(['user_id' => $user->id]);

    $product = Product::findOrFail($request->product_id);
    $qty = $request->quantity ?? 1;

    $stockColumn = $this->productStockColumn();
    $availableStock = (int) ($product->{$stockColumn} ?? 0);

    if ($availableStock < $qty) {
        return response()->json([
            'success' => false,
            'message' => 'Sản phẩm không đủ số lượng trong kho.',
        ], 422);
    }

    $existing = CartItem::where('cart_id', $cart->id)
        ->where('product_id', $request->product_id)
        ->where('color_id', $request->color_id)
        ->first();

    if ($existing) {
        $newQty = $existing->quantity + $qty;

        if ($availableStock < $newQty) {
            return response()->json([
                'success' => false,
                'message' => 'Không thể thêm, vượt quá tồn kho.',
            ], 422);
        }

        $existing->update(['quantity' => $newQty]);
    } else {
        CartItem::create([
            'cart_id'    => $cart->id,
            'product_id' => $request->product_id,
            'color_id'   => $request->color_id,
            'quantity'   => $qty,
        ]);
    }

    return response()->json([
        'success' => true,
        'message' => 'Đã thêm sản phẩm vào giỏ hàng.',
    ]);
}
    /**
     * Cập nhật số lượng sản phẩm trong giỏ
     */
    public function updateItem(Request $request, int $itemId): JsonResponse
    {
        $request->validate([
            'quantity' => 'required|integer|min:1',
        ]);

        $user = Auth::user();
        $cart = Cart::where('user_id', $user->id)->firstOrFail();

        $item = CartItem::where('id', $itemId)
            ->where('cart_id', $cart->id)
            ->firstOrFail();

        $product = Product::findOrFail($item->product_id);

        $stockColumn = $this->productStockColumn();
        $availableStock = (int) ($product->{$stockColumn} ?? 0);

        if ($availableStock < $request->quantity) {
            return response()->json([
                'success' => false,
                'message' => 'Số lượng yêu cầu vượt quá tồn kho (' . $availableStock . ').',
            ], 422);
        }

        $item->update(['quantity' => $request->quantity]);

        return response()->json([
            'success' => true,
            'message' => 'Đã cập nhật số lượng.',
        ]);
    }

    /**
     * Xóa sản phẩm khỏi giỏ hàng
     */
    public function removeItem(int $itemId): JsonResponse
    {
        $user = Auth::user();
        $cart = Cart::where('user_id', $user->id)->firstOrFail();

        $item = CartItem::where('id', $itemId)
            ->where('cart_id', $cart->id)
            ->firstOrFail();

        $item->delete();

        return response()->json([
            'success' => true,
            'message' => 'Đã xóa sản phẩm khỏi giỏ hàng.',
        ]);
    }

    private function productStockColumn(): string
    {
        foreach (['stock_count', 'quantity', 'stock'] as $column) {
            if (Schema::hasColumn('products', $column)) {
                return $column;
            }
        }

        throw new \RuntimeException('Bảng products chưa có cột số lượng tồn kho.');
    }

    /**
     * Áp dụng mã khuyến mãi (voucher)
     */
    public function applyVoucher(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => 'required|string|max:100',
            'subtotal' => 'required|numeric|min:0',
        ]);

        $query = DB::table('vouchers')
            ->whereRaw('UPPER(code) = ?', [mb_strtoupper(trim($validated['code']))]);

        if (Schema::hasColumn('vouchers', 'status')) {
            $query->where(function ($statusQuery) {
                $statusQuery->where('status', 1)->orWhere('status', 'active');
            });
        } elseif (Schema::hasColumn('vouchers', 'is_active')) {
            $query->where('is_active', 1);
        }

        $voucher = $query->first();

        if (! $voucher) {
            return response()->json([
                'success' => false,
                'message' => 'Mã khuyến mãi không tồn tại hoặc đã bị khóa.',
            ], 422);
        }

        $now = now('Asia/Ho_Chi_Minh');
        $startDate = $voucher->start_date ?? null;
        $endDate = $voucher->expired_at ?? $voucher->end_date ?? null;

        if (($startDate && $now->lt($startDate)) || ($endDate && $now->gt($endDate))) {
            return response()->json([
                'success' => false,
                'message' => 'Mã khuyến mãi chưa đến thời gian sử dụng hoặc đã hết hạn.',
            ], 422);
        }

        $limit = $voucher->quantity ?? $voucher->usage_limit ?? null;
        $used = (int) ($voucher->used_count ?? 0);

        if ($limit !== null && (int) $limit > 0 && $used >= (int) $limit) {
            return response()->json([
                'success' => false,
                'message' => 'Mã khuyến mãi đã hết lượt sử dụng.',
            ], 422);
        }

        $subtotal = (float) $validated['subtotal'];
        $minimum = (float) ($voucher->min_order_value ?? 0);

        if ($subtotal < $minimum) {
            return response()->json([
                'success' => false,
                'message' => 'Đơn hàng tối thiểu ' . number_format($minimum, 0, ',', '.') . 'đ để áp dụng mã này.',
            ], 422);
        }

        $discountValue = (float) ($voucher->discount_value ?? $voucher->amount ?? 0);
        $discountType = $voucher->discount_type ?? 'fixed';

        if ($discountType === 'percent') {
            $discount = $subtotal * $discountValue / 100;
            $maximum = (float) ($voucher->max_discount_value ?? $voucher->max_discount_amount ?? 0);

            if ($maximum > 0) {
                $discount = min($discount, $maximum);
            }
        } else {
            $discount = $discountValue;
        }

        $discount = max(0, min(round($discount), $subtotal));

        return response()->json([
            'success' => true,
            'data' => [
                'voucher_id' => $voucher->id,
                'code' => $voucher->code,
                'discount' => $discount,
                'discount_type' => $discountType,
                'message' => 'Áp dụng mã thành công! Giảm ' . number_format($discount, 0, ',', '.') . 'đ',
            ],
        ]);
    }

}
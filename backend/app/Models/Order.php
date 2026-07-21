<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class Order extends Model
{
    protected $table = 'orders';

    protected $fillable = [
        'user_id',
        'order_code',
        'shipping_name',
        'shipping_phone',
        'shipping_address',
        'total_amount',
        'shipping_fee',
        'discount_amount',
        'voucher_id',
        'voucher_code',
        'coupon_code',
        'status',
        'note',
    ];

    private static function money($value): string
    {
        return number_format((float) $value, 0, ',', '.') . 'đ';
    }

    private static function dateVN($value): string
    {
        if (!$value) return '—';
        return Carbon::parse($value)->format('d/m/Y');
    }

    public static function orderStatus(?string $status): string
    {
        return match ($status) {
            'completed', 'success', 'done' => 'completed',
            'shipping', 'delivering' => 'shipping',
            'processing', 'confirmed' => 'processing',
            'cancelled', 'canceled', 'failed' => 'cancelled',
            default => 'pending',
        };
    }

    public static function paymentStatus(?string $status): string
    {
        return match ($status) {
            'paid', 'success' => 'paid',
            'refunded' => 'refunded',
            'pending' => 'pending',
            default => 'unpaid',
        };
    }

    public static function normalizeOrderStatusInput(string $status): string
    {
        return match ($status) {
            'processing', 'confirmed', 'pending' => 'processing',
            'shipping', 'delivering' => 'shipping',
            'completed', 'success', 'done' => 'completed',
            'cancelled', 'canceled', 'Đã hủy', 'Đã huỷ' => 'cancelled',
            default => $status,
        };
    }

    private static function latestPaymentSubquery()
    {
        return DB::table('payments')
            ->select('order_id', DB::raw('MAX(id) as payment_id'))
            ->groupBy('order_id');
    }

    private static function itemCountsSubquery()
    {
        return DB::table('order_items')
            ->select('order_id', DB::raw('SUM(COALESCE(quantity, 0)) as items_count'))
            ->groupBy('order_id');
    }

    private static function orderListQuery()
    {
        return DB::table('orders as o')
            ->leftJoin('users as u', 'u.id', '=', 'o.user_id')
            ->leftJoinSub(self::itemCountsSubquery(), 'oi', 'oi.order_id', '=', 'o.id')
            ->leftJoinSub(self::latestPaymentSubquery(), 'lp', 'lp.order_id', '=', 'o.id')
            ->leftJoin('payments as p', 'p.id', '=', 'lp.payment_id')
            ->leftJoin('payment_methods as pm', 'pm.id', '=', 'p.method_id')
            ->select(
                'o.id',
                'o.order_code',
                'o.shipping_name',
                'o.shipping_phone',
                'o.shipping_address',
                'u.name as user_name',
                'u.email as user_email',
                'o.created_at',
                'o.total_amount',
                'o.status',
                'p.status as payment_status',
                'p.method_id',
                'pm.name as payment_method',
                DB::raw('COALESCE(oi.items_count, 0) as items_count')
            );
    }

    public static function formatOrderRow($o): array
    {
        return [
            'raw_id' => $o->id,
            'id' => '#' . ($o->order_code ?: 'DH-' . $o->id),
            'customer' => $o->shipping_name ?: $o->user_name ?: 'Khách hàng',
            'email' => $o->user_email ?? null,
            'phone' => $o->shipping_phone ?: '—',
            'address' => $o->shipping_address ?: '—',
            'date' => self::dateVN($o->created_at),
            'items' => (int) ($o->items_count ?? 0),
            'total' => self::money($o->total_amount ?? 0),
            'status' => self::orderStatus($o->status),
            'payment' => self::paymentStatus($o->payment_status ?? null),
            'paymentMethodId' => $o->method_id ?? null,
            'paymentMethod' => $o->payment_method ?: 'Chưa chọn',
        ];
    }

    // Entity method trong sơ đồ HuyDonHang/CapNhatDonHang
    public static function fetchAllOrders()
    {
        return self::orderListQuery()
            ->orderByDesc('o.created_at')
            ->get()
            ->map(fn ($o) => self::formatOrderRow($o))
            ->values();
    }

    // Entity method trong sơ đồ XemDonHang
    public static function findOrdersByUser($userId)
    {
        return self::orderListQuery()
            ->where('o.user_id', $userId)
            ->orderByDesc('o.created_at')
            ->get()
            ->map(fn ($o) => self::formatOrderRow($o))
            ->values();
    }

    // Entity method trong sơ đồ TimKiemDonHang
    public static function findOrders($keyword)
    {
        return self::orderListQuery()
            ->where(function ($q) use ($keyword) {
                $q->where('o.order_code', 'LIKE', "%{$keyword}%")
                    ->orWhere('o.shipping_name', 'LIKE', "%{$keyword}%")
                    ->orWhere('o.shipping_phone', 'LIKE', "%{$keyword}%")
                    ->orWhere('o.shipping_address', 'LIKE', "%{$keyword}%");
            })
            ->orderByDesc('o.created_at')
            ->get()
            ->map(fn ($o) => self::formatOrderRow($o))
            ->values();
    }

    // Entity method trong sơ đồ XemDonHang/CapNhatDonHang
    public static function findOrderById($orderId): ?array
    {
        $order = DB::table('orders as o')
            ->leftJoin('users as u', 'u.id', '=', 'o.user_id')
            ->leftJoinSub(self::latestPaymentSubquery(), 'lp', 'lp.order_id', '=', 'o.id')
            ->leftJoin('payments as p', 'p.id', '=', 'lp.payment_id')
            ->leftJoin('payment_methods as pm', 'pm.id', '=', 'p.method_id')
            ->select(
                'o.*',
                'u.name as user_name',
                'u.email as user_email',
                'p.status as payment_status',
                'p.amount as payment_amount',
                'p.method_id',
                'pm.name as payment_method'
            )
            ->where('o.id', $orderId)
            ->first();

        if (!$order) return null;

        $items = DB::table('order_items as oi')
            ->leftJoin('products as p', 'p.id', '=', 'oi.product_id')
            ->leftJoin('categories as c', 'c.id', '=', 'p.category_id')
            ->leftJoin('brands as b', 'b.id', '=', 'p.brand_id')
            ->leftJoin('product_images as pi', function ($join) {
                $join->on('pi.product_id', '=', 'p.id')->where('pi.is_main', 1);
            })
            ->select(
                'oi.id',
                'oi.product_id',
                'oi.quantity',
                'oi.price',
                'p.name as product_name',
                'c.name as category_name',
                'b.name as brand_name',
                'pi.image_url as image'
            )
            ->where('oi.order_id', $orderId)
            ->orderBy('oi.id')
            ->get()
            ->map(fn ($item) => [
                'id' => $item->id,
                'product_id' => $item->product_id,
                'sku' => 'EB-' . str_pad((string) $item->product_id, 5, '0', STR_PAD_LEFT),
                'name' => $item->product_name ?: 'Sản phẩm đã xoá',
                'category' => $item->category_name ?: '—',
                'brand' => $item->brand_name ?: '—',
                'quantity' => (int) $item->quantity,
                'price' => self::money($item->price),
                'line_total' => self::money(((float) $item->price) * ((int) $item->quantity)),
                'image' => $item->image,
            ]);

        return [
            'raw_id' => $order->id,
            'id' => '#' . ($order->order_code ?: 'DH-' . $order->id),
            'customer' => $order->shipping_name ?: $order->user_name ?: 'Khách hàng',
            'email' => $order->user_email,
            'phone' => $order->shipping_phone ?: '—',
            'address' => $order->shipping_address ?: '—',
            'date' => self::dateVN($order->created_at),
            'total' => self::money($order->total_amount),
            'status' => self::orderStatus($order->status),
            'payment' => self::paymentStatus($order->payment_status),
            'paymentMethodId' => $order->method_id,
            'paymentMethod' => $order->payment_method ?: 'Chưa chọn',
            'items' => $items,
            'items_count' => (int) $items->sum('quantity'),
        ];
    }

    // Entity method trong sơ đồ CapNhatDonHang
    public static function saveOrderStatus($orderId, string $newStatus): bool
    {
        return DB::table('orders')->where('id', $orderId)->update([
            'status' => self::normalizeOrderStatusInput($newStatus),
            'updated_at' => now(),
        ]) >= 0;
    }

    // Entity method trong sơ đồ HuyDonHang: 10. getOrderById(orderId) -> 11. Trả về trạng thái đơn hàng
    public static function getOrderById($orderId)
    {
        return DB::table('orders')->where('id', $orderId)->first();
    }

    // Entity method trong sơ đồ HuyDonHang: 21. updateOrderStatus(orderId, "Đã hủy", reason)
    public static function updateOrderStatus($orderId, string $newStatus, ?string $reason = null): bool
    {
        $payload = [
            'status' => self::normalizeOrderStatusInput($newStatus),
            'updated_at' => now(),
        ];

        if ($reason !== null && Schema::hasColumn('orders', 'cancel_reason')) {
            $payload['cancel_reason'] = $reason;
        }

        return DB::table('orders')->where('id', $orderId)->update($payload) >= 0;
    }

    // Entity method trong sơ đồ HuyDonHang: 23. restoreProductQuantity(orderId)
    public static function restoreProductQuantity($orderId): bool
    {
        $items = DB::table('order_items')->where('order_id', $orderId)->get();

        foreach ($items as $item) {
            if (Schema::hasColumn('products', 'stock_count')) {
                DB::table('products')->where('id', $item->product_id)->increment('stock_count', $item->quantity);
            } elseif (Schema::hasColumn('products', 'quantity')) {
                DB::table('products')->where('id', $item->product_id)->increment('quantity', $item->quantity);
            } elseif (Schema::hasColumn('products', 'stock')) {
                DB::table('products')->where('id', $item->product_id)->increment('stock', $item->quantity);
            }

            if (Schema::hasColumn('products', 'sold_count')) {
                DB::table('products')->where('id', $item->product_id)->decrement('sold_count', $item->quantity);
            }
        }

        return true;
    }

    // Entity method trong sơ đồ ThemDonHang: 18. checkStock(productList) -> 19. Trả về kết quả kiểm tra tồn kho
    public static function checkStock(array $productList): array
    {
        foreach ($productList as $item) {
            $productId = $item['productId'] ?? $item['product_id'] ?? null;
            $quantity = $item['quantity'] ?? 0;

            $product = DB::table('products')->where('id', $productId)->first();
            if (!$product) {
                return ['ok' => false, 'message' => 'Không tìm thấy sản phẩm'];
            }

            $stock = $product->stock_count ?? $product->quantity ?? $product->stock ?? 0;
            if ((int) $stock < (int) $quantity) {
                return ['ok' => false, 'message' => 'Sản phẩm không đủ số lượng trong kho'];
            }
        }

        // Giữ tương thích: trả về product/stock của sản phẩm đầu tiên khi chỉ có 1 sản phẩm
        $first = $productList[0] ?? null;
        $firstProduct = $first ? DB::table('products')->where('id', $first['productId'] ?? $first['product_id'] ?? null)->first() : null;

        return [
            'ok' => true,
            'product' => $firstProduct,
            'stock' => $firstProduct->stock_count ?? $firstProduct->quantity ?? $firstProduct->stock ?? 0,
        ];
    }

    // Entity method trong sơ đồ ThemDonHang: 13. checkCoupon(couponCode) -> 14. Trả về kết quả kiểm tra mã giảm giá
    public static function checkCoupon(?string $couponCode, float $subtotal = 0): array
    {
        if (!$couponCode) {
            return ['valid' => true, 'voucher' => null, 'discount' => 0];
        }

        $voucher = DB::table('vouchers')->whereRaw('UPPER(code) = ?', [strtoupper(trim($couponCode))])->first();
        if (!$voucher) {
            return ['valid' => false, 'message' => 'Mã giảm giá không hợp lệ hoặc đã hết hạn'];
        }

        $active = (int) ($voucher->is_active ?? 1) === 1 && (string) ($voucher->status ?? 1) !== '0';
        $now = now();
        if (!$active || (!empty($voucher->start_date) && Carbon::parse($voucher->start_date)->gt($now)) || (!empty($voucher->expired_at) && Carbon::parse($voucher->expired_at)->lt($now))) {
            return ['valid' => false, 'message' => 'Mã giảm giá không hợp lệ hoặc đã hết hạn'];
        }

        $minOrder = (float) ($voucher->min_order_value ?? 0);
        if ($subtotal < $minOrder) {
            return ['valid' => false, 'message' => 'Đơn hàng chưa đạt mức tối thiểu để dùng mã giảm giá'];
        }

        $quantity = (int) ($voucher->quantity ?? 0);
        $used = (int) ($voucher->used_count ?? 0);
        if ($quantity > 0 && $used >= $quantity) {
            return ['valid' => false, 'message' => 'Mã giảm giá đã hết lượt sử dụng'];
        }

        $discount = (float) ($voucher->discount_value ?? 0);
        if (($voucher->discount_type ?? 'fixed') === 'percent') {
            $discount = $subtotal * ((float) $voucher->discount_value / 100);
            if (!empty($voucher->max_discount_value)) {
                $discount = min($discount, (float) $voucher->max_discount_value);
            }
        }

        $discount = min($discount, $subtotal);

        return ['valid' => true, 'voucher' => $voucher, 'discount' => $discount];
    }

    public static function calculateShippingFee(string $address): float
    {
        $text = mb_strtolower($address);
        if (str_contains($text, 'quận 1') || str_contains($text, 'q1') || str_contains($text, 'quận 3') || str_contains($text, 'q3')) {
            return 20000;
        }
        if (str_contains($text, 'hồ chí minh') || str_contains($text, 'tp.hcm') || str_contains($text, 'tphcm') || str_contains($text, 'sài gòn')) {
            return 30000;
        }
        return 40000;
    }

    public static function getPaymentMethodId(string $paymentMethod): int
    {
        $keyword = match (strtolower($paymentMethod)) {
            'momo' => 'momo',
            'bank' => 'ngân hàng',
            default => 'cod',
        };

        $query = DB::table('payment_methods')->where('name', 'LIKE', "%{$keyword}%");
        if (Schema::hasColumn('payment_methods', 'code')) {
            $query->orWhere('code', 'LIKE', "%{$keyword}%");
        }

        $method = $query->first();

        return $method->id ?? 1;
    }

    // Entity method trong sơ đồ ThemDonHang: 27. saveOrder(orderData) -> 28. return true
    public static function saveOrder(array $orderInfo): int
    {
        return DB::transaction(function () use ($orderInfo) {
            $product = DB::table('products')->where('id', $orderInfo['productId'])->lockForUpdate()->first();
            $price = (float) ($product->price ?? 0);
            $quantity = (int) $orderInfo['quantity'];
            $subtotal = $price * $quantity;
            $shippingFee = self::calculateShippingFee($orderInfo['address']);
            $coupon = self::validateCoupon($orderInfo['couponCode'] ?? null, $subtotal);
            $discount = (float) ($coupon['discount'] ?? 0);
            $total = max($subtotal + $shippingFee - $discount, 0);

            $columns = Schema::getColumnListing('orders');
            $has = fn ($column) => in_array($column, $columns, true);
            $orderCode = 'DH' . now()->format('ymdHis') . random_int(10, 99);

            $payload = [
                'order_code' => $orderCode,
                'shipping_name' => $orderInfo['recipientName'],
                'shipping_phone' => $orderInfo['phone'],
                'shipping_address' => $orderInfo['address'],
                'total_amount' => $total,
                'status' => 'processing',
                'created_at' => now(),
                'updated_at' => now(),
            ];

            if ($has('shipping_fee')) $payload['shipping_fee'] = $shippingFee;
            if ($has('discount_amount')) $payload['discount_amount'] = $discount;
            if ($has('voucher_id') && !empty($coupon['voucher'])) $payload['voucher_id'] = $coupon['voucher']->id;
            if ($has('voucher_code') && !empty($orderInfo['couponCode'])) $payload['voucher_code'] = strtoupper($orderInfo['couponCode']);
            if ($has('coupon_code') && !empty($orderInfo['couponCode'])) $payload['coupon_code'] = strtoupper($orderInfo['couponCode']);
            if ($has('user_id')) $payload['user_id'] = $orderInfo['user_id'] ?? null;

            $orderId = DB::table('orders')->insertGetId($payload);

            $itemColumns = Schema::getColumnListing('order_items');
            $itemPayload = [
                'order_id' => $orderId,
                'product_id' => $orderInfo['productId'],
                'quantity' => $quantity,
                'price' => $price,
            ];
            if (in_array('created_at', $itemColumns, true)) $itemPayload['created_at'] = now();
            if (in_array('updated_at', $itemColumns, true)) $itemPayload['updated_at'] = now();
            DB::table('order_items')->insert($itemPayload);

            if (Schema::hasColumn('products', 'stock_count')) {
                DB::table('products')->where('id', $orderInfo['productId'])->decrement('stock_count', $quantity);
            } elseif (Schema::hasColumn('products', 'quantity')) {
                DB::table('products')->where('id', $orderInfo['productId'])->decrement('quantity', $quantity);
            } elseif (Schema::hasColumn('products', 'stock')) {
                DB::table('products')->where('id', $orderInfo['productId'])->decrement('stock', $quantity);
            }

            if (!empty($coupon['voucher'])) {
                DB::table('vouchers')->where('id', $coupon['voucher']->id)->increment('used_count');
            }

            $methodId = self::getPaymentMethodId($orderInfo['paymentMethod'] ?? 'cod');
            if (Schema::hasTable('payments')) {
                $paymentColumns = Schema::getColumnListing('payments');
                $paymentPayload = [
                    'order_id' => $orderId,
                    'method_id' => $methodId,
                    'amount' => $total,
                    'status' => 'unpaid',
                ];
                if (in_array('created_at', $paymentColumns, true)) $paymentPayload['created_at'] = now();
                if (in_array('updated_at', $paymentColumns, true)) $paymentPayload['updated_at'] = now();
                DB::table('payments')->insert($paymentPayload);
            }

            return $orderId;
        });
    }
}

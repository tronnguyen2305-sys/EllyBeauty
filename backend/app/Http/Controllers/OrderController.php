<?php

namespace App\Http\Controllers;

use App\Models\Order;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class OrderController extends Controller
{
    // Controller CapNhatDonHang (admin - quản lý toàn bộ đơn hàng): getAllOrders() -> Entity fetchAllOrders()
    public function getAllOrders(): JsonResponse
    {
        $danhSachDonHang = Order::fetchAllOrders();

        return response()->json([
            'danhSachDonHang' => $danhSachDonHang,
            'orders' => $danhSachDonHang,
            'data' => $danhSachDonHang,
        ]);
    }

    // Alias giữ tương thích route cũ /admin/orders
    public function orders(): JsonResponse
    {
        return $this->getAllOrders();
    }

    // Boundary XemDonHang (2. getOrderList(userId)) / Boundary HuyDonHang (2. getOrderList(userId))
    // Controller -> Entity: 3. findOrdersByUser(userId)
    public function getOrderList(Request $request, $userId = null): JsonResponse
    {
        $userId = $userId ?? $request->user()?->id;

        $danhSachDonHang = Order::findOrdersByUser($userId);

        return response()->json([
            'danhSachDonHang' => $danhSachDonHang,
            'orders' => $danhSachDonHang,
            'data' => $danhSachDonHang,
        ]);
    }

    // Boundary XemDonHang/CapNhatDonHang: getOrderDetail(orderId) -> Entity findOrderById(orderId)
    public function getOrderDetail($orderId): JsonResponse
    {
        $chiTietDonHang = Order::findOrderById($orderId);

        if (!$chiTietDonHang) {
            return response()->json(['message' => 'Không tìm thấy đơn hàng.'], 404);
        }

        return response()->json([
            'chiTietDonHang' => $chiTietDonHang,
            'order' => $chiTietDonHang,
            'data' => $chiTietDonHang,
        ]);
    }

    // Alias giữ tương thích code cũ
    public function orderDetail($id): JsonResponse
    {
        return $this->getOrderDetail($id);
    }

    // Boundary TimKiemDonHang: searchOrder(keyword) -> Entity findOrders(keyword)
    public function searchOrder($keyword): JsonResponse
    {
        if (trim((string) $keyword) === '') {
            return response()->json(['message' => 'Vui lòng nhập tiêu chí tìm kiếm'], 422);
        }

        $danhSachDonHang = Order::findOrders($keyword);

        return response()->json([
            'danhSachDonHang' => $danhSachDonHang,
            'orders' => $danhSachDonHang,
            'data' => $danhSachDonHang,
        ]);
    }

    // Boundary HuyDonHang: 9. checkOrderStatus(orderId) -> Entity 10. getOrderById(orderId)
    public function checkOrderStatus($orderId): JsonResponse
    {
        $order = Order::getOrderById($orderId);

        if (!$order) {
            return response()->json(['message' => 'Không tìm thấy đơn hàng.'], 404);
        }

        $currentStatus = Order::orderStatus($order->status);
        $khongDuocPhepHuy = in_array($currentStatus, ['shipping', 'completed', 'cancelled'], true);

        if ($khongDuocPhepHuy) {
            return response()->json([
                'valid' => false,
                'status' => $currentStatus,
                'message' => 'Không thể hủy đơn hàng ở trạng thái hiện tại',
            ]);
        }

        return response()->json([
            'valid' => true,
            'status' => $currentStatus,
            'message' => 'Trạng thái hợp lệ',
        ]);
    }

    // Boundary HuyDonHang: 17. cancelAction() (Actor chọn "Không" hoặc đóng hộp thoại)
    public function cancelAction(): JsonResponse
    {
        return response()->json([
            'message' => 'Đã hủy thao tác',
            'return' => true,
        ]);
    }

    // Boundary HuyDonHang: 20. submitCancelOrder(orderId, reason)
    public function submitCancelOrder(Request $request, $orderId): JsonResponse
    {
        $data = $request->validate([
            'reason' => 'required|string|max:500',
        ], [
            'reason.required' => 'Vui lòng nhập lý do hủy đơn hàng',
        ]);

        $order = Order::getOrderById($orderId);
        if (!$order) {
            return response()->json(['message' => 'Không tìm thấy đơn hàng.'], 404);
        }

        $currentStatus = Order::orderStatus($order->status);
        if (in_array($currentStatus, ['shipping', 'completed', 'cancelled'], true)) {
            return response()->json(['message' => 'Không thể hủy đơn hàng ở trạng thái hiện tại'], 422);
        }

        Order::updateOrderStatus($orderId, 'cancelled', $data['reason']);
        Order::restoreProductQuantity($orderId);

        return response()->json([
            'message' => 'Hủy đơn hàng thành công',
            'return' => true,
        ]);
    }

    // Boundary CapNhatDonHang: updateOrderStatus(orderId, newStatus)
    public function updateOrderStatus(Request $request, $orderId): JsonResponse
    {
        $data = $request->validate([
            'status' => 'required|string',
        ]);

        $order = DB::table('orders')->where('id', $orderId)->first();
        if (!$order) {
            return response()->json(['message' => 'Không tìm thấy đơn hàng.'], 404);
        }

        $newStatus = Order::normalizeOrderStatusInput($data['status']);
        $currentStatus = Order::orderStatus($order->status);

        if (!$this->validateStatusTransition($currentStatus, $newStatus)) {
            return response()->json(['message' => 'Trạng thái chuyển không hợp lệ'], 422);
        }

        if ($newStatus === 'completed') {
            $payment = DB::table('payments')->where('order_id', $orderId)->orderByDesc('id')->first();
            if (Order::paymentStatus($payment->status ?? null) !== 'paid') {
                return response()->json([
                    'message' => 'Đơn hàng phải ở trạng thái "Đã thanh toán" trước khi có thể chuyển sang "Hoàn thành".',
                ], 422);
            }
        }

        Order::saveOrderStatus($orderId, $newStatus);

        return response()->json([
            'message' => 'Cập nhật trạng thái đơn hàng thành công',
            'status' => $newStatus,
            'return' => true,
        ]);
    }

    // Controller method trong sơ đồ CapNhatDonHang
    public function validateStatusTransition(string $currentStatus, string $newStatus): bool
    {
        if ($currentStatus === 'cancelled') {
            return false;
        }

        if ($currentStatus === 'completed' && $newStatus !== 'completed') {
            return false;
        }

        /*
         * Hỗ trợ đồng thời hai tên trạng thái "confirmed" và "processing".
         *
         * Frontend hiện dùng:
         * pending -> confirmed -> shipping -> completed
         *
         * Code cũ chỉ khai báo:
         * pending -> processing -> shipping -> completed
         *
         * Vì vậy khi đơn hiện tại là "confirmed" và frontend gửi "shipping",
         * $allowed[$currentStatus] không tồn tại và API trả 422
         * "Trạng thái chuyển không hợp lệ".
         */
        $allowed = [
            'pending' => ['pending', 'confirmed', 'processing', 'cancelled'],
            'confirmed' => ['confirmed', 'processing', 'shipping', 'cancelled'],
            'processing' => ['processing', 'confirmed', 'shipping', 'cancelled'],
            'shipping' => ['shipping', 'completed', 'cancelled'],
            'completed' => ['completed'],
            'cancelled' => ['cancelled'],
        ];

        return in_array($newStatus, $allowed[$currentStatus] ?? [], true);
    }

    // Boundary HuyDonHang: cancelOrder(orderId) -> Entity saveOrderStatus("Đã hủy")
    public function cancelOrder($orderId): JsonResponse
    {
        $order = DB::table('orders')->where('id', $orderId)->first();
        if (!$order) {
            return response()->json(['message' => 'Không tìm thấy đơn hàng.'], 404);
        }

        $currentStatus = Order::orderStatus($order->status);
        if (!$this->validateStatusTransition($currentStatus, 'cancelled')) {
            return response()->json(['message' => 'Không thể hủy đơn hàng ở trạng thái hiện tại'], 422);
        }

        Order::saveOrderStatus($orderId, 'cancelled');

        return response()->json([
            'message' => 'Hủy đơn hàng thành công',
            'return' => true,
        ]);
    }

    // Giữ chức năng cũ: cập nhật trạng thái thanh toán
    public function updatePaymentStatus(Request $request, $orderId): JsonResponse
    {
        $data = $request->validate([
            'payment' => 'required|in:paid,unpaid',
        ]);

        $order = DB::table('orders')->where('id', $orderId)->first();
        if (!$order) {
            return response()->json(['message' => 'Không tìm thấy đơn hàng.'], 404);
        }

        if (Order::orderStatus($order->status) === 'completed' && $data['payment'] !== 'paid') {
            return response()->json([
                'message' => 'Đơn hàng đã hoàn thành thì thanh toán phải là "Đã thanh toán".',
            ], 422);
        }

        $payment = DB::table('payments')->where('order_id', $orderId)->orderByDesc('id')->first();
        $payload = [
            'amount' => $order->total_amount,
            'status' => $data['payment'],
            'updated_at' => now(),
        ];

        if ($payment) {
            DB::table('payments')->where('id', $payment->id)->update($payload);
            $methodId = $payment->method_id;
        } else {
            $methodId = 1;
            $payload['order_id'] = $orderId;
            $payload['method_id'] = $methodId;
            $payload['created_at'] = now();
            DB::table('payments')->insert($payload);
        }

        $methodName = DB::table('payment_methods')->where('id', $methodId)->value('name') ?: 'Chưa chọn';

        return response()->json([
            'message' => 'Cập nhật trạng thái thanh toán thành công.',
            'payment' => $data['payment'],
            'paymentMethodId' => $methodId,
            'paymentMethod' => $methodName,
        ]);
    }

    // Boundary ThemDonHang: 4. validateOrderInfo(address, paymentMethod, note,...)
    public function validateOrderInfo(Request $request): JsonResponse
    {
        $data = $request->validate([
            'recipientName' => 'required|string|max:255',
            'phone' => 'required|string|max:20',
            'address' => 'required|string|max:500',
            'paymentMethod' => 'nullable|in:cod,bank,momo',
            'note' => 'nullable|string',
        ], [
            'recipientName.required' => 'Thông tin không hợp lệ hoặc địa chỉ không đúng',
            'phone.required' => 'Thông tin không hợp lệ hoặc địa chỉ không đúng',
            'address.required' => 'Thông tin không hợp lệ hoặc địa chỉ không đúng',
        ]);

        // 5. Kiểm tra thông tin bắt buộc và xác thực địa chỉ giao hàng
        $this->validateDeliveryInfo($data['recipientName'], $data['phone'], $data['address']);

        // 8. Xác định vị trí giao hàng, tính khoảng cách từ cửa hàng đến địa chỉ giao hàng
        $shippingFee = Order::calculateShippingFee($data['address']);

        // 9. Trả về phí vận chuyển
        return response()->json([
            'message' => 'Thông tin giao hàng hợp lệ',
            'shipping' => [
                'shipping_fee' => $shippingFee,
                'shipping_fee_text' => number_format($shippingFee, 0, ',', '.') . 'đ',
            ],
        ]);
    }

    // Controller method trong sơ đồ ThemDonHang
    public function validateDeliveryInfo(string $recipientName, string $phone, string $address): bool
    {
        if (trim($recipientName) === '' || trim($phone) === '' || trim($address) === '') {
            abort(response()->json(['message' => 'Thông tin giao hàng không hợp lệ'], 422));
        }

        if (!preg_match('/^[0-9+\-\s]{8,20}$/', $phone)) {
            abort(response()->json(['message' => 'Thông tin giao hàng không hợp lệ'], 422));
        }

        $lowerAddress = mb_strtolower($address);
        if (str_contains($lowerAddress, 'nước ngoài') || str_contains($lowerAddress, 'foreign')) {
            abort(response()->json(['message' => 'Địa chỉ nằm ngoài khu vực giao hàng'], 422));
        }

        return true;
    }

    // Boundary ThemDonHang: 12. validateCoupon(couponCode)
    public function validateCoupon(Request $request): JsonResponse
    {
        $data = $request->validate([
            'couponCode' => 'nullable|string|max:50',
            'productId' => 'required|integer|min:1',
            'quantity' => 'required|integer|min:1',
            'shippingFee' => 'nullable|numeric|min:0',
        ]);

        // 13. checkCoupon(couponCode)
        $product = DB::table('products')->where('id', $data['productId'])->first();
        $subtotal = $product ? (float) $product->price * (int) $data['quantity'] : 0;

        $coupon = Order::checkCoupon($data['couponCode'] ?? null, $subtotal);
        if (!$coupon['valid']) {
            // 15. Lỗi: "Mã giảm giá không hợp lệ hoặc đã hết hạn"
            return response()->json(['message' => $coupon['message']], 422);
        }

        // 17. Áp dụng giảm giá cho đơn hàng
        $discount = (float) ($coupon['discount'] ?? 0);

        // 18. checkStock(productList)
        $stock = Order::checkStock([[
            'productId' => $data['productId'],
            'quantity' => $data['quantity'],
        ]]);
        if (!$stock['ok']) {
            // 20. Lỗi: "Sản phẩm không đủ số lượng trong kho"
            return response()->json(['message' => $stock['message']], 422);
        }

        // 22. Tính tổng tiền đơn hàng (Tổng = Tiền sản phẩm - Giảm giá + Phí vận chuyển)
        $shippingFee = (float) ($data['shippingFee'] ?? 0);
        $total = max($subtotal - $discount + $shippingFee, 0);

        // 23. Trả về tổng tiền đơn hàng
        return response()->json([
            'message' => 'Áp dụng mã giảm giá thành công',
            'orderInfo' => [
                'subtotal' => $subtotal,
                'discount' => $discount,
                'shipping_fee' => $shippingFee,
                'total' => $total,
                'total_text' => number_format($total, 0, ',', '.') . 'đ',
            ],
        ]);
    }

    // Boundary ThemDonHang: 26. createOrder(orderInfo, paymentMethod, couponCode) -> Entity 27. saveOrder(orderData)
    public function createOrder(Request $request): JsonResponse
    {
        $orderInfo = $request->validate([
            'recipientName' => 'required|string|max:255',
            'phone' => 'required|string|max:20',
            'address' => 'required|string|max:500',
            'productId' => 'required|integer|min:1',
            'quantity' => 'required|integer|min:1',
            'paymentMethod' => 'required|in:cod,bank,momo',
            'couponCode' => 'nullable|string|max:50',
        ]);

        // 25. Kiểm tra lại thông tin (địa chỉ hợp lệ, tồn kho, mã giảm giá)
        $this->validateDeliveryInfo($orderInfo['recipientName'], $orderInfo['phone'], $orderInfo['address']);

        $stock = Order::checkStock([[
            'productId' => $orderInfo['productId'],
            'quantity' => $orderInfo['quantity'],
        ]]);
        if (!$stock['ok']) {
            return response()->json(['message' => $stock['message']], 422);
        }

        $subtotal = (float) $stock['product']->price * (int) $orderInfo['quantity'];
        $coupon = Order::checkCoupon($orderInfo['couponCode'] ?? null, $subtotal);
        if (!$coupon['valid']) {
            return response()->json(['message' => $coupon['message']], 422);
        }

        // 27. saveOrder(orderData) -> 28. return true
        $orderId = Order::saveOrder($orderInfo);

        // 29. return true -> 30. Thông báo "Đặt hàng thành công"
        return response()->json([
            'message' => 'Đặt hàng thành công',
            'orderId' => $orderId,
            'return' => true,
        ], 201);
    }
}
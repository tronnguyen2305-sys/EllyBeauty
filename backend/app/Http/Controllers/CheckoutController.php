<?php

namespace App\Http\Controllers;

use App\Models\Cart;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\PaymentMethod;
use App\Services\ShippingFeeService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use RuntimeException;

class CheckoutController extends Controller
{
    public function __construct(private readonly ShippingFeeService $shippingFeeService)
    {
    }

    /** Tính phí ngay sau khi người dùng nhập địa chỉ. */
    public function shippingQuote(Request $request)
    {
        $validated = $request->validate([
            'shipping_address' => 'required|string|min:8|max:500',
            'subtotal' => 'nullable|numeric|min:0',
        ]);

        try {
            $quote = $this->shippingFeeService->quote(
                $validated['shipping_address'],
                (float) ($validated['subtotal'] ?? 0)
            );

            return response()->json([
                'success' => true,
                'message' => 'Đã tính phí vận chuyển theo khoảng cách.',
                'data' => $quote,
            ]);
        } catch (RuntimeException $exception) {
            return response()->json([
                'success' => false,
                'message' => $exception->getMessage(),
            ], 422);
        }
    }

    /**
     * Tạo đơn và khởi tạo đúng một phiên thanh toán.
     * Phí vận chuyển và giảm giá đều được Laravel tính lại.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'shipping_name' => 'required|string|max:255',
            'shipping_phone' => ['required', 'string', 'max:20', 'regex:/^[0-9+ .()-]{8,20}$/'],
            'shipping_address' => 'required|string|min:8|max:500',
            'payment_method' => 'required|in:cod,bank,vnpay',
            'email' => 'nullable|email|max:255',
            'note' => 'nullable|string|max:1000',
            'voucher_code' => 'nullable|string|max:100',
        ]);

        $user = $request->user();

        if (! $user) {
            return response()->json([
                'success' => false,
                'message' => 'Bạn cần đăng nhập để thanh toán.',
            ], 401);
        }

        $cart = Cart::with(['items.product.images'])
            ->where('user_id', $user->id)
            ->first();

        if (! $cart || $cart->items->isEmpty()) {
            return response()->json([
                'success' => false,
                'message' => 'Giỏ hàng đang trống.',
            ], 400);
        }

        $subtotal = 0;
        $stockColumn = $this->productStockColumn();
        $soldColumn = Schema::hasColumn('products', 'sold_count') ? 'sold_count' : null;

        foreach ($cart->items as $item) {
            $product = $item->product;

            if (! $product) {
                return response()->json([
                    'success' => false,
                    'message' => 'Có sản phẩm trong giỏ hàng không còn tồn tại.',
                ], 422);
            }

            if ((int) ($product->{$stockColumn} ?? 0) < (int) $item->quantity) {
                return response()->json([
                    'success' => false,
                    'message' => 'Sản phẩm "' . $product->name . '" không đủ số lượng trong kho.',
                ], 422);
            }

            $subtotal += (float) $product->price * (int) $item->quantity;
        }

        try {
            // Không nhận shipping_fee từ React: backend tự gọi Routes API và tính lại.
            $shippingQuote = $this->shippingFeeService->quote(
                $validated['shipping_address'],
                $subtotal
            );
        } catch (RuntimeException $exception) {
            return response()->json([
                'success' => false,
                'message' => $exception->getMessage(),
            ], 422);
        }

        DB::beginTransaction();

        try {
            $paymentMethod = $this->findPaymentMethod($validated['payment_method']);

            if (! $paymentMethod) {
                DB::rollBack();

                return response()->json([
                    'success' => false,
                    'message' => 'Chưa có phương thức ' . strtoupper($validated['payment_method']) . ' trong database. Hãy chạy migration mới.',
                ], 422);
            }

            [$voucherId, $discountAmount] = $this->calculateVoucherDiscount(
                $validated['voucher_code'] ?? null,
                $subtotal,
                (int) $paymentMethod->id
            );

            $shippingFee = (float) $shippingQuote['shipping_fee'];
            $totalAmount = max($subtotal + $shippingFee - $discountAmount, 0);
            $addressId = $this->saveDefaultAddress((int) $user->id, $validated);

            $orderData = [
                'user_id' => $user->id,
                'address_id' => $addressId,
                // Trigger cũ có thể ghi đè trường này; sau insert sẽ cập nhật lại mã ELLY.
                'order_code' => 'PENDING',
                'shipping_name' => $validated['shipping_name'],
                'shipping_phone' => $validated['shipping_phone'],
                'shipping_address' => $validated['shipping_address'],
                'total_amount' => $totalAmount,
                'status' => 'pending',
                'created_at' => now('Asia/Ho_Chi_Minh'),
            ];

            $this->putIfColumnExists($orderData, 'orders', 'shipping_fee', $shippingFee);
            $this->putIfColumnExists($orderData, 'orders', 'discount_amount', $discountAmount);
            $this->putIfColumnExists($orderData, 'orders', 'voucher_id', $voucherId);
            $this->putIfColumnExists($orderData, 'orders', 'voucher_code', $validated['voucher_code'] ?? null);
            $this->putIfColumnExists($orderData, 'orders', 'note', $validated['note'] ?? null);
            $this->putIfColumnExists(
                $orderData,
                'orders',
                'shipping_distance_meters',
                (int) $shippingQuote['distance_meters']
            );
            $this->putIfColumnExists(
                $orderData,
                'orders',
                'shipping_duration_seconds',
                (int) $shippingQuote['duration_seconds']
            );
            $this->putIfColumnExists($orderData, 'orders', 'updated_at', now('Asia/Ho_Chi_Minh'));

            $orderId = (int) DB::table('orders')->insertGetId($orderData);
            $orderCode = $this->generateOrderCode($orderId);

            // Cập nhật sau INSERT để vượt qua trigger trg_orders_code đang có trong database.
            DB::table('orders')->where('id', $orderId)->update(['order_code' => $orderCode]);

            foreach ($cart->items as $item) {
                $product = DB::table('products')
                    ->where('id', $item->product_id)
                    ->lockForUpdate()
                    ->first();

                if (! $product || (int) ($product->{$stockColumn} ?? 0) < (int) $item->quantity) {
                    throw new RuntimeException(
                        'Sản phẩm trong giỏ vừa thay đổi số lượng. Vui lòng kiểm tra lại giỏ hàng.'
                    );
                }

                OrderItem::create([
                    'order_id' => $orderId,
                    'product_id' => $product->id,
                    'quantity' => $item->quantity,
                    'price' => $product->price,
                ]);

                $productUpdate = [
                    $stockColumn => DB::raw($stockColumn . ' - ' . (int) $item->quantity),
                ];

                if ($soldColumn) {
                    $productUpdate[$soldColumn] = DB::raw(
                        'COALESCE(' . $soldColumn . ', 0) + ' . (int) $item->quantity
                    );
                }

                DB::table('products')->where('id', $product->id)->update($productUpdate);
            }

            $paymentExpiresAt = null;
            $paymentUrl = null;
            $qrUrl = null;
            $bankTransferContent = null;
            $transactionRef = $this->generateTransactionRef($orderId);
            $paymentStatus = $validated['payment_method'] === 'cod' ? 'unpaid' : 'pending';

            if ($validated['payment_method'] === 'bank') {
                $paymentExpiresAt = now('Asia/Ho_Chi_Minh')
                    ->addMinutes((int) config('elly.bank.expire_minutes', 15));
                $bankTransferContent = $this->bankTransferContent($orderCode);
                $qrUrl = $this->buildVietQrUrl($bankTransferContent, $totalAmount);
            }

            if ($validated['payment_method'] === 'vnpay') {
                $paymentExpiresAt = now('Asia/Ho_Chi_Minh')
                    ->addMinutes((int) config('elly.vnpay.expire_minutes', 15));
                $paymentUrl = $this->buildVnpayPaymentUrl(
                    $request,
                    $transactionRef,
                    $orderCode,
                    $totalAmount,
                    $paymentExpiresAt
                );
            }

            $paymentData = [
                'order_id' => $orderId,
                'method_id' => $paymentMethod->id,
                'amount' => $totalAmount,
                'status' => $paymentStatus,
            ];

            $this->putIfColumnExists($paymentData, 'payments', 'provider', $validated['payment_method']);
            $this->putIfColumnExists($paymentData, 'payments', 'transaction_ref', $transactionRef);
            $this->putIfColumnExists($paymentData, 'payments', 'payment_url', $paymentUrl);
            $this->putIfColumnExists($paymentData, 'payments', 'qr_url', $qrUrl);
            $this->putIfColumnExists($paymentData, 'payments', 'bank_transfer_content', $bankTransferContent);
            $this->putIfColumnExists($paymentData, 'payments', 'expires_at', $paymentExpiresAt);
            $this->putIfColumnExists($paymentData, 'payments', 'created_at', now('Asia/Ho_Chi_Minh'));
            $this->putIfColumnExists($paymentData, 'payments', 'updated_at', now('Asia/Ho_Chi_Minh'));

            DB::table('payments')->insert($paymentData);

            if ($voucherId && Schema::hasColumn('vouchers', 'used_count')) {
                DB::table('vouchers')->where('id', $voucherId)->increment('used_count');
            }

            $cart->items()->delete();
            DB::commit();

            return response()->json([
                'success' => true,
                'message' => $validated['payment_method'] === 'vnpay'
                    ? 'Đơn hàng đã được tạo. Đang chuyển sang VNPAY.'
                    : 'Đặt hàng thành công.',
                'data' => [
                    'order_id' => $orderId,
                    'order_code' => $orderCode,
                    'subtotal' => $subtotal,
                    'shipping_fee' => $shippingFee,
                    'distance_km' => $shippingQuote['distance_km'],
                    'duration_minutes' => $shippingQuote['duration_minutes'],
                    'discount_amount' => $discountAmount,
                    'total_amount' => $totalAmount,
                    'status' => 'pending',
                    'payment_method_id' => $paymentMethod->id,
                    'payment_method' => $paymentMethod->name,
                    'payment_method_key' => $validated['payment_method'],
                    'payment_url' => $paymentUrl,
                    'payment' => [
                        'status' => $paymentStatus,
                        'qr_url' => $qrUrl,
                        'bank_qr_url' => $validated['payment_method'] === 'bank' ? $qrUrl : null,
                        'expires_at' => $paymentExpiresAt?->toIso8601String(),
                        'bank_name' => config('elly.bank.name'),
                        'bank_account_no' => config('elly.bank.account_no'),
                        'bank_account_name' => config('elly.bank.account_name'),
                        'transfer_content' => $bankTransferContent,
                        'amount' => $totalAmount,
                    ],
                ],
            ], 201);
        } catch (RuntimeException $exception) {
            DB::rollBack();

            return response()->json([
                'success' => false,
                'message' => $exception->getMessage(),
            ], 422);
        } catch (\Throwable $exception) {
            DB::rollBack();
            Log::error('Checkout error', [
                'message' => $exception->getMessage(),
                'trace' => $exception->getTraceAsString(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Lỗi đặt hàng.',
                'error' => app()->environment('local') ? $exception->getMessage() : null,
            ], 500);
        }
    }

    /** React dùng API này để hiển thị QR, đếm ngược và tự cập nhật trạng thái. */
    public function paymentInfo(Request $request, int $orderId)
    {
        $order = DB::table('orders')
            ->where('id', $orderId)
            ->where('user_id', $request->user()->id)
            ->first();

        if (! $order) {
            return response()->json([
                'success' => false,
                'message' => 'Không tìm thấy đơn hàng.',
            ], 404);
        }

        $payment = DB::table('payments')
            ->where('order_id', $orderId)
            ->orderByDesc('id')
            ->first();

        if (! $payment) {
            return response()->json([
                'success' => false,
                'message' => 'Không tìm thấy giao dịch thanh toán.',
            ], 404);
        }

        if ($this->computedPaymentStatus($payment) === 'expired') {
            $this->expirePaymentIfNeeded((int) $payment->id);
            $payment = DB::table('payments')->where('id', $payment->id)->first();
            $order = DB::table('orders')->where('id', $orderId)->first();
        }

        $method = DB::table('payment_methods')->where('id', $payment->method_id)->first();
        $provider = $payment->provider ?? $method->code ?? $this->providerFromMethodName($method->name ?? '');

        /*
         * Luôn dựng lại VietQR khi đọc trạng thái thanh toán ngân hàng.
         * Database production cũ có thể chưa có cột payments.qr_url, vì vậy nếu chỉ
         * đọc $payment->qr_url thì React nhận null và toàn bộ khung QR bị ẩn.
         */
        $bankTransferContent = $provider === 'bank'
            ? (($payment->bank_transfer_content ?? null) ?: $this->bankTransferContent($order->order_code))
            : null;
        $resolvedQrUrl = $payment->qr_url ?? null;

        if ($provider === 'bank') {
            try {
                $resolvedQrUrl = $this->buildVietQrUrl(
                    (string) $bankTransferContent,
                    (float) $payment->amount
                );

                // Lưu lại khi database mới có cột qr_url; database cũ vẫn hoạt động
                // vì URL đã được tạo trực tiếp và trả về trong response hiện tại.
                if (Schema::hasColumn('payments', 'qr_url')
                    && empty($payment->qr_url)
                    && $resolvedQrUrl !== '') {
                    DB::table('payments')
                        ->where('id', $payment->id)
                        ->update(['qr_url' => $resolvedQrUrl]);
                }
            } catch (\Throwable $exception) {
                // Nếu bản ghi cũ đã có URL thì vẫn dùng URL đó; chỉ ghi log khi không có fallback.
                if (empty($resolvedQrUrl)) {
                    try {
                        Log::warning('Không tạo được VietQR khi đọc paymentInfo', [
                            'order_id' => $orderId,
                            'payment_id' => $payment->id,
                            'message' => $exception->getMessage(),
                        ]);
                    } catch (\Throwable) {
                        // Không làm hỏng API chỉ vì lỗi ghi log.
                    }
                }
            }
        }

        return response()->json([
            'success' => true,
            'data' => [
                'order_id' => $order->id,
                'order_code' => $order->order_code,
                'order_status' => $order->status,
                'amount' => (float) $payment->amount,
                'payment_status' => $this->computedPaymentStatus($payment),
                'raw_payment_status' => $payment->status,
                'payment_method' => $method->name ?? strtoupper($provider),
                'payment_method_key' => $provider,
                'qr_url' => $resolvedQrUrl,
                'bank_qr_url' => $provider === 'bank' ? $resolvedQrUrl : null,
                'payment_url' => $payment->payment_url ?? null,
                'expires_at' => ! empty($payment->expires_at)
                    ? Carbon::parse($payment->expires_at, 'Asia/Ho_Chi_Minh')->toIso8601String()
                    : null,
                'paid_at' => ! empty($payment->paid_at)
                    ? Carbon::parse($payment->paid_at, 'Asia/Ho_Chi_Minh')->toIso8601String()
                    : null,
                'bank_name' => $provider === 'bank' ? config('elly.bank.name') : null,
                'bank_account_no' => $provider === 'bank' ? config('elly.bank.account_no') : null,
                'bank_account_name' => $provider === 'bank' ? config('elly.bank.account_name') : null,
                'transfer_content' => $bankTransferContent,
            ],
        ]);
    }

    /** Return URL trình duyệt: xác thực chữ ký rồi chuyển về React. */
    public function vnpayReturn(Request $request)
    {
        $inputData = $this->extractVnpayData($request);
        $transactionRef = (string) ($inputData['vnp_TxnRef'] ?? '');
        $responseCode = (string) ($inputData['vnp_ResponseCode'] ?? '99');
        $transactionStatus = (string) ($inputData['vnp_TransactionStatus'] ?? '99');

        $validSignature = false;
        $confirmationCode = '99';
        $order = null;
        $callbackError = null;

        /*
         * Không để lỗi database/cấu hình biến thành trang 500 của trình duyệt.
         * Dù xác nhận thanh toán có lỗi, khách vẫn được chuyển về React để xem trạng thái.
         */
        try {
            $validSignature = $this->validateVnpaySignature($inputData);

            if ($validSignature) {
                $confirmation = $this->confirmVnpayPayment($inputData);
                $confirmationCode = (string) ($confirmation['RspCode'] ?? '99');
            } else {
                $confirmationCode = '97';
            }

            // Tương thích database mới và database production cũ chưa có transaction_ref.
            $payment = $this->findVnpayPayment($transactionRef);
            $order = $payment
                ? DB::table('orders')->where('id', $payment->order_id)->first()
                : null;
        } catch (\Throwable $exception) {
            $callbackError = 'callback_exception';

            // Log không được phép làm hỏng luồng redirect nếu filesystem/log channel gặp lỗi.
            try {
                Log::error('VNPAY return error', [
                    'message' => $exception->getMessage(),
                    'file' => $exception->getFile(),
                    'line' => $exception->getLine(),
                    'transaction_ref' => $transactionRef,
                ]);
            } catch (\Throwable) {
                // Bỏ qua lỗi ghi log để vẫn chuyển người dùng về frontend.
            }
        }

        $displayStatus = 'failed';

        if ($validSignature && $responseCode === '00' && $transactionStatus === '00') {
            // 00: vừa xác nhận thành công; 02: giao dịch đã được xác nhận trước đó.
            $displayStatus = in_array($confirmationCode, ['00', '02'], true)
                ? 'success'
                : 'pending';
        }

        $queryData = [
            'order_id' => $order->id ?? '',
            'order_code' => $order->order_code ?? '',
            'payment_method' => 'vnpay',
            'status' => $displayStatus,
            'vnp_response_code' => $responseCode,
            'signature' => $validSignature ? 'valid' : 'invalid',
            'confirmation_code' => $confirmationCode,
        ];

        if ($callbackError !== null) {
            $queryData['callback_error'] = $callbackError;
        }

        $frontendUrl = trim((string) config('elly.frontend_url'));

        // Fallback tránh RedirectResponse nhận URL rỗng/sai cấu hình và gây 500.
        if ($frontendUrl === '' || ! preg_match('#^https?://#i', $frontendUrl)) {
            $frontendUrl = trim((string) config('app.url'));
        }

        if ($frontendUrl === '' || ! preg_match('#^https?://#i', $frontendUrl)) {
            $frontendUrl = $request->getSchemeAndHttpHost();
        }

        return redirect()->away(
            rtrim($frontendUrl, '/')
            . '/checkout-success?'
            . http_build_query($queryData)
        );
    }

    /** VNPAY gọi server-to-server. Hàm khóa bản ghi và chỉ xác nhận một lần. */
    public function vnpayIpn(Request $request)
    {
        $inputData = $this->extractVnpayData($request);

        if (! $this->validateVnpaySignature($inputData)) {
            return response()->json(['RspCode' => '97', 'Message' => 'Invalid signature']);
        }

        return response()->json($this->confirmVnpayPayment($inputData));
    }

    /**
     * Webhook chuẩn hóa cho Casso/payOS/Open Banking.
     * Header bắt buộc: X-Bank-Webhook-Secret.
     */
    public function bankWebhook(Request $request)
    {
        $configuredSecret = (string) config('elly.bank.webhook_secret');
        $receivedSecret = (string) $request->header('X-Bank-Webhook-Secret', '');

        if ($configuredSecret === '' || ! hash_equals($configuredSecret, $receivedSecret)) {
            return response()->json([
                'success' => false,
                'message' => 'Webhook secret không hợp lệ.',
            ], 401);
        }

        $validated = $request->validate([
            'transaction_id' => 'required|string|max:191',
            'amount' => 'required|numeric|min:1',
            'description' => 'required|string|max:1000',
        ]);

        $normalizedDescription = Str::upper(Str::ascii($validated['description']));

        if (! preg_match('/ELLY[0-9A-Z]+/', $normalizedDescription, $matches)) {
            return response()->json([
                'success' => false,
                'message' => 'Không tìm thấy mã đơn ELLY trong nội dung chuyển khoản.',
            ], 422);
        }

        $orderCode = $matches[0];

        DB::beginTransaction();

        try {
            $order = DB::table('orders')
                ->where('order_code', $orderCode)
                ->lockForUpdate()
                ->first();

            if (! $order) {
                DB::rollBack();
                return response()->json(['success' => false, 'message' => 'Không tìm thấy đơn hàng.'], 404);
            }

            $payment = DB::table('payments')
                ->where('order_id', $order->id)
                ->orderByDesc('id')
                ->lockForUpdate()
                ->first();

            if (! $payment || ($payment->provider ?? '') !== 'bank') {
                DB::rollBack();
                return response()->json([
                    'success' => false,
                    'message' => 'Đơn hàng không sử dụng chuyển khoản ngân hàng.',
                ], 422);
            }

            if ($payment->status === 'paid') {
                DB::rollBack();
                return response()->json([
                    'success' => true,
                    'duplicate' => true,
                    'message' => 'Giao dịch đã được ghi nhận trước đó.',
                ]);
            }

            if (in_array((string) $payment->status, ['failed', 'expired'], true)
                || ! empty($payment->inventory_released_at ?? null)) {
                DB::rollBack();
                return response()->json([
                    'success' => false,
                    'message' => 'Phiên thanh toán đã đóng và tồn kho đã được hoàn lại.',
                ], 409);
            }

            if (! empty($payment->expires_at)
                && now('Asia/Ho_Chi_Minh')->greaterThan(Carbon::parse($payment->expires_at))) {
                $this->releaseInventoryForPayment($payment, 'expired', [
                    'reason' => 'bank_qr_expired',
                    'received_payload' => $request->all(),
                ]);
                DB::commit();

                return response()->json([
                    'success' => false,
                    'message' => 'Phiên QR đã hết hạn. Đơn đã bị hủy và tồn kho đã được hoàn lại.',
                ], 422);
            }

            if (abs((float) $payment->amount - (float) $validated['amount']) >= 0.01) {
                DB::rollBack();
                return response()->json([
                    'success' => false,
                    'message' => 'Số tiền chuyển khoản không khớp đơn hàng.',
                ], 422);
            }

            if (Schema::hasColumn('payments', 'provider_transaction_id')) {
                $duplicateTransaction = DB::table('payments')
                    ->where('provider_transaction_id', $validated['transaction_id'])
                    ->where('id', '<>', $payment->id)
                    ->exists();

                if ($duplicateTransaction) {
                    DB::rollBack();
                    return response()->json([
                        'success' => false,
                        'message' => 'Mã giao dịch ngân hàng đã được sử dụng cho đơn khác.',
                    ], 409);
                }
            }

            $this->markPaymentPaid(
                $payment,
                $validated['transaction_id'],
                $request->all()
            );
            DB::commit();

            return response()->json([
                'success' => true,
                'message' => 'Đã xác nhận thanh toán ngân hàng.',
                'order_code' => $orderCode,
            ]);
        } catch (\Throwable $exception) {
            DB::rollBack();
            Log::error('Bank webhook error', ['message' => $exception->getMessage()]);

            return response()->json([
                'success' => false,
                'message' => 'Không xử lý được webhook ngân hàng.',
            ], 500);
        }
    }

    private function confirmVnpayPayment(array $inputData): array
    {
        $transactionRef = (string) ($inputData['vnp_TxnRef'] ?? '');
        $paidAmount = ((float) ($inputData['vnp_Amount'] ?? 0)) / 100;
        $responseCode = (string) ($inputData['vnp_ResponseCode'] ?? '99');
        $transactionStatus = (string) ($inputData['vnp_TransactionStatus'] ?? '99');
        $providerTransactionId = (string) ($inputData['vnp_TransactionNo'] ?? '');

        DB::beginTransaction();

        try {
            $payment = $this->findVnpayPayment($transactionRef, true);

            if (! $payment) {
                DB::rollBack();
                return ['RspCode' => '01', 'Message' => 'Order not found'];
            }

            if (abs((float) $payment->amount - $paidAmount) >= 0.01) {
                DB::rollBack();
                return ['RspCode' => '04', 'Message' => 'Invalid amount'];
            }

            if ($payment->status === 'paid') {
                DB::rollBack();
                return ['RspCode' => '02', 'Message' => 'Order already confirmed'];
            }

            if (in_array((string) $payment->status, ['failed', 'expired'], true)
                || ! empty($payment->inventory_released_at ?? null)) {
                DB::rollBack();
                return ['RspCode' => '02', 'Message' => 'Payment session already closed'];
            }

            if ($responseCode !== '00' || $transactionStatus !== '00') {
                $this->releaseInventoryForPayment($payment, 'failed', $inputData);
                DB::commit();

                return ['RspCode' => '00', 'Message' => 'Payment failed recorded'];
            }

            $this->markPaymentPaid($payment, $providerTransactionId, $inputData);
            DB::commit();

            return ['RspCode' => '00', 'Message' => 'Confirm success'];
        } catch (\Throwable $exception) {
            DB::rollBack();
            Log::error('VNPAY confirmation error', [
                'message' => $exception->getMessage(),
                'file' => $exception->getFile(),
                'line' => $exception->getLine(),
                'transaction_ref' => $transactionRef,
            ]);

            return ['RspCode' => '99', 'Message' => 'Unknown error'];
        }
    }

    private function markPaymentPaid(object $payment, ?string $providerTransactionId, array $rawData): void
    {
        if ($providerTransactionId && Schema::hasColumn('payments', 'provider_transaction_id')) {
            $duplicate = DB::table('payments')
                ->where('provider_transaction_id', $providerTransactionId)
                ->where('id', '<>', $payment->id)
                ->exists();

            if ($duplicate) {
                throw new RuntimeException('Mã giao dịch đã được dùng cho một thanh toán khác.');
            }
        }

        $update = ['status' => 'paid'];
        $this->putIfColumnExists($update, 'payments', 'provider_transaction_id', $providerTransactionId ?: null);
        $this->putIfColumnExists($update, 'payments', 'paid_at', now('Asia/Ho_Chi_Minh'));
        $this->putIfColumnExists($update, 'payments', 'raw_response', json_encode($rawData, JSON_UNESCAPED_UNICODE));
        $this->putIfColumnExists($update, 'payments', 'updated_at', now('Asia/Ho_Chi_Minh'));

        DB::table('payments')->where('id', $payment->id)->update($update);

        // Thanh toán đã ghi nhận thành công. Việc đổi trạng thái đơn không được phép
        // làm rollback giao dịch nếu database production dùng ENUM trạng thái khác.
        try {
            DB::table('orders')
                ->where('id', $payment->order_id)
                ->where('status', 'pending')
                ->update(['status' => 'processing']);
        } catch (\Throwable $exception) {
            try {
                Log::warning('Không cập nhật được order.status sau thanh toán VNPAY', [
                    'order_id' => $payment->order_id,
                    'message' => $exception->getMessage(),
                ]);
            } catch (\Throwable) {
                // Không làm hỏng quá trình xác nhận thanh toán chỉ vì lỗi ghi log.
            }
        }
    }

    private function expirePaymentIfNeeded(int $paymentId): void
    {
        DB::beginTransaction();

        try {
            $payment = DB::table('payments')->where('id', $paymentId)->lockForUpdate()->first();

            if (! $payment
                || in_array((string) $payment->status, ['paid', 'failed', 'expired'], true)
                || empty($payment->expires_at)
                || now('Asia/Ho_Chi_Minh')->lessThanOrEqualTo(Carbon::parse($payment->expires_at))) {
                DB::commit();
                return;
            }

            $this->releaseInventoryForPayment($payment, 'expired', [
                'reason' => 'payment_session_expired',
                'expired_at' => now('Asia/Ho_Chi_Minh')->toIso8601String(),
            ]);
            DB::commit();
        } catch (\Throwable $exception) {
            DB::rollBack();
            Log::error('Expire payment error', [
                'payment_id' => $paymentId,
                'message' => $exception->getMessage(),
            ]);
        }
    }

    /**
     * Hoàn kho và lượt voucher đúng một lần khi thanh toán online thất bại/hết hạn.
     * Hàm này phải được gọi bên trong transaction sau khi payment đã lockForUpdate().
     */
    private function releaseInventoryForPayment(object $payment, string $status, array $rawData = []): void
    {
        if ((string) $payment->status === 'paid' || ! empty($payment->inventory_released_at ?? null)) {
            return;
        }

        $order = DB::table('orders')->where('id', $payment->order_id)->lockForUpdate()->first();

        if (! $order) {
            throw new RuntimeException('Không tìm thấy đơn để hoàn tồn kho.');
        }

        $stockColumn = $this->productStockColumn();
        $soldColumn = Schema::hasColumn('products', 'sold_count') ? 'sold_count' : null;
        $items = DB::table('order_items')
            ->where('order_id', $order->id)
            ->select('product_id', DB::raw('SUM(quantity) AS total_quantity'))
            ->groupBy('product_id')
            ->get();

        foreach ($items as $item) {
            $quantity = max(0, (int) $item->total_quantity);

            if ($quantity === 0) {
                continue;
            }

            $update = [
                $stockColumn => DB::raw('COALESCE(' . $stockColumn . ', 0) + ' . $quantity),
            ];

            if ($soldColumn) {
                $update[$soldColumn] = DB::raw(
                    'GREATEST(COALESCE(' . $soldColumn . ', 0) - ' . $quantity . ', 0)'
                );
            }

            DB::table('products')->where('id', $item->product_id)->update($update);
        }

        if (Schema::hasColumn('orders', 'voucher_id')
            && ! empty($order->voucher_id)
            && Schema::hasColumn('vouchers', 'used_count')) {
            DB::table('vouchers')
                ->where('id', $order->voucher_id)
                ->where('used_count', '>', 0)
                ->decrement('used_count');
        }

        $paymentUpdate = ['status' => $status];
        $this->putIfColumnExists(
            $paymentUpdate,
            'payments',
            'inventory_released_at',
            now('Asia/Ho_Chi_Minh')
        );
        $this->putIfColumnExists(
            $paymentUpdate,
            'payments',
            'raw_response',
            json_encode($rawData, JSON_UNESCAPED_UNICODE)
        );
        $this->putIfColumnExists($paymentUpdate, 'payments', 'updated_at', now('Asia/Ho_Chi_Minh'));
        DB::table('payments')->where('id', $payment->id)->update($paymentUpdate);

        DB::table('orders')
            ->where('id', $order->id)
            ->whereNotIn('status', ['completed', 'shipping', 'cancelled'])
            ->update(['status' => 'cancelled']);
    }

    private function calculateVoucherDiscount(?string $voucherCode, float $subtotal, int $paymentMethodId): array
    {
        $voucherCode = trim((string) $voucherCode);

        if ($voucherCode === '') {
            return [null, 0];
        }

        $query = DB::table('vouchers')->whereRaw('UPPER(code) = ?', [Str::upper($voucherCode)]);

        if (Schema::hasColumn('vouchers', 'is_active')) {
            $query->where('is_active', 1);
        } elseif (Schema::hasColumn('vouchers', 'status')) {
            $query->where(function ($builder) {
                $builder->where('status', 1)->orWhere('status', 'active');
            });
        }

        $voucher = $query->lockForUpdate()->first();

        if (! $voucher) {
            throw new RuntimeException('Mã giảm giá không hợp lệ hoặc đã bị tắt.');
        }

        $now = now('Asia/Ho_Chi_Minh');
        $startDate = $voucher->start_date ?? null;
        $endDate = $voucher->expired_at ?? $voucher->end_date ?? null;

        if ($startDate && $now->lt(Carbon::parse($startDate))) {
            throw new RuntimeException('Mã giảm giá chưa đến thời gian sử dụng.');
        }

        if ($endDate && $now->gt(Carbon::parse($endDate))) {
            throw new RuntimeException('Mã giảm giá đã hết hạn.');
        }

        $usageLimit = (int) ($voucher->quantity ?? $voucher->usage_limit ?? 0);
        $usedCount = (int) ($voucher->used_count ?? 0);

        if ($usageLimit > 0 && $usedCount >= $usageLimit) {
            throw new RuntimeException('Mã giảm giá đã hết lượt sử dụng.');
        }

        $minimumOrder = (float) ($voucher->min_order_value ?? 0);

        if ($subtotal < $minimumOrder) {
            throw new RuntimeException(
                'Đơn hàng tối thiểu ' . number_format($minimumOrder, 0, ',', '.') . 'đ để dùng mã này.'
            );
        }

        if (Schema::hasTable('voucher_payment_methods')) {
            $restrictedMethods = DB::table('voucher_payment_methods')
                ->where('voucher_id', $voucher->id)
                ->pluck('payment_method_id');

            if ($restrictedMethods->isNotEmpty() && ! $restrictedMethods->contains($paymentMethodId)) {
                throw new RuntimeException('Mã giảm giá không áp dụng cho phương thức thanh toán đã chọn.');
            }
        }

        $discountType = $voucher->discount_type ?? 'fixed';
        $discountValue = (float) ($voucher->discount_value ?? 0);

        if ($discountType === 'percent') {
            $discount = $subtotal * ($discountValue / 100);
            $maximumDiscount = (float) (
                $voucher->max_discount_value
                ?? $voucher->max_discount_amount
                ?? 0
            );

            if ($maximumDiscount > 0) {
                $discount = min($discount, $maximumDiscount);
            }
        } else {
            $discount = min($discountValue, $subtotal);
        }

        return [(int) $voucher->id, (float) round($discount)];
    }

    private function saveDefaultAddress(int $userId, array $validated): int
    {
        $address = DB::table('addresses')
            ->where('user_id', $userId)
            ->where('is_default', 1)
            ->first();

        $data = [
            'receiver_name' => $validated['shipping_name'],
            'phone' => $validated['shipping_phone'],
            'address_line' => $validated['shipping_address'],
            'is_default' => 1,
        ];

        if ($address) {
            DB::table('addresses')->where('id', $address->id)->update($data);
            return (int) $address->id;
        }

        return (int) DB::table('addresses')->insertGetId(['user_id' => $userId] + $data);
    }

    private function findPaymentMethod(string $method): ?object
    {
        if (Schema::hasColumn('payment_methods', 'code')) {
            $paymentMethod = DB::table('payment_methods')->where('code', $method)->first();

            if ($paymentMethod) {
                return $paymentMethod;
            }
        }

        $nameKeyword = match ($method) {
            'cod' => 'COD',
            'bank' => 'ngân hàng',
            'vnpay' => 'VNPAY',
        };

        return DB::table('payment_methods')
            ->where('name', 'like', '%' . $nameKeyword . '%')
            ->first();
    }

    private function providerFromMethodName(string $name): string
    {
        $name = Str::lower(Str::ascii($name));

        if (str_contains($name, 'vnpay')) {
            return 'vnpay';
        }

        if (str_contains($name, 'ngan hang') || str_contains($name, 'chuyen khoan')) {
            return 'bank';
        }

        return 'cod';
    }

    private function generateOrderCode(int $orderId): string
    {
        do {
            $code = 'ELLY'
                . now('Asia/Ho_Chi_Minh')->format('ymdHis')
                . str_pad((string) $orderId, 5, '0', STR_PAD_LEFT)
                . Str::upper(Str::random(2));
        } while (Order::where('order_code', $code)->exists());

        return $code;
    }

    private function generateTransactionRef(int $orderId): string
    {
        return 'PAY'
            . now('Asia/Ho_Chi_Minh')->format('YmdHis')
            . str_pad((string) $orderId, 6, '0', STR_PAD_LEFT)
            . random_int(100, 999);
    }

    private function bankTransferContent(string $orderCode): string
    {
        // Không dấu, ngắn và chứa nguyên mã đơn để webhook nhận diện chính xác.
        return Str::upper(Str::ascii($orderCode));
    }

    /**
     * Tìm payment VNPAY tương thích database mới và database production cũ.
     *
     * - Nếu có cột transaction_ref: ưu tiên tìm theo transaction_ref.
     * - Nếu không có cột hoặc bản ghi cũ chưa lưu transaction_ref:
     *   tách order_id từ vnp_TxnRef rồi tìm payment mới nhất của đơn.
     */
    private function findVnpayPayment(string $transactionRef, bool $lockForUpdate = false): ?object
    {
        $transactionRef = trim($transactionRef);

        if ($transactionRef === '') {
            return null;
        }

        if (Schema::hasColumn('payments', 'transaction_ref')) {
            $queryByReference = DB::table('payments')
                ->where('transaction_ref', $transactionRef)
                ->orderByDesc('id');

            if ($lockForUpdate) {
                $queryByReference->lockForUpdate();
            }

            $payment = $queryByReference->first();

            if ($payment) {
                return $payment;
            }
        }

        $orderId = $this->orderIdFromTransactionRef($transactionRef);

        if ($orderId === null) {
            return null;
        }

        $queryByOrder = DB::table('payments')
            ->where('order_id', $orderId)
            ->orderByDesc('id');

        if ($lockForUpdate) {
            $queryByOrder->lockForUpdate();
        }

        return $queryByOrder->first();
    }

    /**
     * vnp_TxnRef được sinh theo dạng:
     * PAY + YYYYMMDDHHMMSS + order_id 6 chữ số + 3 số ngẫu nhiên.
     *
     * Ví dụ:
     * PAY20260801151145 000045 430
     */
    private function orderIdFromTransactionRef(string $transactionRef): ?int
    {
        if (! preg_match('/^PAY\d{14}(\d{6})\d{3}$/', $transactionRef, $matches)) {
            return null;
        }

        $orderId = (int) $matches[1];

        return $orderId > 0 ? $orderId : null;
    }

    private function buildVietQrUrl(string $transferContent, float $amount): string
    {
        $bankId = trim((string) config('elly.bank.id'));
        $accountNo = preg_replace('/\s+/', '', (string) config('elly.bank.account_no'));
        $accountName = trim((string) config('elly.bank.account_name'));
        $template = trim((string) config('elly.bank.qr_template', 'compact2'));

        if ($bankId === '' || $accountNo === '' || $accountName === '') {
            throw new RuntimeException('Chưa cấu hình BANK_ID, BANK_ACCOUNT_NO và BANK_ACCOUNT_NAME trong .env.');
        }

        $baseUrl = sprintf(
            'https://img.vietqr.io/image/%s-%s-%s.png',
            rawurlencode($bankId),
            rawurlencode($accountNo),
            rawurlencode($template)
        );

        return $baseUrl . '?' . http_build_query([
            'amount' => (int) round($amount),
            'addInfo' => $transferContent,
            'accountName' => Str::upper(Str::ascii($accountName)),
        ], '', '&', PHP_QUERY_RFC3986);
    }

    private function buildVnpayPaymentUrl(
        Request $request,
        string $transactionRef,
        string $orderCode,
        float $amount,
        Carbon $expiresAt
    ): string {
        $payUrl = trim((string) config('elly.vnpay.pay_url'));
        $tmnCode = trim((string) config('elly.vnpay.tmn_code'));
        $hashSecret = trim((string) config('elly.vnpay.hash_secret'));
        $returnUrl = trim((string) config('elly.vnpay.return_url'));

        if ($payUrl === '' || $tmnCode === '' || $hashSecret === '' || $returnUrl === '') {
            throw new RuntimeException('Chưa cấu hình đầy đủ VNPAY_TMN_CODE, VNPAY_HASH_SECRET và VNPAY_RETURN_URL.');
        }

        $inputData = [
            'vnp_Version' => '2.1.0',
            'vnp_Command' => 'pay',
            'vnp_TmnCode' => $tmnCode,
            'vnp_Amount' => (int) round($amount * 100),
            'vnp_CreateDate' => now('Asia/Ho_Chi_Minh')->format('YmdHis'),
            'vnp_CurrCode' => 'VND',
            'vnp_IpAddr' => $request->ip() ?: '127.0.0.1',
            'vnp_Locale' => 'vn',
            'vnp_OrderInfo' => 'Thanh toan don hang ' . $orderCode,
            'vnp_OrderType' => 'other',
            'vnp_ReturnUrl' => $returnUrl,
            'vnp_TxnRef' => $transactionRef,
            'vnp_ExpireDate' => $expiresAt->format('YmdHis'),
        ];

        ksort($inputData);
        $hashData = $this->buildVnpayHashData($inputData);
        $secureHash = hash_hmac('sha512', $hashData, $hashSecret);

        return $payUrl . '?' . $hashData . '&vnp_SecureHash=' . $secureHash;
    }

    private function extractVnpayData(Request $request): array
    {
        $data = [];

        foreach ($request->query() as $key => $value) {
            if (str_starts_with($key, 'vnp_')) {
                $data[$key] = $value;
            }
        }

        return $data;
    }

    private function validateVnpaySignature(array $inputData): bool
    {
        $receivedHash = strtolower(trim((string) ($inputData['vnp_SecureHash'] ?? '')));
        $hashSecret = trim((string) config('elly.vnpay.hash_secret'));

        if ($receivedHash === '' || $hashSecret === '') {
            return false;
        }

        unset($inputData['vnp_SecureHash'], $inputData['vnp_SecureHashType']);
        ksort($inputData);

        $calculatedHash = strtolower(hash_hmac(
            'sha512',
            $this->buildVnpayHashData($inputData),
            $hashSecret
        ));

        return hash_equals($calculatedHash, $receivedHash);
    }

    private function buildVnpayHashData(array $data): string
    {
        $parts = [];

        foreach ($data as $key => $value) {
            if ($value === null || $value === '') {
                continue;
            }

            $parts[] = urlencode((string) $key) . '=' . urlencode((string) $value);
        }

        return implode('&', $parts);
    }

    private function computedPaymentStatus(object $payment): string
    {
        if ($payment->status === 'paid') {
            return 'paid';
        }

        if (! empty($payment->expires_at)
            && now('Asia/Ho_Chi_Minh')->greaterThan(Carbon::parse($payment->expires_at))) {
            return 'expired';
        }

        return (string) $payment->status;
    }


    private function productStockColumn(): string
    {
        foreach (['stock_count', 'quantity', 'stock'] as $column) {
            if (Schema::hasColumn('products', $column)) {
                return $column;
            }
        }

        throw new RuntimeException('Bảng products chưa có cột số lượng tồn kho.');
    }

    private function putIfColumnExists(array &$data, string $table, string $column, mixed $value): void
    {
        if (Schema::hasColumn($table, $column)) {
            $data[$column] = $value;
        }
    }
}
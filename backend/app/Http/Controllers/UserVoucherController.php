<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\UserVoucher;
use App\Models\Voucher;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;

/**
 * Controller quản lý voucher mà người dùng đã lưu.
 */
class UserVoucherController extends Controller
{
    /**
     * Alias cho GET /api/my-vouchers.
     */
    public function index(Request $request): JsonResponse
    {
        return $this->requestDiscountCodes($request);
    }

    /**
     * Trả về thông tin tài khoản hiện tại.
     */
    public function requestAccountInfo(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! $user) {
            return response()->json([
                'success' => false,
                'message' => 'Bạn chưa đăng nhập.',
            ], 401);
        }

        return response()->json([
            'success' => true,
            'data' => User::getAccountInfo($user->id),
        ]);
    }

    /**
     * Lấy danh sách voucher chưa sử dụng của người dùng.
     */
    public function requestDiscountCodes(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! $user) {
            return response()->json([
                'success' => false,
                'message' => 'Bạn chưa đăng nhập.',
            ], 401);
        }

        $myVouchers = UserVoucher::query()
            ->with([
                'voucher' => function ($query) {
                    $query->withCount('products');
                },
            ])
            ->where('user_id', $user->id)
            ->where('is_used', 0)
            ->orderByDesc('received_at')
            ->get()
            ->filter(function (UserVoucher $userVoucher) {
                return $userVoucher->voucher !== null
                    && $this->isVoucherAvailable($userVoucher->voucher);
            })
            ->values();

        // Trả mảng trực tiếp để tương thích với frontend hiện tại.
        return response()->json($myVouchers);
    }

    /**
     * POST /api/my-vouchers/{voucherId}
     * Lưu voucher từ trang chủ vào "Mã giảm giá của tôi".
     */
    public function saveVoucher(Request $request, int $voucherId): JsonResponse
    {
        $user = $request->user();

        if (! $user) {
            return response()->json([
                'success' => false,
                'message' => 'Bạn cần đăng nhập để lưu mã giảm giá.',
            ], 401);
        }

        $voucher = Voucher::query()->find($voucherId);

        return $this->saveVoucherForUser($user->id, $voucher);
    }

    /**
     * POST /api/my-vouchers/save-by-code
     * Lưu voucher bằng mã được nhập trong trang hồ sơ.
     */
    public function saveVoucherByCode(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! $user) {
            return response()->json([
                'success' => false,
                'message' => 'Bạn cần đăng nhập để lưu mã giảm giá.',
            ], 401);
        }

        $validated = $request->validate([
            'code' => ['required', 'string', 'max:50'],
        ]);

        $code = strtoupper(trim($validated['code']));

        $voucher = Voucher::query()
            ->whereRaw('UPPER(code) = ?', [$code])
            ->first();

        return $this->saveVoucherForUser($user->id, $voucher);
    }

    /**
     * Giữ lại hàm cũ để tương thích luồng áp dụng voucher.
     */
    public function applyDiscountCode(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! $user) {
            return response()->json([
                'success' => false,
                'message' => 'Bạn chưa đăng nhập.',
            ], 401);
        }

        $discountCode = (string) $request->input(
            'discountCode',
            $request->input('code', '')
        );

        $result = User::validateDiscountCode(
            $user->id,
            strtoupper(trim($discountCode))
        );

        if (! $result['valid']) {
            return response()->json([
                'success' => false,
                'message' => $result['message'],
            ], 422);
        }

        return response()->json([
            'success' => true,
            'message' => $result['message'],
            'data' => $result['voucher'],
        ]);
    }

    /**
     * Lưu voucher cho người dùng và xử lý trường hợp đã lưu trước đó.
     */
    private function saveVoucherForUser(
        int $userId,
        ?Voucher $voucher
    ): JsonResponse {
        if (! $voucher) {
            return response()->json([
                'success' => false,
                'message' => 'Không tìm thấy mã giảm giá.',
            ], 404);
        }

        if (! $this->isVoucherAvailable($voucher)) {
            return response()->json([
                'success' => false,
                'message' => 'Mã giảm giá đã hết hạn, hết lượt hoặc đang không hoạt động.',
            ], 422);
        }

        $existing = UserVoucher::query()
            ->where('user_id', $userId)
            ->where('voucher_id', $voucher->id)
            ->first();

        if ($existing) {
            if ((bool) $existing->is_used) {
                return response()->json([
                    'success' => false,
                    'message' => 'Bạn đã sử dụng mã giảm giá này trước đó.',
                ], 422);
            }

            $existing->load([
                'voucher' => function ($query) {
                    $query->withCount('products');
                },
            ]);

            return response()->json([
                'success' => true,
                'already_saved' => true,
                'message' => 'Mã giảm giá này đã có trong kho voucher của bạn.',
                'data' => $existing,
            ]);
        }

        $userVoucher = UserVoucher::query()->create([
            'user_id' => $userId,
            'voucher_id' => $voucher->id,
            'is_used' => 0,
            'used_at' => null,
            'received_at' => now(),
        ]);

        $userVoucher->load([
            'voucher' => function ($query) {
                $query->withCount('products');
            },
        ]);

        return response()->json([
            'success' => true,
            'already_saved' => false,
            'message' => 'Đã lưu mã giảm giá vào "Mã giảm giá của tôi".',
            'data' => $userVoucher,
        ], 201);
    }

    /**
     * Kiểm tra voucher còn hiệu lực để lưu và sử dụng hay không.
     */
    private function isVoucherAvailable(Voucher $voucher): bool
    {
        $now = now();

        if (
            Schema::hasColumn('vouchers', 'status')
            && (int) $voucher->status !== 1
        ) {
            return false;
        }

        if (
            Schema::hasColumn('vouchers', 'is_active')
            && (int) $voucher->is_active !== 1
        ) {
            return false;
        }

        if (
            $voucher->start_date
            && $now->lt($voucher->start_date)
        ) {
            return false;
        }

        if (
            $voucher->expired_at
            && $now->gt($voucher->expired_at)
        ) {
            return false;
        }

        $quantity = (int) ($voucher->quantity ?? 0);
        $usedCount = (int) ($voucher->used_count ?? 0);

        // quantity <= 0 được xem là không giới hạn.
        if ($quantity > 0 && $usedCount >= $quantity) {
            return false;
        }

        return true;
    }
}

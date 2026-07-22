<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;

/**
 * ::C_XemMaGG (Controller) — Sơ đồ tuần tự "Xem mã giảm giá".
 * Boundary (View): my-app/src/pages/Profile/Profile.jsx (tab "Mã giảm giá"),
 * my-app/src/components/VoucherList/MyVoucher.jsx.
 * Entity: App\Models\User (::E_TaiKhoan).
 */
class UserVoucherController extends Controller
{
    /**
     * Alias cho route GET /api/my-vouchers.
     */
    public function index(Request $request)
    {
        return $this->requestDiscountCodes($request);
    }

    /** Bước 2: requestAccountInfo(userId) */
    public function requestAccountInfo(Request $request)
    {
        $user = $request->user();

        if (!$user) {
            return response()->json(['message' => 'Unauthenticated'], 401);
        }

        // Bước 3: getAccountInfo(userId) -> ::E_TaiKhoan
        $accountInfo = User::getAccountInfo($user->id);

        // Bước 6: Hiển thị trang Thông tin tài khoản
        return response()->json([
            'success' => true,
            'data' => $accountInfo,
        ]);
    }

    /** Bước 8: requestDiscountCodes(userId) */
    public function requestDiscountCodes(Request $request)
    {
        $user = $request->user();

        if (!$user) {
            return response()->json(['message' => 'Unauthenticated'], 401);
        }

        // Bước 9: getDiscountCodes(userId) -> ::E_TaiKhoan
        $myVouchers = User::getDiscountCodes($user->id);

        // Bước 12: Hiển thị danh sách mã giảm giá
        return response()->json($myVouchers);
    }

    /** Bước 14: applyDiscountCode(userId, discountCode) */
    public function applyDiscountCode(Request $request)
    {
        $user = $request->user();

        if (!$user) {
            return response()->json(['message' => 'Unauthenticated'], 401);
        }

        $discountCode = $request->input('discountCode');

        // Bước 15: validateDiscountCode(discountCode) -> ::E_TaiKhoan
        $result = User::validateDiscountCode($user->id, $discountCode);

        if (!$result['valid']) {
            // Bước 19/20: Lỗi "Mã giảm giá không hợp lệ hoặc đã hết hạn"
            return response()->json([
                'success' => false,
                'message' => $result['message'],
            ], 422);
        }

        // Bước 17/18: Thông báo "Áp dụng mã giảm giá thành công"
        return response()->json([
            'success' => true,
            'message' => $result['message'],
            'data' => $result['voucher'],
        ]);
    }
}

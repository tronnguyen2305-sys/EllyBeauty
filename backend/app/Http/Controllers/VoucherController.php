<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\Voucher;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class VoucherController extends Controller
{
    /**
     * API công khai GET /api/vouchers.
     * Trả về mảng voucher trực tiếp để tương thích frontend cũ.
     */
    public function index(): JsonResponse
    {
        return response()->json($this->loadVoucherList());
    }

    // Boundary XemMaGiamGia -> Controller: requestVoucherList()
    public function requestVoucherList(): JsonResponse
    {
        $dsVoucher = $this->loadVoucherList();

        return response()->json([
            'dsVoucher' => $dsVoucher,
            'vouchers' => $dsVoucher,
            'coupons' => $dsVoucher,
            'data' => $dsVoucher,
        ]);
    }

    // Alias giữ tương thích route cũ /admin/coupons
    public function coupons(): JsonResponse
    {
        return $this->requestVoucherList();
    }

    // Boundary XemMaGiamGia -> Controller: requestDetailVoucher(voucherId)
    public function requestDetailVoucher($voucherId): JsonResponse
    {
        $voucherDetail = Voucher::getVoucherById($voucherId);

        if (!$voucherDetail) {
            return response()->json(['message' => 'Không tìm thấy mã giảm giá.'], 404);
        }

        return response()->json([
            'voucherDetail' => $voucherDetail,
            'voucher' => $voucherDetail,
            'data' => $voucherDetail,
        ]);
    }

    // Boundary CapNhatMaGiamGia -> Controller: getVoucher(voucherId)
    public function getVoucher($voucherId): JsonResponse
    {
        $voucher = Voucher::findById($voucherId);

        if (!$voucher) {
            return response()->json(['message' => 'Không tìm thấy mã giảm giá.'], 404);
        }

        return response()->json([
            'voucher' => Voucher::formatVoucher($voucher),
            'data' => Voucher::formatVoucher($voucher),
        ]);
    }

    // Boundary TimKiemMaGiamGia -> Controller: searchVoucher(keyword)
    public function searchVoucher($keyword): JsonResponse
    {
        if (trim((string) $keyword) === '') {
            return response()->json(['message' => 'Vui lòng nhập từ khóa để tìm kiếm'], 422);
        }

        $dsVoucher = Voucher::findByName($keyword);

        return response()->json([
            'dsVoucher' => $dsVoucher,
            'vouchers' => $dsVoucher,
            'coupons' => $dsVoucher,
            'data' => $dsVoucher,
        ]);
    }

    // Boundary ThemMaGiamGia -> Controller: createVoucher(voucherData)
    public function createVoucher(Request $request): JsonResponse
    {
        $voucherData = $this->validateVoucherData($request);

        if (Voucher::checkDuplicateCode($voucherData['code'])) {
            return response()->json(['message' => 'Mã giảm giá đã tồn tại'], 422);
        }

        $voucherId = Voucher::saveVoucher($voucherData);

        return response()->json([
            'message' => 'Thêm mã giảm giá thành công',
            'voucherId' => $voucherId,
            'id' => $voucherId,
        ], 201);
    }

    // Alias nếu route cũ dùng createCoupon
    public function createCoupon(Request $request): JsonResponse
    {
        return $this->createVoucher($request);
    }

    // Boundary CapNhatMaGiamGia -> Controller: submitUpdateVoucher(voucherId, data)
    public function submitUpdateVoucher(Request $request, $voucherId): JsonResponse
    {
        $voucher = Voucher::findById($voucherId);
        if (!$voucher) {
            return response()->json(['message' => 'Không tìm thấy mã giảm giá.'], 404);
        }

        $data = $this->validateVoucherData($request, true, $voucherId);

        if (isset($data['code']) && Voucher::checkDuplicateCode($data['code'], $voucherId)) {
            return response()->json(['message' => 'Mã giảm giá đã tồn tại'], 422);
        }

        Voucher::updateVoucher($voucherId, $data);

        return response()->json([
            'message' => 'Cập nhật voucher thành công',
            'return' => true,
        ]);
    }

    // Alias nếu route cũ dùng updateCoupon
    public function updateCoupon(Request $request, $id): JsonResponse
    {
        return $this->submitUpdateVoucher($request, $id);
    }

    // Boundary XoaMaGiamGia -> Controller: deleteVoucher(voucherId)
    public function deleteVoucher($voucherId): JsonResponse
    {
        $voucher = Voucher::findById($voucherId);
        if (!$voucher) {
            return response()->json(['message' => 'Không tìm thấy mã giảm giá.'], 404);
        }

        if (Voucher::checkVoucherUsedInOrders($voucherId)) {
            Voucher::setStatus($voucherId, 'Không hoạt động');
            return response()->json([
                'message' => 'Mã đã được sử dụng trong đơn hàng, hệ thống đã chuyển sang trạng thái Không hoạt động',
                'return' => true,
            ]);
        }

        Voucher::deleteVoucher($voucherId);

        return response()->json([
            'message' => 'Xóa mã giảm giá thành công',
            'return' => true,
        ]);
    }

    // Alias nếu route cũ dùng deleteCoupon
    public function deleteCoupon($id): JsonResponse
    {
        return $this->deleteVoucher($id);
    }

    /**
     * GET /api/vouchers/{voucherId}/products
     * Ưu tiên phương thức/quan hệ có sẵn; nếu chưa có thì lọc theo brand_id/category_id.
     */
    public function getVoucherProducts($voucherId): JsonResponse
    {
        $voucher = Voucher::query()->find($voucherId);

        if (!$voucher) {
            return response()->json([
                'message' => 'Không tìm thấy mã giảm giá.',
                'products' => [],
                'data' => [],
            ], 404);
        }

        if (method_exists($voucher, 'products')) {
            $products = $voucher->products()->get();

            return response()->json([
                'products' => $products,
                'data' => $products,
            ]);
        }

        $query = Product::query();

        if (!empty($voucher->category_id)) {
            $query->where('category_id', $voucher->category_id);
        }

        if (!empty($voucher->brand_id)) {
            $query->where('brand_id', $voucher->brand_id);
        }

        if (isset($voucher->is_active)) {
            $query->where('is_active', 1);
        }

        $products = $query->get();

        return response()->json([
            'products' => $products,
            'data' => $products,
        ]);
    }

    /**
     * Tải danh sách voucher mà không phụ thuộc vào phương thức model tự tạo.
     */
    private function loadVoucherList()
    {
        return Voucher::query()
            ->orderByDesc('id')
            ->get();
    }

    private function validateVoucherData(Request $request, bool $partial = false, $voucherId = null): array
    {
        $required = $partial ? 'sometimes' : 'required';

        $data = $request->validate([
            'code' => [$required, 'string', 'max:50', Rule::unique('vouchers', 'code')->ignore($voucherId)],
            'discount_type' => [$required, 'in:fixed,percent'],
            'discount_value' => [$required, 'numeric', 'min:0'],
            'min_order_value' => ['sometimes', 'nullable', 'numeric', 'min:0'],
            'max_discount_value' => ['sometimes', 'nullable', 'numeric', 'min:0'],
            'quantity' => [$required, 'integer', 'min:1'],
            'start_date' => [$required, 'date'],
            'expired_at' => [$required, 'date'],
            'description' => ['sometimes', 'nullable', 'string'],
            'is_active' => ['sometimes', 'boolean'],
        ], [
            'code.required' => 'Vui lòng nhập mã giảm giá',
            'discount_type.required' => 'Vui lòng chọn loại giảm giá',
            'discount_value.required' => 'Vui lòng nhập giá trị giảm',
            'quantity.required' => 'Vui lòng nhập số lượng mã giảm giá',
            'quantity.min' => 'Số lượng phải lớn hơn 0',
            'start_date.required' => 'Vui lòng nhập ngày bắt đầu',
            'expired_at.required' => 'Vui lòng nhập hạn dùng',
            'expired_at.date' => 'Hạn dùng không hợp lệ',
        ]);

        if (isset($data['start_date'], $data['expired_at']) && Carbon::parse($data['expired_at'])->lt(Carbon::parse($data['start_date']))) {
            abort(response()->json(['message' => 'Hạn dùng phải lớn hơn hoặc bằng ngày bắt đầu'], 422));
        }

        if (($data['discount_type'] ?? null) === 'percent' && isset($data['discount_value']) && (float) $data['discount_value'] > 100) {
            abort(response()->json(['message' => 'Giá trị giảm phần trăm không được lớn hơn 100'], 422));
        }

        return $data;
    }
}

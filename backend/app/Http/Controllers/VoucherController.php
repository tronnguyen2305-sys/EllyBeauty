<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\Voucher;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\Rule;

class VoucherController extends Controller
{
    /**
     * API công khai GET /api/vouchers.
     * Trả về mảng voucher trực tiếp để tương thích frontend cũ.
     */
    public function index(): JsonResponse
    {
        $query = Voucher::query()->withCount('products');

        if (Schema::hasColumn('vouchers', 'status')) {
            $query->where('status', 1);
        }

        if (Schema::hasColumn('vouchers', 'is_active')) {
            $query->where('is_active', 1);
        }

        if (Schema::hasColumn('vouchers', 'start_date')) {
            $query->where('start_date', '<=', now());
        }

        if (Schema::hasColumn('vouchers', 'expired_at')) {
            $query->where('expired_at', '>=', now());
        }

        $vouchers = $query
            ->orderByDesc('id')
            ->get()
            ->filter(function (Voucher $voucher) {
                $quantity = (int) ($voucher->quantity ?? 0);
                $usedCount = (int) ($voucher->used_count ?? 0);

                return $quantity <= 0 || $usedCount < $quantity;
            })
            ->map(fn (Voucher $voucher) => Voucher::formatVoucher($voucher))
            ->values();

        return response()->json($vouchers);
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
        $voucher = Voucher::query()
            ->withCount('products')
            ->find($voucherId);

        if (! $voucher) {
            return response()->json([
                'success' => false,
                'message' => 'Không tìm thấy mã giảm giá.',
            ], 404);
        }

        $voucherDetail = Voucher::formatVoucher($voucher);
        $voucherDetail['applicable_scope'] = $this->buildApplicableScope($voucher);

        return response()->json([
            'success' => true,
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
            'voucher' => Voucher::getVoucherById($voucherId),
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
     * Trả về đúng các sản phẩm được áp dụng voucher.
     */
    public function getVoucherProducts($voucherId): JsonResponse
    {
        $voucher = Voucher::query()
            ->withCount('products')
            ->find($voucherId);

        if (! $voucher) {
            return response()->json([
                'success' => false,
                'message' => 'Không tìm thấy mã giảm giá.',
                'voucher' => null,
                'products' => [],
                'data' => [],
            ], 404);
        }

        $query = Product::query()->with([
            'brand',
            'category',
            'images',
            'reviews',
            'promotions',
        ]);

        $explicitProductIds = collect();

        if (Schema::hasTable('voucher_products')) {
            $explicitProductIds = DB::table('voucher_products')
                ->where('voucher_id', $voucher->id)
                ->pluck('product_id');
        }

        if ($explicitProductIds->isNotEmpty()) {
            $query->whereIn('id', $explicitProductIds);
        } else {
            if (
                Schema::hasColumn('vouchers', 'category_id')
                && ! empty($voucher->category_id)
            ) {
                $query->where('category_id', $voucher->category_id);
            }

            if (
                Schema::hasColumn('vouchers', 'brand_id')
                && ! empty($voucher->brand_id)
            ) {
                $query->where('brand_id', $voucher->brand_id);
            }
        }

        if (Schema::hasColumn('products', 'is_active')) {
            $query->where('is_active', 1);
        } elseif (Schema::hasColumn('products', 'status')) {
            $query->where('status', 1);
        }

        $products = $query->orderByDesc('id')->get();

        $voucherDetail = Voucher::formatVoucher($voucher);
        $voucherDetail['applicable_scope'] = $this->buildApplicableScope($voucher);

        return response()->json([
            'success' => true,
            'voucher' => $voucherDetail,
            'products' => $products,
            'data' => $products,
        ]);
    }

    /**
     * Mô tả phạm vi sản phẩm được áp dụng voucher.
     */
    private function buildApplicableScope(Voucher $voucher): string
    {
        $productsCount = (int) ($voucher->products_count ?? 0);

        if ($productsCount > 0) {
            return 'Áp dụng cho ' . $productsCount . ' sản phẩm được chọn.';
        }

        if (
            Schema::hasColumn('vouchers', 'category_id')
            && ! empty($voucher->category_id)
        ) {
            return 'Áp dụng cho các sản phẩm thuộc danh mục được chỉ định.';
        }

        if (
            Schema::hasColumn('vouchers', 'brand_id')
            && ! empty($voucher->brand_id)
        ) {
            return 'Áp dụng cho các sản phẩm thuộc thương hiệu được chỉ định.';
        }

        return 'Áp dụng cho tất cả sản phẩm đủ điều kiện.';
    }

    /**
     * Tải danh sách voucher mà không phụ thuộc vào phương thức model tự tạo.
     */
    private function loadVoucherList()
    {
        return Voucher::query()
            ->withCount('products')
            ->orderByDesc('id')
            ->get()
            ->map(fn (Voucher $voucher) => Voucher::formatVoucher($voucher))
            ->values();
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
            'start_date.date' => 'Ngày bắt đầu không hợp lệ',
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

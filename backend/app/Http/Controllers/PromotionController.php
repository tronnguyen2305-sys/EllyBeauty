<?php

namespace App\Http\Controllers;

use App\Models\Promotion;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class PromotionController extends Controller
{
    /**
     * USER SIDE - giữ chức năng cũ: lấy danh sách khuyến mãi.
     * GET /api/promotions
     */
    public function index(): JsonResponse
    {
        $dsPromotion = Promotion::getAllPromotion();

        return response()->json($dsPromotion);
    }

    /**
     * USER SIDE - giữ chức năng cũ: xem chi tiết khuyến mãi.
     * GET /api/promotions/{id}
     */
    public function show(int $id): JsonResponse
    {
        $promotionDetail = Promotion::getPromotionById($id);

        if (!$promotionDetail) {
            return response()->json(['message' => 'Không tìm thấy khuyến mãi.'], 404);
        }

        return response()->json($promotionDetail);
    }

    /**
     * VIEW Promotion -> Controller PromotionController
     * openAddPromotionForm()
     */
    public function openAddPromotionForm(): JsonResponse
    {
        return response()->json([
            'message' => 'Trả về form thêm khuyến mãi',
            'form' => [
                'name' => '',
                'discountType' => 'amount',
                'discountValue' => 0,
                'startDate' => null,
                'endDate' => null,
                'applyScope' => 'product',
                'status' => 'active',
            ],
        ]);
    }

    /**
     * VIEW Promotion -> Controller PromotionController
     * loadScopeData(scopeType)
     */
    public function loadScopeData(string $scopeType): JsonResponse
    {
        $scopeType = $this->normalizeScopeType($scopeType);

        if ($scopeType === 'product') {
            $dsProduct = Promotion::getAllProducts();

            return response()->json([
                'scopeType' => 'product',
                'products' => $dsProduct,
                'data' => $dsProduct,
            ]);
        }

        if ($scopeType === 'category') {
            $dsCategory = Promotion::getAllCatergories();

            return response()->json([
                'scopeType' => 'category',
                'categories' => $dsCategory,
                'data' => $dsCategory,
            ]);
        }

        if ($scopeType === 'brand') {
            $dsBrand = Promotion::getAllBrands();

            return response()->json([
                'scopeType' => 'brand',
                'brands' => $dsBrand,
                'data' => $dsBrand,
            ]);
        }

        return response()->json([
            'scopeType' => 'all',
            'data' => [],
        ]);
    }

    /**
     * VIEW Promotion -> Controller PromotionController
     * requestPromotionList()
     */
    public function requestPromotionList(): JsonResponse
    {
        $dsPromotion = Promotion::getAllPromotion();

        return response()->json([
            'promotions' => $dsPromotion,
            'data' => $dsPromotion,
        ]);
    }

    /**
     * VIEW Promotion -> Controller PromotionController
     * requestDetailPromotion(promotionId)
     */
    public function requestDetailPromotion(int $promotionId): JsonResponse
    {
        $promotionDetail = Promotion::getPromotionById($promotionId);

        if (!$promotionDetail) {
            return response()->json(['message' => 'Không tìm thấy khuyến mãi.'], 404);
        }

        return response()->json([
            'promotion' => $promotionDetail,
            'data' => $promotionDetail,
        ]);
    }

    /**
     * VIEW Promotion -> Controller PromotionController
     * getPromotion(promotionId)
     */
    public function getPromotion(int $promotionId): JsonResponse
    {
        $promotion = Promotion::findById($promotionId);

        if (!$promotion) {
            return response()->json(['message' => 'Không tìm thấy khuyến mãi.'], 404);
        }

        return response()->json([
            'promotion' => $promotion,
            'data' => $promotion,
        ]);
    }

    /**
     * VIEW Promotion -> Controller PromotionController
     * submitAddPromotion(promotionData)
     */
    public function submitAddPromotion(Request $request): JsonResponse
    {
        return $this->savePromotion($request);
    }

    /**
     * VIEW Promotion -> Controller PromotionController
     * savePromotion(promotionData)
     */
    public function savePromotion(Request $request): JsonResponse
    {
        $data = $this->validatePromotionData($request, false);

        if ($data instanceof JsonResponse) {
            return $data;
        }

        [$promotionId, $appliedCount, $promotion] = DB::transaction(function () use ($data) {
            $promotionId = Promotion::insertPromotion($data);
            $appliedCount = Promotion::applyPromotionToScope(
                $promotionId,
                $data['apply_scope'],
                $data['scope_ids']
            );

            return [
                $promotionId,
                $appliedCount,
                Promotion::getPromotionById($promotionId),
            ];
        });

        return response()->json([
            'message' => 'Thêm chương trình khuyến mãi thành công',
            'promotionid' => $promotionId,
            'promotionId' => $promotionId,
            'applied_count' => $appliedCount,
            'promotion' => $promotion,
            'data' => $promotion,
        ], 201);
    }

    /**
     * VIEW Promotion -> Controller PromotionController
     * getPromotion(promotionId) + submitUpdatePromotion(promotionId, name, discountType, discountValue, startDate, endDate, applyScope, status)
     */
    public function submitUpdatePromotion(Request $request, int $promotionId): JsonResponse
    {
        if (!Promotion::findById($promotionId)) {
            return response()->json(['message' => 'Không tìm thấy khuyến mãi.'], 404);
        }

        $data = $this->validatePromotionData($request, true);

        if ($data instanceof JsonResponse) {
            return $data;
        }

        $promotion = DB::transaction(function () use ($promotionId, $data) {
            $updated = Promotion::updatePromotion(
                $promotionId,
                $data['name'],
                $data['discount_type'],
                $data['discount_value'],
                $data['start_date'],
                $data['end_date'],
                $data['apply_scope'],
                $data['status']
            );

            Promotion::applyPromotionToScope(
                $promotionId,
                $data['apply_scope'],
                $data['scope_ids']
            );

            return Promotion::getPromotionById($promotionId) ?? $updated;
        });

        return response()->json([
            'message' => 'Cập nhật khuyến mãi thành công',
            'promotion' => $promotion,
            'data' => $promotion,
        ]);
    }

    /**
     * VIEW Promotion -> Controller PromotionController
     * requestDeletePromotion(promotionId)
     */
    public function requestDeletePromotion(int $promotionId): JsonResponse
    {
        $promotion = Promotion::getPromotionById($promotionId);

        if (!$promotion) {
            return response()->json(['message' => 'Không tìm thấy khuyến mãi.'], 404);
        }

        return response()->json([
            'canDelete' => true,
            'message' => 'Trả về xác nhận xóa',
            'promotion' => $promotion,
            'data' => $promotion,
        ]);
    }

    /**
     * VIEW Promotion -> Controller PromotionController
     * confirmDelete(promotionId)
     */
    public function confirmDelete(int $promotionId): JsonResponse
    {
        $promotionData = Promotion::getPromotionById($promotionId);

        if (!$promotionData) {
            return response()->json(['message' => 'Không tìm thấy khuyến mãi.'], 404);
        }

        DB::transaction(function () use ($promotionId) {
            Promotion::removePromotionFromProducts($promotionId);
            Promotion::restoreOriginalPrices($promotionId);
            Promotion::deletePromotion($promotionId);
        });

        $dsPromotion = Promotion::getAllPromotion();

        return response()->json([
            'message' => 'Đã xóa khuyến mãi',
            'success' => true,
            'promotions' => $dsPromotion,
            'data' => $dsPromotion,
        ]);
    }

    /**
     * VIEW Promotion -> Controller PromotionController
     * searchPromotion(keyword)
     */
    public function searchPromotion(?string $keyword = null): JsonResponse
    {
        $keyword = trim((string) $keyword);

        if ($keyword === '') {
            return response()->json(['message' => 'Vui lòng nhập từ khóa để tìm kiếm'], 422);
        }

        $dsPromotion = Promotion::findByName($keyword);

        if ($dsPromotion->isEmpty()) {
            return response()->json([
                'message' => 'Không tìm thấy',
                'promotions' => [],
                'data' => [],
            ]);
        }

        return response()->json([
            'promotions' => $dsPromotion,
            'data' => $dsPromotion,
        ]);
    }

    /* ==========================================================
       ALIAS GIỮ TƯƠNG THÍCH VỚI ROUTE / CODE CŨ
       ========================================================== */

    public function promotions(): JsonResponse
    {
        return $this->requestPromotionList();
    }

    public function createPromotion(Request $request): JsonResponse
    {
        return $this->submitAddPromotion($request);
    }

    public function updatePromotion(Request $request, int $promotionId): JsonResponse
    {
        return $this->submitUpdatePromotion($request, $promotionId);
    }

    public function deletePromotion(int $promotionId): JsonResponse
    {
        return $this->confirmDelete($promotionId);
    }

    public function confirmDeletePromotion(int $promotionId): JsonResponse
    {
        return $this->confirmDelete($promotionId);
    }

    private function validatePromotionData(Request $request, bool $isUpdate): array|JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'name' => 'nullable|string|max:255',
            'discountType' => 'nullable|string|in:amount,percent,fixed',
            'discount_type' => 'nullable|string|in:amount,percent,fixed',
            'discountValue' => 'nullable|numeric|min:0',
            'discount_value' => 'nullable|numeric|min:0',
            'startDate' => 'nullable|date',
            'start_date' => 'nullable|date',
            'endDate' => 'nullable|date',
            'end_date' => 'nullable|date',
            'applyScope' => 'nullable|string',
            'apply_scope' => 'nullable|string',
            'scopeType' => 'nullable|string',
            'status' => 'nullable|string',
            'scopeIds' => 'nullable|array',
            'selectedIds' => 'nullable|array',
            'product_ids' => 'nullable|array',
            'category_ids' => 'nullable|array',
            'brand_ids' => 'nullable|array',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Vui lòng điền đầy đủ thông tin',
                'errors' => $validator->errors(),
            ], 422);
        }

        $name = trim((string) $request->input('name', ''));
        $discountType = $this->normalizeDiscountType(
            $request->input('discountType', $request->input('discount_type', 'amount'))
        );
        $discountValue = $request->input('discountValue', $request->input('discount_value'));
        $startDate = $request->input('startDate', $request->input('start_date'));
        $endDate = $request->input('endDate', $request->input('end_date'));
        // Mặc định "all" để tương thích với giao diện cũ không gửi phạm vi.
        // Giao diện mới luôn gửi applyScope và scopeIds rõ ràng.
        $applyScope = $this->normalizeScopeType(
            $request->input('applyScope', $request->input('apply_scope', $request->input('scopeType', 'all')))
        );
        $status = $this->normalizeStatus((string) $request->input('status', 'active'));
        $scopeIds = $this->extractScopeIds($request, $applyScope);

        if ($name === '' || $discountValue === null || $startDate === null || $endDate === null) {
            return response()->json(['message' => 'Vui lòng điền đầy đủ thông tin'], 422);
        }

        $discountValue = (float) $discountValue;

        if ($discountValue <= 0) {
            return response()->json(['message' => 'Giá trị giảm phải lớn hơn 0'], 422);
        }

        if ($discountType === 'percent' && $discountValue > 100) {
            return response()->json(['message' => 'Giá trị giảm phần trăm không được vượt quá 100'], 422);
        }

        if (Carbon::parse($endDate)->lt(Carbon::parse($startDate))) {
            return response()->json(['message' => 'Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu'], 422);
        }

        if ($applyScope !== 'all' && empty($scopeIds)) {
            return response()->json(['message' => 'Đối tượng áp dụng không tồn tại'], 422);
        }

        if (!$this->scopeTargetsExist($applyScope, $scopeIds)) {
            return response()->json(['message' => 'Đối tượng áp dụng không tồn tại'], 422);
        }

        return [
            'name' => $name,
            'discount_type' => $discountType,
            'discount_value' => $discountValue,
            'start_date' => $startDate,
            'end_date' => $endDate,
            'apply_scope' => $applyScope,
            'status' => $status,
            'scope_ids' => $scopeIds,
        ];
    }

    private function extractScopeIds(Request $request, string $applyScope): array
    {
        $ids = $request->input('scopeIds', $request->input('selectedIds'));

        if ($ids === null) {
            $ids = match ($applyScope) {
                'category' => $request->input('category_ids', []),
                'brand' => $request->input('brand_ids', []),
                'product' => $request->input('product_ids', []),
                default => [],
            };
        }

        if (!is_array($ids)) {
            $ids = [$ids];
        }

        return collect($ids)
            ->map(fn ($id) => (int) $id)
            ->filter(fn ($id) => $id > 0)
            ->unique()
            ->values()
            ->all();
    }

    private function scopeTargetsExist(string $applyScope, array $scopeIds): bool
    {
        if ($applyScope === 'all') {
            return true;
        }

        return match ($applyScope) {
            'product' => Promotion::getAllProducts()->whereIn('id', $scopeIds)->count() === count($scopeIds),
            'category' => Promotion::getAllCatergories()->whereIn('id', $scopeIds)->count() === count($scopeIds),
            'brand' => Promotion::getAllBrands()->whereIn('id', $scopeIds)->count() === count($scopeIds),
            default => false,
        };
    }

    private function normalizeScopeType(?string $scopeType): string
    {
        $scopeType = mb_strtolower(trim((string) $scopeType));

        return match ($scopeType) {
            'product', 'products', 'san_pham', 'sanpham', 'sản phẩm' => 'product',
            'category', 'categories', 'danh_muc', 'danhmuc', 'danh mục' => 'category',
            'brand', 'brands', 'thuong_hieu', 'thuonghieu', 'thương hiệu' => 'brand',
            'all', 'tat_ca', 'tất cả', 'all_products' => 'all',
            default => 'product',
        };
    }

    private function normalizeDiscountType(?string $discountType): string
    {
        $discountType = mb_strtolower(trim((string) $discountType));

        return match ($discountType) {
            'percent', 'percentage', 'phan_tram', 'phần trăm' => 'percent',
            default => 'amount',
        };
    }

    private function normalizeStatus(?string $status): string
    {
        $status = mb_strtolower(trim((string) $status));

        return in_array($status, ['inactive', 'disabled', '0', 'khong_hoat_dong', 'không hoạt động'], true)
            ? 'inactive'
            : 'active';
    }
}

<?php

namespace App\Http\Controllers;

use App\Models\Brand;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Validator;

class BrandController extends Controller
{
    /**
     * USER SIDE - giữ chức năng cũ: lấy danh sách thương hiệu cho trang người dùng.
     * GET /api/brands
     */
    public function index(): JsonResponse
    {
        $brands = Brand::getAllBrand()
            ->filter(fn ($brand) => ($brand['status'] ?? 'active') === 'active')
            ->values();

        return response()->json($brands);
    }

    /**
     * USER SIDE - giữ chức năng cũ: xem chi tiết thương hiệu.
     * GET /api/brands/{id}
     */
    public function show(int $id): JsonResponse
    {
        $brand = Brand::getBrandById($id);

        if (!$brand) {
            return response()->json(['message' => 'Không tìm thấy thương hiệu.'], 404);
        }

        return response()->json($brand);
    }

    /**
     * VIEW Brand -> Controller BrandController
     * requestBrandList()
     */
    public function requestBrandList(): JsonResponse
    {
        $dsBrand = Brand::getAllBrand();

        return response()->json([
            'brands' => $dsBrand,
            'data' => $dsBrand,
        ]);
    }

    /**
     * VIEW Brand -> Controller BrandController
     * requestDetailBrand(brandId)
     */
    public function requestDetailBrand(int $brandId): JsonResponse
    {
        $brandDetail = Brand::getBrandById($brandId);

        if (!$brandDetail) {
            return response()->json(['message' => 'Không tìm thấy thương hiệu.'], 404);
        }

        return response()->json([
            'brand' => $brandDetail,
            'data' => $brandDetail,
        ]);
    }

    /**
     * VIEW Brand -> Controller BrandController
     * getBrand(brandId)
     */
    public function getBrand(int $brandId): JsonResponse
    {
        $brand = Brand::findById($brandId);

        if (!$brand) {
            return response()->json(['message' => 'Không tìm thấy thương hiệu.'], 404);
        }

        return response()->json([
            'brand' => $brand,
            'data' => $brand,
        ]);
    }

    /**
     * VIEW Brand -> Controller BrandController
     * submitAddBrand(tenThuongHieu, anh, trangThai)
     */
    public function submitAddBrand(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'name' => 'nullable|string|max:255',
            'tenThuongHieu' => 'nullable|string|max:255',
            'image' => 'nullable|string|max:2048',
            'anh' => 'nullable|string|max:2048',
            'status' => 'nullable|in:active,inactive',
            'trangThai' => 'nullable|in:active,inactive',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Vui lòng điền đầy đủ thông tin',
                'errors' => $validator->errors(),
            ], 422);
        }

        $tenThuongHieu = trim($request->input('tenThuongHieu', $request->input('name', '')));
        $anh = $request->input('anh', $request->input('image', ''));
        $trangThai = $request->input('trangThai', $request->input('status', 'active'));

        if ($tenThuongHieu === '') {
            return response()->json(['message' => 'Vui lòng điền đầy đủ thông tin'], 422);
        }

        if (Brand::checkBrandNameExists($tenThuongHieu)) {
            return response()->json(['message' => 'Tên thương hiệu đã tồn tại'], 422);
        }

        $brand = Brand::saveBrand($tenThuongHieu, $anh, $trangThai);

        return response()->json([
            'message' => 'Thêm thương hiệu thành công',
            'brand' => $brand,
            'id' => $brand['id'] ?? null,
        ], 201);
    }

    /**
     * VIEW Brand -> Controller BrandController
     * submitUpdateBrand(brandId, name, image, status)
     */
    public function submitUpdateBrand(Request $request, int $brandId): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'name' => 'sometimes|required|string|max:255',
            'image' => 'sometimes|nullable|string|max:2048',
            'status' => 'sometimes|required|in:active,inactive',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Vui lòng điền đầy đủ thông tin',
                'errors' => $validator->errors(),
            ], 422);
        }

        if (!$request->has('name') && !$request->has('image') && !$request->has('status')) {
            return response()->json(['message' => 'Vui lòng điền đầy đủ thông tin'], 422);
        }

        if (!Brand::findById($brandId)) {
            return response()->json(['message' => 'Không tìm thấy thương hiệu.'], 404);
        }

        $brand = Brand::updateBrand(
            $brandId,
            $request->input('name'),
            $request->input('image'),
            $request->input('status')
        );

        return response()->json([
            'message' => 'Cập nhật thương hiệu thành công',
            'brand' => $brand,
        ]);
    }

    /**
     * VIEW Brand -> Controller BrandController
     * requestDeleteBrand(brandId)
     */
    public function requestDeleteBrand(int $brandId): JsonResponse
    {
        if (!Brand::findById($brandId)) {
            return response()->json(['message' => 'Không tìm thấy thương hiệu.'], 404);
        }

        $hasProductsOrChildren = Brand::checkHasProductsOrChildren($brandId);

        if ($hasProductsOrChildren) {
            return response()->json([
                'canDelete' => false,
                'message' => 'Thương hiệu có sản phẩm, không thể xóa',
            ], 422);
        }

        return response()->json([
            'canDelete' => true,
            'message' => 'Có thể xóa thương hiệu',
        ]);
    }

    /**
     * VIEW Brand -> Controller BrandController
     * confirmDeleteBrand(brandId)
     */
    public function confirmDeleteBrand(int $brandId): JsonResponse
    {
        if (!Brand::findById($brandId)) {
            return response()->json(['message' => 'Không tìm thấy thương hiệu.'], 404);
        }

        if (Brand::checkHasProductsOrChildren($brandId)) {
            return response()->json(['message' => 'Thương hiệu có sản phẩm, không thể xóa'], 422);
        }

        Brand::deleteBrand($brandId);
        $dsBrand = Brand::refreshBrand();

        return response()->json([
            'message' => 'Đã xoá thương hiệu',
            'brands' => $dsBrand,
            'data' => $dsBrand,
        ]);
    }

    /**
     * VIEW Brand -> Controller BrandController
     * searchBrand(keyword)
     */
    public function searchBrand(?string $keyword = null): JsonResponse
    {
        $keyword = trim((string) $keyword);

        if ($keyword === '') {
            return response()->json(['message' => 'Vui lòng nhập từ khóa để tìm kiếm'], 422);
        }

        $dsBrand = Brand::findByName($keyword);

        if ($dsBrand->isEmpty()) {
            return response()->json([
                'message' => 'Không tìm thấy',
                'brands' => [],
                'data' => [],
            ]);
        }

        return response()->json([
            'brands' => $dsBrand,
            'data' => $dsBrand,
        ]);
    }
}

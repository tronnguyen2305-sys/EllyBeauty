<?php

namespace App\Http\Controllers;

use App\Models\E_SanPham;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class C_CapNhatSanPhamController extends Controller
{
    public function getProductDetail($productId): JsonResponse
    {
        $product = E_SanPham::findById($productId);

        if (!$product) {
            return response()->json([
                'success' => false,
                'message' => 'Không tìm thấy sản phẩm.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'product' => $product,
        ]);
    }

    public function updateProduct(Request $request, $productId): JsonResponse
    {
        // Cho phép dropdown trạng thái ở bảng cập nhật nhanh mà không phá giao diện hiện tại.
        if ($request->has('status') && count($request->all()) === 1) {
            $data = $request->validate([
                'status' => 'required|in:active,out_of_stock',
            ]);

            $result = E_SanPham::updateProduct($productId, [
                'status' => $data['status'],
            ]);

            if (!$result) {
                return response()->json([
                    'success' => false,
                    'message' => 'Không tìm thấy sản phẩm.',
                ], 404);
            }

            return response()->json([
                'success' => true,
                'message' => 'Cập nhật sản phẩm thành công.',
            ]);
        }

        $data = $request->validate([
            'name' => 'required|string|max:255',
            'name_en' => 'nullable|string|max:255',
            'image' => 'nullable|string|max:2048',
            'category_id' => ['required', 'integer', Rule::exists('categories', 'id')],
            'brand_id' => ['nullable', 'integer', Rule::exists('brands', 'id')],
            'description' => 'nullable|string',
            'price' => 'required|numeric|min:0',
            'quantity' => 'required|integer|min:0',
            'status' => 'required|in:active,out_of_stock',
        ], [
            'name.required' => 'Vui lòng điền đầy đủ thông tin bắt buộc.',
            'category_id.required' => 'Vui lòng điền đầy đủ thông tin bắt buộc.',
            'price.required' => 'Vui lòng điền đầy đủ thông tin bắt buộc.',
            'quantity.required' => 'Vui lòng điền đầy đủ thông tin bắt buộc.',
            'status.required' => 'Vui lòng điền đầy đủ thông tin bắt buộc.',
        ]);

        $result = E_SanPham::updateProduct($productId, $data);

        if (!$result) {
            return response()->json([
                'success' => false,
                'message' => 'Không tìm thấy sản phẩm.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'message' => 'Cập nhật sản phẩm thành công.',
        ]);
    }
}

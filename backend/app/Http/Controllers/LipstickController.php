<?php

namespace App\Http\Controllers;

use App\Models\Product;
use Illuminate\Http\JsonResponse;

class LipstickController extends Controller
{
    /**
     * ID danh mục "Son môi" trong bảng categories.
     * Kiểm tra lại trong database để chắc chắn ID 8 là danh mục son môi.
     */
    private const LIPSTICK_CATEGORY_ID = 8;

    /**
     * Danh sách finish được frontend hỗ trợ.
     */
    private const ALLOWED_FINISHES = [
        'matte',
        'tint',
        'satin',
        'glossy',
    ];

    /**
     * Trả về sản phẩm son môi kèm thương hiệu và bảng màu,
     * dùng cho trang Thử son bằng AI.
     */
    public function catalog(): JsonResponse
    {
        $products = Product::query()
            ->with([
                'brand',
                'colors',
            ])
            ->where('category_id', self::LIPSTICK_CATEGORY_ID)
            ->where('is_active', 1)
            ->orderBy('name')
            ->get()
            ->map(function (Product $product): array {
                $type = $this->classifyType($product->name);

                $colors = $product->colors
                    ->filter(function ($color): bool {
                        if ((int) $color->is_active !== 1) {
                            return false;
                        }

                        $hex = strtoupper(trim((string) $color->color_hex));

                        return (bool) preg_match(
                            '/^#[0-9A-F]{6}$/',
                            $hex
                        );
                    })
                    ->sortBy(function ($color): string {
                        return sprintf(
                            '%010d-%010d',
                            (int) ($color->display_order ?? 0),
                            (int) $color->id
                        );
                    })
                    ->map(function ($color) use ($type): array {
                        $finish = $this->normalizeFinish(
                            $color->finish,
                            $type
                        );

                        $opacity = $color->opacity !== null
                            ? (float) $color->opacity
                            : $this->getDefaultOpacity($finish);

                        $glossStrength = $color->gloss_strength !== null
                            ? (float) $color->gloss_strength
                            : $this->getDefaultGlossStrength($finish);

                        return [
                            'id' => (int) $color->id,
                            'shade_code' => $color->shade_code,
                            'color_name' => $color->color_name,
                            'color_hex' => strtoupper(
                                trim((string) $color->color_hex)
                            ),
                            'finish' => $finish,
                            'opacity' => $this->clamp01($opacity),
                            'gloss_strength' => $this->clamp01($glossStrength),
                            'display_order' => (int) ($color->display_order ?? 0),
                        ];
                    })
                    ->values();

                return [
                    'id' => (int) $product->id,
                    'brand_id' => $product->brand_id
                        ? (int) $product->brand_id
                        : null,
                    'brand_name' => $product->brand?->name ?? 'Khác',
                    'name' => $product->name,
                    'name_en' => $product->name_en,
                    'type' => $type,
                    'price' => (float) $product->price,
                    'colors' => $colors,
                ];
            })
            ->filter(
                fn (array $product): bool =>
                    $product['colors']->isNotEmpty()
            )
            ->values();

        return response()->json([
            'success' => true,
            'data' => $products,
        ]);
    }

    /**
     * Suy ra loại son từ tên sản phẩm.
     * Các cụm cụ thể được kiểm tra trước để tránh nhận nhầm "kem tint".
     */
    private function classifyType(?string $name): string
    {
        $name = mb_strtolower(trim((string) $name));

        return match (true) {
            str_contains($name, 'bóng')
                || str_contains($name, 'gloss')
                => 'Son Bóng',

            str_contains($name, 'kem')
                || str_contains($name, 'liquid lipstick')
                => 'Son Kem Lì',

            str_contains($name, 'thỏi')
                || str_contains($name, 'matte lipstick')
                => 'Son Thỏi (Matte)',

            str_contains($name, 'dưỡng')
                || str_contains($name, 'balm')
                => 'Son Dưỡng Có Màu',

            str_contains($name, 'satin')
                => 'Son Satin',

            str_contains($name, 'tint')
                => 'Son Tint',

            default => 'Son Môi',
        };
    }

    /**
     * Chuẩn hóa finish lấy từ database.
     */
    private function normalizeFinish(
        mixed $finish,
        string $type
    ): string {
        $finish = mb_strtolower(trim((string) $finish));

        if (in_array($finish, self::ALLOWED_FINISHES, true)) {
            return $finish;
        }

        return match ($type) {
            'Son Bóng' => 'glossy',
            'Son Kem Lì',
            'Son Thỏi (Matte)' => 'matte',
            'Son Satin' => 'satin',
            default => 'tint',
        };
    }

    /**
     * Độ đậm mặc định theo chất son.
     */
    private function getDefaultOpacity(string $finish): float
    {
        return match ($finish) {
            'matte' => 0.52,
            'satin' => 0.46,
            'glossy' => 0.38,
            default => 0.44,
        };
    }

    /**
     * Độ bóng mặc định theo chất son.
     */
    private function getDefaultGlossStrength(string $finish): float
    {
        return match ($finish) {
            'glossy' => 0.65,
            'satin' => 0.25,
            'tint' => 0.08,
            default => 0.00,
        };
    }

    /**
     * Giới hạn một giá trị trong khoảng 0 đến 1.
     */
    private function clamp01(float $value): float
    {
        return max(0.0, min(1.0, $value));
    }
}
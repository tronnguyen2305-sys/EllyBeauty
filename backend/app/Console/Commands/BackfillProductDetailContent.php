<?php

namespace App\Console\Commands;

use App\Models\Product;
use App\Services\ProductDetailContentService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class BackfillProductDetailContent extends Command
{
    protected $signature = 'products:backfill-detail-content {--force : Ghi đè dữ liệu chi tiết đã có}';

    protected $description = 'Tách mô tả cũ thành mô tả ngắn, thành phần và hướng dẫn sử dụng';

    public function handle(ProductDetailContentService $contentService): int
    {
        $requiredColumns = [
            'short_description',
            'short_description_en',
            'ingredients',
            'ingredients_en',
            'usage',
            'usage_en',
        ];

        foreach ($requiredColumns as $column) {
            if (!Schema::hasColumn('products', $column)) {
                $this->error(
                    "Thiếu cột {$column}. Hãy chạy php artisan migrate trước."
                );

                return self::FAILURE;
            }
        }

        $force = (bool) $this->option('force');
        $updatedCount = 0;
        $processedCount = 0;

        Product::query()
            ->select([
                'id',
                'description',
                'description_en',
                'short_description',
                'short_description_en',
                'ingredients',
                'ingredients_en',
                'usage',
                'usage_en',
            ])
            ->orderBy('id')
            ->chunkById(100, function ($products) use (
                $contentService,
                $force,
                &$updatedCount,
                &$processedCount
            ) {
                foreach ($products as $product) {
                    $processedCount++;

                    $vi = $contentService->parseRawContent(
                        $product->description
                    );

                    $en = $contentService->parseRawContent(
                        $product->description_en
                    );

                    $updates = [];

                    $this->putIfEmpty(
                        $updates,
                        'short_description',
                        $product->short_description,
                        $vi['short_description'],
                        $force
                    );

                    $this->putIfEmpty(
                        $updates,
                        'ingredients',
                        $product->ingredients,
                        $vi['ingredients'],
                        $force
                    );

                    $this->putIfEmpty(
                        $updates,
                        'usage',
                        $product->usage,
                        $vi['usage'],
                        $force
                    );

                    $this->putIfEmpty(
                        $updates,
                        'short_description_en',
                        $product->short_description_en,
                        $en['short_description'],
                        $force
                    );

                    $this->putIfEmpty(
                        $updates,
                        'ingredients_en',
                        $product->ingredients_en,
                        $en['ingredients'],
                        $force
                    );

                    $this->putIfEmpty(
                        $updates,
                        'usage_en',
                        $product->usage_en,
                        $en['usage'],
                        $force
                    );

                    if ($updates === []) {
                        continue;
                    }

                    if (Schema::hasColumn('products', 'updated_at')) {
                        $updates['updated_at'] = now();
                    }

                    DB::table('products')
                        ->where('id', $product->id)
                        ->update($updates);

                    $updatedCount++;
                }
            });

        $this->info("Đã kiểm tra {$processedCount} sản phẩm.");
        $this->info("Đã cập nhật {$updatedCount} sản phẩm.");

        return self::SUCCESS;
    }

    private function putIfEmpty(
        array &$updates,
        string $column,
        mixed $currentValue,
        mixed $newValue,
        bool $force
    ): void {
        $newValue = is_string($newValue) ? trim($newValue) : '';

        if ($newValue === '') {
            return;
        }

        $currentValue = is_string($currentValue)
            ? trim($currentValue)
            : '';

        if ($force || $currentValue === '') {
            $updates[$column] = $newValue;
        }
    }
}

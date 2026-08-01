<?php

namespace App\Models;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class E_SanPham
{
    public static function findById($productId): ?array
    {
        $selects = [
            'p.id',
            'p.name',
            'p.name_en',
            'p.price',
            'p.category_id',
            'p.brand_id',
            'p.is_active',
            'c.name as category_name',
            'b.name as brand_name',
            'pi.image_url as image',
        ];

        $selects[] = Schema::hasColumn('products', 'description')
            ? 'p.description'
            : DB::raw("'' as description");

        $selects[] = Schema::hasColumn('products', 'stock_count')
            ? 'p.stock_count'
            : DB::raw('0 as stock_count');

        $selects[] = Schema::hasColumn('products', 'quantity')
            ? 'p.quantity'
            : DB::raw('0 as quantity');

        $product = DB::table('products as p')
            ->leftJoin('categories as c', 'c.id', '=', 'p.category_id')
            ->leftJoin('brands as b', 'b.id', '=', 'p.brand_id')
            ->leftJoin('product_images as pi', function ($join) {
                $join->on('pi.product_id', '=', 'p.id')
                    ->where('pi.is_main', 1);
            })
            ->select($selects)
            ->where('p.id', $productId)
            ->first();

        if (!$product) {
            return null;
        }

        $quantity = (int) (($product->stock_count ?? 0) ?: ($product->quantity ?? 0));

        return [
            'raw_id' => $product->id,
            'id' => '#EB-' . str_pad($product->id, 5, '0', STR_PAD_LEFT),
            'sku' => 'EB-' . str_pad($product->id, 5, '0', STR_PAD_LEFT),
            'name' => $product->name,
            'name_en' => $product->name_en ?? '',
            'image' => $product->image ?? '',
            'category_id' => $product->category_id,
            'category' => $product->category_name ?: '—',
            'brand_id' => $product->brand_id,
            'brand' => $product->brand_name ?: '—',
            'description' => $product->description ?? '',
            'price' => (float) $product->price,
            'quantity' => $quantity,
            'stock' => $quantity,
            'status' => (int) $product->is_active === 1 ? 'active' : 'out_of_stock',
        ];
    }

    public static function updateProduct($productId, array $data): bool
    {
        $exists = DB::table('products')->where('id', $productId)->exists();

        if (!$exists) {
            return false;
        }

        DB::transaction(function () use ($productId, $data) {
            $update = [];

            if (array_key_exists('name', $data)) {
                $update['name'] = $data['name'];
            }
            if (array_key_exists('name_en', $data)) {
                $update['name_en'] = $data['name_en'] ?? '';
            }
            if (array_key_exists('category_id', $data)) {
                $update['category_id'] = $data['category_id'];
            }

            if (array_key_exists('brand_id', $data)) {
                $update['brand_id'] = $data['brand_id'] ?: null;
            }

            if (array_key_exists('price', $data)) {
                $update['price'] = $data['price'];
            }

            if (array_key_exists('status', $data)) {
                $update['is_active'] = $data['status'] === 'active' ? 1 : 0;
            }

            if (array_key_exists('description', $data) && Schema::hasColumn('products', 'description')) {
                $update['description'] = $data['description'] ?? '';
            }

            if (array_key_exists('quantity', $data) && Schema::hasColumn('products', 'stock_count')) {
                $update['stock_count'] = $data['quantity'];
            }

            if (array_key_exists('quantity', $data) && Schema::hasColumn('products', 'quantity')) {
                $update['quantity'] = $data['quantity'];
            }

            if (!empty($update)) {
                DB::table('products')->where('id', $productId)->update($update);
            }

            if (array_key_exists('image', $data)) {
                $image = trim((string) ($data['image'] ?? ''));

                if ($image !== '') {
                    DB::table('product_images')->updateOrInsert(
                        [
                            'product_id' => $productId,
                            'is_main' => 1,
                        ],
                        [
                            'image_url' => $image,
                        ]
                    );
                }
            }
        });

        return true;
    }
}

<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('products')) {
            return;
        }

        Schema::table('products', function (Blueprint $table) {
            if (!Schema::hasColumn('products', 'short_description')) {
                $table->text('short_description')->nullable();
            }

            if (!Schema::hasColumn('products', 'short_description_en')) {
                $table->text('short_description_en')->nullable();
            }

            if (!Schema::hasColumn('products', 'ingredients')) {
                $table->longText('ingredients')->nullable();
            }

            if (!Schema::hasColumn('products', 'ingredients_en')) {
                $table->longText('ingredients_en')->nullable();
            }

            if (!Schema::hasColumn('products', 'usage')) {
                $table->longText('usage')->nullable();
            }

            if (!Schema::hasColumn('products', 'usage_en')) {
                $table->longText('usage_en')->nullable();
            }
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('products')) {
            return;
        }

        $columns = array_values(array_filter([
            'short_description',
            'short_description_en',
            'ingredients',
            'ingredients_en',
            'usage',
            'usage_en',
        ], fn (string $column) => Schema::hasColumn('products', $column)));

        if ($columns !== []) {
            Schema::table('products', function (Blueprint $table) use ($columns) {
                $table->dropColumn($columns);
            });
        }
    }
};

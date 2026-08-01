<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $missingDiscountType = !Schema::hasColumn('promotions', 'discount_type');
        $missingApplyScope = !Schema::hasColumn('promotions', 'apply_scope');
        $missingStatus = !Schema::hasColumn('promotions', 'status');

        Schema::table('promotions', function (Blueprint $table) use (
            $missingDiscountType,
            $missingApplyScope,
            $missingStatus
        ) {
            if ($missingDiscountType) {
                $table->string('discount_type', 20)
                    ->default('amount')
                    ->after('name');
            }

            if ($missingApplyScope) {
                $table->string('apply_scope', 20)
                    ->default('product')
                    ->after('discount_value');
            }

            if ($missingStatus) {
                $table->string('status', 20)
                    ->default('active')
                    ->after('end_date');
            }
        });

        // Chuẩn hóa dữ liệu cũ để frontend/backend cùng hiểu một giá trị.
        DB::table('promotions')
            ->whereIn('discount_type', ['percentage', 'phan_tram', 'phần trăm'])
            ->update(['discount_type' => 'percent']);

        DB::table('promotions')
            ->whereIn('discount_type', ['fixed', 'money', 'direct', ''])
            ->update(['discount_type' => 'amount']);

        DB::table('promotions')
            ->whereNull('discount_type')
            ->update(['discount_type' => 'amount']);
    }

    public function down(): void
    {
        // Không tự động xóa cột để tránh mất loại giảm của dữ liệu đang sử dụng.
    }
};

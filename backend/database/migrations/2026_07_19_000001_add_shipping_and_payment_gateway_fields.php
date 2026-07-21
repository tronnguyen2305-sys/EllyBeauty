<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (! Schema::hasColumn('orders', 'shipping_fee')) {
                $table->decimal('shipping_fee', 12, 2)->default(0)->after('total_amount');
            }
            if (! Schema::hasColumn('orders', 'discount_amount')) {
                $table->decimal('discount_amount', 12, 2)->default(0)->after('shipping_fee');
            }
            if (! Schema::hasColumn('orders', 'voucher_id')) {
                $table->unsignedBigInteger('voucher_id')->nullable()->after('discount_amount');
            }
            if (! Schema::hasColumn('orders', 'voucher_code')) {
                $table->string('voucher_code', 100)->nullable()->after('voucher_id');
            }
            if (! Schema::hasColumn('orders', 'note')) {
                $table->text('note')->nullable()->after('voucher_code');
            }
            if (! Schema::hasColumn('orders', 'shipping_distance_meters')) {
                $table->unsignedBigInteger('shipping_distance_meters')->nullable()->after('shipping_address');
            }
            if (! Schema::hasColumn('orders', 'shipping_duration_seconds')) {
                $table->unsignedInteger('shipping_duration_seconds')->nullable()->after('shipping_distance_meters');
            }
            if (! Schema::hasColumn('orders', 'updated_at')) {
                $table->timestamp('updated_at')->nullable()->after('created_at');
            }
        });

        Schema::table('payment_methods', function (Blueprint $table) {
            if (! Schema::hasColumn('payment_methods', 'code')) {
                $table->string('code', 30)->nullable()->unique()->after('id');
            }
        });

        $this->ensurePaymentMethod('cod', 'Thanh toán khi nhận hàng (COD)');
        $this->ensurePaymentMethod('momo', 'Ví điện tử MoMo');
        $this->ensurePaymentMethod('bank', 'Chuyển khoản ngân hàng');
        $this->ensurePaymentMethod('vnpay', 'Thanh toán trực tuyến qua VNPAY');

        Schema::table('payments', function (Blueprint $table) {
            if (! Schema::hasColumn('payments', 'provider')) {
                $table->string('provider', 30)->nullable()->after('method_id');
            }
            if (! Schema::hasColumn('payments', 'transaction_ref')) {
                $table->string('transaction_ref', 120)->nullable()->unique()->after('provider');
            }
            if (! Schema::hasColumn('payments', 'provider_transaction_id')) {
                $table->string('provider_transaction_id', 191)->nullable()->unique()->after('transaction_ref');
            }
            if (! Schema::hasColumn('payments', 'payment_url')) {
                $table->text('payment_url')->nullable()->after('status');
            }
            if (! Schema::hasColumn('payments', 'qr_url')) {
                $table->text('qr_url')->nullable()->after('payment_url');
            }
            if (! Schema::hasColumn('payments', 'bank_transfer_content')) {
                $table->string('bank_transfer_content', 191)->nullable()->after('qr_url');
            }
            if (! Schema::hasColumn('payments', 'expires_at')) {
                $table->dateTime('expires_at')->nullable()->after('bank_transfer_content');
            }
            if (! Schema::hasColumn('payments', 'paid_at')) {
                $table->dateTime('paid_at')->nullable()->after('expires_at');
            }
            if (! Schema::hasColumn('payments', 'inventory_released_at')) {
                $table->dateTime('inventory_released_at')->nullable()->after('paid_at');
            }
            if (! Schema::hasColumn('payments', 'raw_response')) {
                $table->longText('raw_response')->nullable()->after('inventory_released_at');
            }
            if (! Schema::hasColumn('payments', 'created_at')) {
                $table->timestamp('created_at')->nullable()->after('raw_response');
            }
            if (! Schema::hasColumn('payments', 'updated_at')) {
                $table->timestamp('updated_at')->nullable()->after('created_at');
            }
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $columns = [
                'provider',
                'transaction_ref',
                'provider_transaction_id',
                'payment_url',
                'qr_url',
                'bank_transfer_content',
                'expires_at',
                'paid_at',
                'inventory_released_at',
                'raw_response',
                'created_at',
                'updated_at',
            ];

            foreach ($columns as $column) {
                if (Schema::hasColumn('payments', $column)) {
                    $table->dropColumn($column);
                }
            }
        });

        Schema::table('orders', function (Blueprint $table) {
            $columns = [
                'shipping_fee',
                'discount_amount',
                'voucher_id',
                'voucher_code',
                'note',
                'shipping_distance_meters',
                'shipping_duration_seconds',
                'updated_at',
            ];

            foreach ($columns as $column) {
                if (Schema::hasColumn('orders', $column)) {
                    $table->dropColumn($column);
                }
            }
        });

        if (Schema::hasColumn('payment_methods', 'code')) {
            Schema::table('payment_methods', function (Blueprint $table) {
                $table->dropColumn('code');
            });
        }
    }

    private function ensurePaymentMethod(string $code, string $name): void
    {
        $existing = DB::table('payment_methods')
            ->where('code', $code)
            ->orWhere('name', $name)
            ->first();

        if ($existing) {
            DB::table('payment_methods')->where('id', $existing->id)->update([
                'code' => $code,
                'name' => $name,
            ]);
            return;
        }

        DB::table('payment_methods')->insert([
            'code' => $code,
            'name' => $name,
        ]);
    }
};

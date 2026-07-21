<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use RuntimeException;

class ExpirePendingPayments extends Command
{
    protected $signature = 'payments:expire {--limit=200 : Số payment tối đa xử lý mỗi lần}';

    protected $description = 'Hủy payment online hết hạn và hoàn tồn kho/voucher đúng một lần';

    public function handle(): int
    {
        foreach (['provider', 'expires_at', 'inventory_released_at'] as $column) {
            if (! Schema::hasColumn('payments', $column)) {
                $this->error('Thiếu cột payments.' . $column . '. Hãy chạy php artisan migrate.');
                return self::FAILURE;
            }
        }

        $limit = max(1, min((int) $this->option('limit'), 2000));
        $paymentIds = DB::table('payments')
            ->whereIn('provider', ['bank', 'vnpay'])
            ->where('status', 'pending')
            ->whereNotNull('expires_at')
            ->where('expires_at', '<=', now('Asia/Ho_Chi_Minh'))
            ->whereNull('inventory_released_at')
            ->orderBy('id')
            ->limit($limit)
            ->pluck('id');

        $expiredCount = 0;

        foreach ($paymentIds as $paymentId) {
            $expired = DB::transaction(function () use ($paymentId): bool {
                $payment = DB::table('payments')
                    ->where('id', $paymentId)
                    ->lockForUpdate()
                    ->first();

                if (! $payment
                    || (string) $payment->status !== 'pending'
                    || ! empty($payment->inventory_released_at)
                    || empty($payment->expires_at)
                    || now('Asia/Ho_Chi_Minh')->lessThan($payment->expires_at)) {
                    return false;
                }

                $this->releaseInventory($payment);
                return true;
            }, 3);

            if ($expired) {
                $expiredCount++;
            }
        }

        $this->info("Đã xử lý {$expiredCount} payment hết hạn.");
        return self::SUCCESS;
    }

    private function releaseInventory(object $payment): void
    {
        $order = DB::table('orders')
            ->where('id', $payment->order_id)
            ->lockForUpdate()
            ->first();

        if (! $order) {
            throw new RuntimeException('Không tìm thấy order của payment #' . $payment->id);
        }

        $stockColumn = $this->productStockColumn();
        $soldColumn = Schema::hasColumn('products', 'sold_count') ? 'sold_count' : null;
        $items = DB::table('order_items')
            ->where('order_id', $order->id)
            ->select('product_id', DB::raw('SUM(quantity) AS total_quantity'))
            ->groupBy('product_id')
            ->get();

        foreach ($items as $item) {
            $quantity = max(0, (int) $item->total_quantity);

            if ($quantity === 0) {
                continue;
            }

            $update = [
                $stockColumn => DB::raw('COALESCE(' . $stockColumn . ', 0) + ' . $quantity),
            ];

            if ($soldColumn) {
                $update[$soldColumn] = DB::raw(
                    'GREATEST(COALESCE(' . $soldColumn . ', 0) - ' . $quantity . ', 0)'
                );
            }

            DB::table('products')->where('id', $item->product_id)->update($update);
        }

        if (Schema::hasColumn('orders', 'voucher_id')
            && ! empty($order->voucher_id)
            && Schema::hasColumn('vouchers', 'used_count')) {
            DB::table('vouchers')
                ->where('id', $order->voucher_id)
                ->where('used_count', '>', 0)
                ->decrement('used_count');
        }

        $paymentUpdate = [
            'status' => 'expired',
            'inventory_released_at' => now('Asia/Ho_Chi_Minh'),
        ];

        if (Schema::hasColumn('payments', 'raw_response')) {
            $paymentUpdate['raw_response'] = json_encode([
                'reason' => 'scheduled_expiration',
                'expired_by' => 'payments:expire',
                'expired_at' => now('Asia/Ho_Chi_Minh')->toIso8601String(),
            ], JSON_UNESCAPED_UNICODE);
        }

        if (Schema::hasColumn('payments', 'updated_at')) {
            $paymentUpdate['updated_at'] = now('Asia/Ho_Chi_Minh');
        }

        DB::table('payments')->where('id', $payment->id)->update($paymentUpdate);
        DB::table('orders')
            ->where('id', $order->id)
            ->whereNotIn('status', ['completed', 'shipping', 'cancelled'])
            ->update(['status' => 'cancelled']);
    }

    private function productStockColumn(): string
    {
        foreach (['stock_count', 'quantity', 'stock'] as $column) {
            if (Schema::hasColumn('products', $column)) {
                return $column;
            }
        }

        throw new RuntimeException('Bảng products chưa có cột số lượng tồn kho.');
    }
}

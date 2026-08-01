<?php

namespace App\Http\Controllers;

use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\Rule;

class AdminController extends Controller
{
    private function money($value): string
    {
        return number_format((float) $value, 0, ',', '.') . 'đ';
    }

    private function number($value): string
    {
        return number_format((float) $value, 0, ',', '.');
    }

    private function dateVN($value): string
    {
        if (!$value) return '—';
        return Carbon::parse($value)->format('d/m/Y');
    }

    private function dateInput($value): string
    {
        if (!$value) return '';
        return Carbon::parse($value)->format('Y-m-d\TH:i');
    }

    private function orderStatus(?string $status): string
    {
        return match ($status) {
            'completed', 'success', 'done' => 'completed',
            'shipping', 'delivering' => 'shipping',
            'processing', 'confirmed' => 'processing',
            'cancelled', 'canceled', 'failed' => 'cancelled',
            default => 'pending',
        };
    }

    private function paymentStatus(?string $status): string
    {
        return match ($status) {
            'paid', 'success' => 'paid',
            'refunded' => 'refunded',
            'pending' => 'pending',
            default => 'unpaid',
        };
    }

    private function normalizeOrderStatusInput(string $status): string
    {
        return match ($status) {
            'processing', 'confirmed', 'pending' => 'processing',
            'shipping', 'delivering' => 'shipping',
            'completed', 'success', 'done' => 'completed',
            'cancelled', 'canceled' => 'cancelled',
            default => $status,
        };
    }

    private function latestPaymentSubquery()
    {
        return DB::table('payments')
            ->select('order_id', DB::raw('MAX(id) as payment_id'))
            ->groupBy('order_id');
    }

    private function dashboardFilter(Request $request): array
    {
        $type = (string) $request->query('filter_type', 'all');
        if (!in_array($type, ['all', 'year', 'month', 'day'], true)) {
            $type = 'all';
        }

        $now = Carbon::now(config('app.timezone', 'Asia/Ho_Chi_Minh'));
        $year = (int) $request->query('year', $now->year);
        $month = (int) $request->query('month', $now->month);

        if ($year < 2000 || $year > 2100) {
            $year = $now->year;
        }
        if ($month < 1 || $month > 12) {
            $month = $now->month;
        }

        $start = null;
        $end = null;
        $label = 'Toàn bộ dữ liệu';

        if ($type === 'year') {
            $start = Carbon::create($year, 1, 1, 0, 0, 0, $now->timezone)->startOfYear();
            $end = $start->copy()->endOfYear();
            $label = 'Năm ' . $year;
        } elseif ($type === 'month') {
            $start = Carbon::create($year, $month, 1, 0, 0, 0, $now->timezone)->startOfMonth();
            $end = $start->copy()->endOfMonth();
            $label = 'Tháng ' . str_pad((string) $month, 2, '0', STR_PAD_LEFT) . '/' . $year;
        } elseif ($type === 'day') {
            try {
                $selectedDate = Carbon::createFromFormat('Y-m-d', (string) $request->query('date', $now->format('Y-m-d')), $now->timezone);
            } catch (\Throwable $e) {
                $selectedDate = $now->copy();
            }

            $start = $selectedDate->copy()->startOfDay();
            $end = $selectedDate->copy()->endOfDay();
            $year = $selectedDate->year;
            $month = $selectedDate->month;
            $label = 'Ngày ' . $selectedDate->format('d/m/Y');
        }

        return [
            'type' => $type,
            'year' => $year,
            'month' => $month,
            'date' => $type === 'day' ? $start?->format('Y-m-d') : null,
            'start' => $start,
            'end' => $end,
            'label' => $label,
        ];
    }

    private function applyDashboardDateFilter($query, string $column, array $filter)
    {
        if ($filter['start'] && $filter['end']) {
            $query->whereBetween($column, [
                $filter['start']->format('Y-m-d H:i:s'),
                $filter['end']->format('Y-m-d H:i:s'),
            ]);
        }

        return $query;
    }

    private function dashboardYears(): array
    {
        $nowYear = Carbon::now(config('app.timezone', 'Asia/Ho_Chi_Minh'))->year;
        $firstDate = DB::table('orders')->whereNotNull('created_at')->min('created_at');
        $lastDate = DB::table('orders')->whereNotNull('created_at')->max('created_at');

        $firstYear = $firstDate ? Carbon::parse($firstDate)->year : $nowYear;
        $lastYear = $lastDate ? Carbon::parse($lastDate)->year : $nowYear;
        $firstYear = min($firstYear, $nowYear);
        $lastYear = max($lastYear, $nowYear);

        return range($lastYear, $firstYear);
    }

    private function revenueChart(array $filter): array
    {
        $query = DB::table('payments as p')
            ->join('orders as o', 'o.id', '=', 'p.order_id')
            ->whereIn('p.status', ['paid', 'success'])
            ->whereNotNull('o.created_at')
            ->select('o.created_at as revenue_date', 'p.amount');

        $this->applyDashboardDateFilter($query, 'o.created_at', $filter);
        $rows = $query->orderBy('o.created_at')->get();

        $timezone = config('app.timezone', 'Asia/Ho_Chi_Minh');
        $now = Carbon::now($timezone);
        $points = [];
        $title = 'Doanh thu theo tháng';
        $granularity = 'month';

        if ($filter['type'] === 'day') {
            $granularity = 'hour';
            $title = 'Doanh thu theo giờ';
            for ($hour = 0; $hour < 24; $hour += 3) {
                $key = str_pad((string) $hour, 2, '0', STR_PAD_LEFT);
                $points[$key] = [
                    'key' => $key,
                    'label' => $key . ':00',
                    'revenue' => 0.0,
                ];
            }

            foreach ($rows as $row) {
                $date = Carbon::parse($row->revenue_date, $timezone);
                $bucket = intdiv($date->hour, 3) * 3;
                $key = str_pad((string) $bucket, 2, '0', STR_PAD_LEFT);
                if (isset($points[$key])) {
                    $points[$key]['revenue'] += (float) $row->amount;
                }
            }
        } elseif ($filter['type'] === 'month') {
            $granularity = 'day';
            $title = 'Doanh thu theo ngày';
            $monthStart = Carbon::create($filter['year'], $filter['month'], 1, 0, 0, 0, $timezone)->startOfMonth();
            for ($day = 1; $day <= $monthStart->daysInMonth; $day++) {
                $key = str_pad((string) $day, 2, '0', STR_PAD_LEFT);
                $points[$key] = [
                    'key' => $key,
                    'label' => $key . '/' . $monthStart->format('m'),
                    'revenue' => 0.0,
                ];
            }

            foreach ($rows as $row) {
                $date = Carbon::parse($row->revenue_date, $timezone);
                $key = $date->format('d');
                if (isset($points[$key])) {
                    $points[$key]['revenue'] += (float) $row->amount;
                }
            }
        } else {
            $start = null;
            $end = null;

            if ($filter['type'] === 'year') {
                $start = Carbon::create($filter['year'], 1, 1, 0, 0, 0, $timezone)->startOfYear();
                $end = $start->copy()->endOfYear();
            } elseif ($rows->isNotEmpty()) {
                $start = Carbon::parse($rows->first()->revenue_date, $timezone)->startOfMonth();
                $end = Carbon::parse($rows->last()->revenue_date, $timezone)->startOfMonth();
            } else {
                $start = $now->copy()->startOfYear();
                $end = $now->copy()->endOfYear()->startOfMonth();
            }

            $cursor = $start->copy()->startOfMonth();
            $lastMonth = $end->copy()->startOfMonth();
            while ($cursor->lte($lastMonth)) {
                $key = $cursor->format('Y-m');
                $points[$key] = [
                    'key' => $key,
                    'label' => $filter['type'] === 'year' ? 'T' . $cursor->format('n') : $cursor->format('m/Y'),
                    'revenue' => 0.0,
                ];
                $cursor->addMonth();
            }

            foreach ($rows as $row) {
                $date = Carbon::parse($row->revenue_date, $timezone);
                $key = $date->format('Y-m');
                if (isset($points[$key])) {
                    $points[$key]['revenue'] += (float) $row->amount;
                }
            }
        }

        $data = array_values(array_map(function (array $point) {
            $point['revenue'] = round($point['revenue'], 2);
            $point['revenue_text'] = $this->money($point['revenue']);
            return $point;
        }, $points));

        return [
            'title' => $title,
            'granularity' => $granularity,
            'period_label' => $filter['label'],
            'total' => array_sum(array_column($data, 'revenue')),
            'total_text' => $this->money(array_sum(array_column($data, 'revenue'))),
            'data' => $data,
        ];
    }

    private function orderStatusBreakdown(array $filter): array
    {
        $query = DB::table('orders as o')
            ->select('o.status', DB::raw('COUNT(*) as cnt'));

        $this->applyDashboardDateFilter($query, 'o.created_at', $filter);

        $rows = $query
            ->groupBy('o.status')
            ->get();

        $buckets = ['processing' => 0, 'shipping' => 0, 'completed' => 0, 'cancelled' => 0];
        $total = 0;

        foreach ($rows as $row) {
            $bucket = $this->orderStatus($row->status);
            if ($bucket === 'pending') $bucket = 'processing';
            $buckets[$bucket] = ($buckets[$bucket] ?? 0) + (int) $row->cnt;
            $total += (int) $row->cnt;
        }

        $labels = [
            'processing' => 'Xác nhận',
            'shipping' => 'Vận chuyển',
            'completed' => 'Hoàn thành',
            'cancelled' => 'Đã huỷ',
        ];
        $colors = [
            'processing' => '#d99a1b',
            'shipping' => '#2952e3',
            'completed' => '#16a34a',
            'cancelled' => '#e0433d',
        ];

        $result = [];
        foreach ($buckets as $key => $count) {
            $result[] = [
                'key' => $key,
                'label' => $labels[$key],
                'color' => $colors[$key],
                'count' => $count,
                'percent' => $total > 0 ? round($count / $total * 100, 1) : 0,
            ];
        }

        return ['total' => $total, 'breakdown' => $result];
    }

    private function bestSellingCategoryBreakdown(array $filter): array
    {
        $colors = ['#2952e3', '#16a34a', '#d99a1b', '#e0433d', '#7c3aed', '#0891b2', '#db2777'];

        $query = DB::table('order_items as oi')
            ->join('orders as o', 'o.id', '=', 'oi.order_id')
            ->leftJoin('products as p', 'p.id', '=', 'oi.product_id')
            ->leftJoin('categories as c', 'c.id', '=', 'p.category_id')
            ->select(
                DB::raw('COALESCE(c.id, 0) as category_id'),
                DB::raw("COALESCE(c.name, 'Chưa phân loại') as category_name"),
                DB::raw('SUM(COALESCE(oi.quantity, 0)) as sold_qty')
            );

        $this->applyDashboardDateFilter($query, 'o.created_at', $filter);

        $rows = $query
            ->groupBy('c.id', 'c.name')
            ->orderByDesc('sold_qty')
            ->limit(7)
            ->get();

        $total = (int) $rows->sum('sold_qty');

        $breakdown = $rows->values()->map(function ($row, $index) use ($total, $colors) {
            $count = (int) $row->sold_qty;
            return [
                'key' => 'cat_' . $row->category_id,
                'label' => $row->category_name . ' (' . $count . 'c)',
                'color' => $colors[$index % count($colors)],
                'count' => $count,
                'percent' => $total > 0 ? round($count / $total * 100, 1) : 0,
            ];
        });

        return ['total' => $total, 'breakdown' => $breakdown];
    }

    private function stats(): array
    {
        $revenue = DB::table('payments')->where('status', 'paid')->sum('amount');
        $orders = DB::table('orders')->count();
        $products = DB::table('products')->count();
        $customers = DB::table('users')
            ->where(function ($query) {
                $query->where('role_id', '<>', 1)->orWhereNull('role_id');
            })
            ->count();

        return [
            ['id' => 'revenue', 'label' => 'Tổng doanh thu', 'value' => $this->money($revenue), 'badge' => 'Tổng cộng', 'badgeType' => 'neutral', 'icon' => 'wallet'],
            ['id' => 'orders', 'label' => 'Tổng đơn hàng', 'value' => $this->number($orders), 'badge' => 'Tổng cộng', 'badgeType' => 'neutral', 'icon' => 'bag'],
            ['id' => 'products', 'label' => 'Tổng sản phẩm', 'value' => $this->number($products), 'badge' => 'Tổng cộng', 'badgeType' => 'neutral', 'icon' => 'clipboard'],
            ['id' => 'customers', 'label' => 'Khách hàng', 'value' => $this->number($customers), 'badge' => 'Tổng cộng', 'badgeType' => 'neutral', 'icon' => 'users'],
        ];
    }

    public function dashboard(Request $request): JsonResponse
    {
        $filter = $this->dashboardFilter($request);
        $recentOrders = DB::table('orders as o')
            ->leftJoin('users as u', 'u.id', '=', 'o.user_id')
            ->select('o.id', 'o.order_code', 'o.shipping_name', 'u.name as user_name', 'o.created_at', 'o.total_amount', 'o.status')
            ->orderByDesc('o.created_at')
            ->limit(5)
            ->get()
            ->map(fn ($o) => [
                'id' => '#' . ($o->order_code ?: 'DH-' . $o->id),
                'customer' => $o->shipping_name ?: $o->user_name ?: 'Khách hàng',
                'date' => $this->dateVN($o->created_at),
                'total' => $this->money($o->total_amount),
                'status' => $this->orderStatus($o->status),
            ]);

        $hasStockCount = Schema::hasColumn('products', 'stock_count');
        $hasQuantity = Schema::hasColumn('products', 'quantity');
        $hasSoldCount = Schema::hasColumn('products', 'sold_count');

        $topProductSelects = [
            'p.id',
            'p.name',
            'p.price',
            'pi.image_url as image',
            DB::raw('SUM(COALESCE(oi.quantity, 0)) as sold_qty'),
        ];
        $topProductGroupBy = ['p.id', 'p.name', 'p.price', 'pi.image_url'];

        if ($hasStockCount) {
            $topProductSelects[] = 'p.stock_count';
            $topProductGroupBy[] = 'p.stock_count';
        } else {
            $topProductSelects[] = DB::raw('NULL as stock_count');
        }

        if ($hasQuantity) {
            $topProductSelects[] = 'p.quantity';
            $topProductGroupBy[] = 'p.quantity';
        } else {
            $topProductSelects[] = DB::raw('NULL as quantity');
        }

        $topProducts = DB::table('order_items as oi')
            ->leftJoin('products as p', 'p.id', '=', 'oi.product_id')
            ->leftJoin('product_images as pi', function ($join) {
                $join->on('pi.product_id', '=', 'p.id')->where('pi.is_main', 1);
            })
            ->select($topProductSelects)
            ->groupBy($topProductGroupBy)
            ->orderByDesc('sold_qty')
            ->limit(5)
            ->get();

        if ($topProducts->isEmpty()) {
            $fallbackSelects = [
                'p.id',
                'p.name',
                'p.price',
                'pi.image_url as image',
                $hasSoldCount ? 'p.sold_count as sold_qty' : DB::raw('0 as sold_qty'),
                $hasStockCount ? 'p.stock_count' : DB::raw('NULL as stock_count'),
                $hasQuantity ? 'p.quantity' : DB::raw('NULL as quantity'),
            ];

            $topProducts = DB::table('products as p')
                ->leftJoin('product_images as pi', function ($join) {
                    $join->on('pi.product_id', '=', 'p.id')->where('pi.is_main', 1);
                })
                ->select($fallbackSelects)
                ->when($hasSoldCount, fn ($query) => $query->orderByDesc('p.sold_count'))
                ->when(!$hasSoldCount, fn ($query) => $query->orderByDesc('p.id'))
                ->limit(5)
                ->get();
        }

        $topProducts = $topProducts->map(function ($p) {
            $soldQty = (int) ($p->sold_qty ?? 0);
            $stockQty = (int) (($p->stock_count ?? null) ?? ($p->quantity ?? 0));

            return [
                'id' => $p->id,
                'sku' => '#EB-' . str_pad((string) $p->id, 5, '0', STR_PAD_LEFT),
                'name' => $p->name ?: 'Sản phẩm đã xoá',
                'sold_qty' => $soldQty,
                'sold' => $this->number($soldQty) . ' SP',
                'sold_text' => $this->number($soldQty) . ' SP',
                'stock_remaining' => $stockQty,
                'stock_text' => $this->number($stockQty) . ' SP',
                'price' => $this->money($p->price),
                'image' => $p->image,
            ];
        });

        return response()->json([
            'stats' => $this->stats(),
            'recent_orders' => $recentOrders,
            'top_products' => $topProducts,
            'order_status' => $this->orderStatusBreakdown($filter),
            'top_categories' => $this->bestSellingCategoryBreakdown($filter),
            'revenue_chart' => $this->revenueChart($filter),
            'chart_filter' => [
                'type' => $filter['type'],
                'year' => $filter['year'],
                'month' => $filter['month'],
                'date' => $filter['date'],
                'period_label' => $filter['label'],
                'available_years' => $this->dashboardYears(),
            ],
        ]);
    }

    public function users(): JsonResponse
    {
        $users = DB::table('users')
            ->select('id', 'name', 'email', 'role_id', 'is_active', 'avatar', 'created_at')
            ->orderByDesc('id')
            ->get()
            ->map(fn ($u) => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'role_id' => $u->role_id ?: 2,
                'is_active' => (bool) $u->is_active,
                'avatar' => $u->avatar,
                'created_at' => $this->dateVN($u->created_at),
            ]);

        return response()->json(['users' => $users]);
    }

    public function orders(): JsonResponse
    {
        $itemCounts = DB::table('order_items')
            ->select('order_id', DB::raw('SUM(COALESCE(quantity, 0)) as items_count'))
            ->groupBy('order_id');

        $orders = DB::table('orders as o')
            ->leftJoin('users as u', 'u.id', '=', 'o.user_id')
            ->leftJoinSub($itemCounts, 'oi', 'oi.order_id', '=', 'o.id')
            ->leftJoinSub($this->latestPaymentSubquery(), 'lp', 'lp.order_id', '=', 'o.id')
            ->leftJoin('payments as p', 'p.id', '=', 'lp.payment_id')
            ->leftJoin('payment_methods as pm', 'pm.id', '=', 'p.method_id')
            ->select(
                'o.id',
                'o.order_code',
                'o.shipping_name',
                'u.name as user_name',
                'o.created_at',
                'o.total_amount',
                'o.status',
                'p.status as payment_status',
                'p.method_id',
                'pm.name as payment_method',
                DB::raw('COALESCE(oi.items_count, 0) as items_count')
            )
            ->orderByDesc('o.created_at')
            ->get()
            ->map(fn ($o) => [
                'raw_id' => $o->id,
                'id' => '#' . ($o->order_code ?: 'DH-' . $o->id),
                'customer' => $o->shipping_name ?: $o->user_name ?: 'Khách hàng',
                'date' => $this->dateVN($o->created_at),
                'items' => (int) $o->items_count,
                'total' => $this->money($o->total_amount),
                'status' => $this->orderStatus($o->status),
                'payment' => $this->paymentStatus($o->payment_status),
                'paymentMethodId' => $o->method_id,
                'paymentMethod' => $o->payment_method ?: 'Chưa chọn',
            ]);

        return response()->json(['orders' => $orders]);
    }

    public function orderDetail($id): JsonResponse
    {
        $order = DB::table('orders as o')
            ->leftJoin('users as u', 'u.id', '=', 'o.user_id')
            ->leftJoinSub($this->latestPaymentSubquery(), 'lp', 'lp.order_id', '=', 'o.id')
            ->leftJoin('payments as p', 'p.id', '=', 'lp.payment_id')
            ->leftJoin('payment_methods as pm', 'pm.id', '=', 'p.method_id')
            ->select(
                'o.*',
                'u.name as user_name',
                'u.email as user_email',
                'p.status as payment_status',
                'p.amount as payment_amount',
                'p.method_id',
                'pm.name as payment_method'
            )
            ->where('o.id', $id)
            ->first();

        if (!$order) {
            return response()->json(['message' => 'Không tìm thấy đơn hàng.'], 404);
        }

        $items = DB::table('order_items as oi')
            ->leftJoin('products as p', 'p.id', '=', 'oi.product_id')
            ->leftJoin('categories as c', 'c.id', '=', 'p.category_id')
            ->leftJoin('brands as b', 'b.id', '=', 'p.brand_id')
            ->leftJoin('product_images as pi', function ($join) {
                $join->on('pi.product_id', '=', 'p.id')->where('pi.is_main', 1);
            })
            ->select(
                'oi.id',
                'oi.product_id',
                'oi.quantity',
                'oi.price',
                'p.name as product_name',
                'c.name as category_name',
                'b.name as brand_name',
                'pi.image_url as image'
            )
            ->where('oi.order_id', $id)
            ->orderBy('oi.id')
            ->get()
            ->map(fn ($item) => [
                'id' => $item->id,
                'product_id' => $item->product_id,
                'sku' => 'EB-' . str_pad((string) $item->product_id, 5, '0', STR_PAD_LEFT),
                'name' => $item->product_name ?: 'Sản phẩm đã xoá',
                'category' => $item->category_name ?: '—',
                'brand' => $item->brand_name ?: '—',
                'quantity' => (int) $item->quantity,
                'price' => $this->money($item->price),
                'line_total' => $this->money(((float) $item->price) * ((int) $item->quantity)),
                'image' => $item->image,
            ]);

        return response()->json([
            'order' => [
                'raw_id' => $order->id,
                'id' => '#' . ($order->order_code ?: 'DH-' . $order->id),
                'customer' => $order->shipping_name ?: $order->user_name ?: 'Khách hàng',
                'email' => $order->user_email,
                'phone' => $order->shipping_phone ?: '—',
                'address' => $order->shipping_address ?: '—',
                'date' => $this->dateVN($order->created_at),
                'total' => $this->money($order->total_amount),
                'status' => $this->orderStatus($order->status),
                'payment' => $this->paymentStatus($order->payment_status),
                'paymentMethodId' => $order->method_id,
                'paymentMethod' => $order->payment_method ?: 'Chưa chọn',
                'items' => $items,
                'items_count' => (int) $items->sum('quantity'),
            ],
        ]);
    }

    public function products(Request $request): JsonResponse
    {
        $products = DB::table('products as p')
            ->leftJoin('categories as c', 'c.id', '=', 'p.category_id')
            ->leftJoin('brands as b', 'b.id', '=', 'p.brand_id')
            ->leftJoin('product_images as pi', function ($join) {
                $join->on('pi.product_id', '=', 'p.id')->where('pi.is_main', 1);
            })
            ->select(
                'p.id',
                'p.name',
                'p.price',
                'p.quantity',
                'p.stock_count',
                'p.is_active',
                'c.name as category_name',
                'b.name as brand_name',
                'pi.image_url as image'
            )
            ->orderByDesc('p.id')
            ->get()
            ->map(fn ($p) => [
                'raw_id' => $p->id,
                'id' => '#EB-' . str_pad($p->id, 5, '0', STR_PAD_LEFT),
                'name' => $p->name,
                'sku' => 'EB-' . str_pad($p->id, 5, '0', STR_PAD_LEFT),
                'category' => $p->category_name ?: '—',
                'brand' => $p->brand_name ?: '—',
                'price' => $this->money($p->price),
                'stock' => (int) ($p->stock_count ?: $p->quantity ?: 0),
                'status' => (int) $p->is_active === 1 ? 'active' : 'out_of_stock',
                'image' => $p->image,
            ]);

        return response()->json([
            'products' => $products,
            'data' => $products,
            'total' => $products->count(),
            'stats' => $this->stats(),
        ]);
    }

    public function categories(): JsonResponse
    {
        $hasStatus = Schema::hasColumn('categories', 'status');

        $productCounts = DB::table('products')
            ->select('category_id', DB::raw('COUNT(*) as product_count'))
            ->groupBy('category_id');

        $selects = [
            'c.id',
            'c.parent_id',
            'c.name',
            'c.name_en',
            'c.image',
            'parent.name as parent_name',
            DB::raw('COALESCE(pc.product_count, 0) as product_count'),
        ];
        $selects[] = $hasStatus ? 'c.status' : DB::raw("'active' as status");

        $categories = DB::table('categories as c')
            ->leftJoin('categories as parent', 'parent.id', '=', 'c.parent_id')
            ->leftJoinSub($productCounts, 'pc', 'pc.category_id', '=', 'c.id')
            ->select($selects)
            ->orderByRaw('c.parent_id IS NOT NULL')
            ->orderBy('c.parent_id')
            ->orderBy('c.id')
            ->get()
            ->map(fn ($c) => [
                'id' => $c->id,
                'parent_id' => $c->parent_id,
                'name' => $c->name,
                'name_en' => $c->name_en,
                'image' => $c->image,
                'parent' => $c->parent_name ?: '—',
                'productCount' => (int) $c->product_count,
                'status' => $c->status === 'hidden' ? 'hidden' : 'active',
            ]);

        return response()->json(['categories' => $categories]);
    }

    public function brands(): JsonResponse
    {
        $hasStatus = Schema::hasColumn('brands', 'status');

        $productCounts = DB::table('products')
            ->select('brand_id', DB::raw('COUNT(*) as product_count'))
            ->groupBy('brand_id');

        $selects = ['b.id', 'b.name', 'b.image', DB::raw('COALESCE(pc.product_count, 0) as product_count')];
        $selects[] = $hasStatus ? 'b.status' : DB::raw("'active' as status");

        $brands = DB::table('brands as b')
            ->leftJoinSub($productCounts, 'pc', 'pc.brand_id', '=', 'b.id')
            ->select($selects)
            ->orderByDesc('b.id')
            ->get()
            ->map(fn ($b) => [
                'id' => $b->id,
                'name' => $b->name,
                'origin' => '—',
                'productCount' => (int) $b->product_count,
                'status' => $b->status === 'inactive' ? 'inactive' : 'active',
                'logo' => $b->image,
            ]);

        return response()->json(['brands' => $brands]);
    }

    public function promotions(): JsonResponse
    {
        $now = now();

        $promotions = DB::table('promotions')
            ->orderByDesc('id')
            ->get()
            ->map(function ($p) use ($now) {
                $start = Carbon::parse($p->start_date);
                $end = Carbon::parse($p->end_date);

                $status = 'active';
                if ($start->gt($now)) $status = 'upcoming';
                if ($end->lt($now)) $status = 'ended';

                return [
                    'id' => $p->id,
                    'name' => $p->name,
                    'type' => 'Giảm theo số tiền',
                    'value' => $this->money($p->discount_value),
                    'discount_value' => (float) $p->discount_value,
                    'start' => $this->dateVN($p->start_date),
                    'end' => $this->dateVN($p->end_date),
                    'start_input' => $this->dateInput($p->start_date),
                    'end_input' => $this->dateInput($p->end_date),
                    'status' => $status,
                ];
            });

        return response()->json(['promotions' => $promotions]);
    }

    public function coupons(): JsonResponse
    {
        $now = now();

        $coupons = DB::table('vouchers')
            ->orderByDesc('id')
            ->get()
            ->map(function ($v) use ($now) {
                $status = 'active';
                if ((int) $v->status !== 1 || (int) $v->is_active !== 1) $status = 'disabled';
                if (Carbon::parse($v->expired_at)->lt($now)) $status = 'expired';

                return [
                    'id' => $v->id,
                    'code' => $v->code,
                    'discount_type' => $v->discount_type,
                    'discount_value' => (float) $v->discount_value,
                    'min_order_value' => (float) $v->min_order_value,
                    'max_discount_value' => $v->max_discount_value === null ? '' : (float) $v->max_discount_value,
                    'quantity' => (int) $v->quantity,
                    'used_count' => (int) $v->used_count,
                    'start_input' => $this->dateInput($v->start_date),
                    'expire_input' => $this->dateInput($v->expired_at),
                    'description' => $v->description,
                    'active_flag' => (int) $v->status === 1 && (int) $v->is_active === 1,
                    'type' => $v->discount_type === 'percent' ? 'Giảm %' : 'Giảm số tiền',
                    'value' => $v->discount_type === 'percent'
                        ? rtrim(rtrim((string) $v->discount_value, '0'), '.') . '%'
                        : $this->money($v->discount_value),
                    'condition' => ((float) $v->min_order_value > 0)
                        ? 'Đơn từ ' . $this->money($v->min_order_value)
                        : 'Không giới hạn',
                    'usage' => $this->number($v->used_count) . ' / ' . ((int) $v->quantity > 0 ? $this->number($v->quantity) : '—'),
                    'expire' => $this->dateVN($v->expired_at),
                    'status' => $status,
                ];
            });

        return response()->json(['coupons' => $coupons]);
    }

    /* ==========================================================
       ĐƠN HÀNG / THANH TOÁN
       ========================================================== */

    public function updateOrderStatus(Request $request, $id): JsonResponse
    {
        $request->validate(['status' => 'required|string']);
        $newStatus = $this->normalizeOrderStatusInput($request->input('status'));

        $order = DB::table('orders')->where('id', $id)->first();
        if (!$order) {
            return response()->json(['message' => 'Không tìm thấy đơn hàng.'], 404);
        }

        if ($newStatus === 'completed') {
            $payment = DB::table('payments')->where('order_id', $id)->orderByDesc('id')->first();
            $paymentStatus = $this->paymentStatus($payment->status ?? null);
            if ($paymentStatus !== 'paid') {
                return response()->json([
                    'message' => 'Đơn hàng phải ở trạng thái "Đã thanh toán" trước khi có thể chuyển sang "Hoàn thành".',
                ], 422);
            }
        }

        DB::table('orders')->where('id', $id)->update(['status' => $newStatus]);

        return response()->json([
            'message' => 'Cập nhật trạng thái đơn hàng thành công.',
            'status' => $newStatus,
        ]);
    }

    public function updatePaymentStatus(Request $request, $id): JsonResponse
    {
        $data = $request->validate([
            'payment' => 'required|in:paid,unpaid',
        ]);

        $order = DB::table('orders')->where('id', $id)->first();
        if (!$order) {
            return response()->json(['message' => 'Không tìm thấy đơn hàng.'], 404);
        }

        if ($this->orderStatus($order->status) === 'completed' && $data['payment'] !== 'paid') {
            return response()->json([
                'message' => 'Đơn hàng đã hoàn thành thì thanh toán phải là "Đã thanh toán".',
            ], 422);
        }

        $payment = DB::table('payments')->where('order_id', $id)->orderByDesc('id')->first();
        $payload = [
            'amount' => $order->total_amount,
            'status' => $data['payment'],
        ];

        if ($payment) {
            DB::table('payments')->where('id', $payment->id)->update($payload);
            $methodId = $payment->method_id;
        } else {
            $methodId = 1; // COD mặc định nếu đơn cũ chưa có bản ghi payment
            $payload['order_id'] = $id;
            $payload['method_id'] = $methodId;
            DB::table('payments')->insert($payload);
        }

        $methodName = DB::table('payment_methods')->where('id', $methodId)->value('name') ?: 'Chưa chọn';

        return response()->json([
            'message' => 'Cập nhật trạng thái thanh toán thành công.',
            'payment' => $data['payment'],
            'paymentMethodId' => $methodId,
            'paymentMethod' => $methodName,
        ]);
    }

    /* ==========================================================
       SẢN PHẨM
       ========================================================== */

    public function updateProduct(Request $request, $id): JsonResponse
    {
        $data = $request->validate([
            'name' => 'sometimes|string|max:255',
            'price' => 'sometimes|numeric|min:0',
            'status' => 'sometimes|in:active,out_of_stock',
        ]);

        $update = [];
        if (array_key_exists('name', $data)) $update['name'] = $data['name'];
        if (array_key_exists('price', $data)) $update['price'] = $data['price'];
        if (array_key_exists('status', $data)) $update['is_active'] = $data['status'] === 'active' ? 1 : 0;

        if (empty($update)) {
            return response()->json(['message' => 'Không có dữ liệu để cập nhật.'], 422);
        }

        $affected = DB::table('products')->where('id', $id)->update($update);
        if (!$affected && !DB::table('products')->where('id', $id)->exists()) {
            return response()->json(['message' => 'Không tìm thấy sản phẩm.'], 404);
        }

        return response()->json(['message' => 'Cập nhật sản phẩm thành công.']);
    }

    public function deleteProduct($id): JsonResponse
    {
        if (!DB::table('products')->where('id', $id)->exists()) {
            return response()->json(['message' => 'Không tìm thấy sản phẩm.'], 404);
        }

        if (DB::table('order_items')->where('product_id', $id)->exists()) {
            return response()->json(['message' => 'Sản phẩm đã nằm trong đơn hàng, nên ẩn sản phẩm thay vì xoá.'], 422);
        }

        DB::table('product_images')->where('product_id', $id)->delete();
        DB::table('products')->where('id', $id)->delete();

        return response()->json(['message' => 'Đã xoá sản phẩm.']);
    }

    /* ==========================================================
       DANH MỤC
       ========================================================== */

    public function createCategory(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'name_en' => 'nullable|string|max:255',
            'parent_id' => 'nullable|integer|exists:categories,id',
            'image' => 'nullable|string',
            'status' => 'nullable|in:active,hidden',
        ]);

        $insert = [
            'name' => $data['name'],
            'name_en' => $data['name_en'] ?? $data['name'],
            'parent_id' => $data['parent_id'] ?? null,
            'image' => $data['image'] ?? null,
        ];

        if (Schema::hasColumn('categories', 'status')) {
            $insert['status'] = $data['status'] ?? 'active';
        }

        $id = DB::table('categories')->insertGetId($insert);

        return response()->json(['message' => 'Đã thêm danh mục.', 'id' => $id], 201);
    }

    public function updateCategory(Request $request, $id): JsonResponse
    {
        $data = $request->validate([
            'name' => 'sometimes|string|max:255',
            'name_en' => 'sometimes|nullable|string|max:255',
            'parent_id' => 'sometimes|nullable|integer|exists:categories,id',
            'image' => 'sometimes|nullable|string',
            'status' => 'sometimes|in:active,hidden',
        ]);

        if (!DB::table('categories')->where('id', $id)->exists()) {
            return response()->json(['message' => 'Không tìm thấy danh mục.'], 404);
        }

        if (array_key_exists('parent_id', $data) && (int) $data['parent_id'] === (int) $id) {
            return response()->json(['message' => 'Danh mục cha không được trùng với chính nó.'], 422);
        }

        $update = [];
        foreach (['name', 'name_en', 'parent_id', 'image'] as $field) {
            if (array_key_exists($field, $data)) $update[$field] = $data[$field];
        }

        if (array_key_exists('status', $data)) {
            if (!Schema::hasColumn('categories', 'status')) {
                return response()->json(['message' => 'Bảng categories chưa có cột status. Hãy chạy SQL bổ sung trước.'], 422);
            }
            $update['status'] = $data['status'];
        }

        if (empty($update)) {
            return response()->json(['message' => 'Không có dữ liệu để cập nhật.'], 422);
        }

        DB::table('categories')->where('id', $id)->update($update);

        return response()->json(['message' => 'Cập nhật danh mục thành công.']);
    }

    public function deleteCategory($id): JsonResponse
    {
        if (!DB::table('categories')->where('id', $id)->exists()) {
            return response()->json(['message' => 'Không tìm thấy danh mục.'], 404);
        }

        if (DB::table('categories')->where('parent_id', $id)->exists()) {
            return response()->json(['message' => 'Không thể xoá: danh mục này đang có danh mục con.'], 422);
        }

        if (DB::table('products')->where('category_id', $id)->exists()) {
            return response()->json(['message' => 'Không thể xoá: vẫn còn sản phẩm thuộc danh mục này.'], 422);
        }

        DB::table('categories')->where('id', $id)->delete();

        return response()->json(['message' => 'Đã xoá danh mục.']);
    }

    /* ==========================================================
       THƯƠNG HIỆU
       ========================================================== */

    public function createBrand(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'image' => 'nullable|string',
            'status' => 'nullable|in:active,inactive',
        ]);

        $insert = [
            'name' => $data['name'],
            'image' => $data['image'] ?? '',
        ];

        if (Schema::hasColumn('brands', 'status')) {
            $insert['status'] = $data['status'] ?? 'active';
        }

        $id = DB::table('brands')->insertGetId($insert);

        return response()->json(['message' => 'Đã thêm thương hiệu.', 'id' => $id], 201);
    }

    public function updateBrand(Request $request, $id): JsonResponse
    {
        $data = $request->validate([
            'name' => 'sometimes|string|max:255',
            'image' => 'sometimes|nullable|string',
            'status' => 'sometimes|in:active,inactive',
        ]);

        if (!DB::table('brands')->where('id', $id)->exists()) {
            return response()->json(['message' => 'Không tìm thấy thương hiệu.'], 404);
        }

        $update = [];
        if (array_key_exists('name', $data)) $update['name'] = $data['name'];
        if (array_key_exists('image', $data)) $update['image'] = $data['image'] ?? '';

        if (array_key_exists('status', $data)) {
            if (!Schema::hasColumn('brands', 'status')) {
                return response()->json(['message' => 'Bảng brands chưa có cột status. Hãy chạy SQL bổ sung trước.'], 422);
            }
            $update['status'] = $data['status'];
        }

        if (empty($update)) {
            return response()->json(['message' => 'Không có dữ liệu để cập nhật.'], 422);
        }

        DB::table('brands')->where('id', $id)->update($update);

        return response()->json(['message' => 'Cập nhật thương hiệu thành công.']);
    }

    public function deleteBrand($id): JsonResponse
    {
        if (!DB::table('brands')->where('id', $id)->exists()) {
            return response()->json(['message' => 'Không tìm thấy thương hiệu.'], 404);
        }

        if (DB::table('products')->where('brand_id', $id)->exists()) {
            return response()->json(['message' => 'Không thể xoá: vẫn còn sản phẩm thuộc thương hiệu này.'], 422);
        }

        DB::table('brands')->where('id', $id)->delete();

        return response()->json(['message' => 'Đã xoá thương hiệu.']);
    }

    /* ==========================================================
       TÀI KHOẢN
       ========================================================== */

    public function createUser(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|max:191|unique:users,email',
            'password' => 'required|string|min:6',
            'role_id' => 'required|integer|exists:roles,id',
            'is_active' => 'required|boolean',
            'avatar' => 'nullable|string|max:1000',
        ]);

        $id = DB::table('users')->insertGetId([
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => Hash::make($data['password']),
            'role_id' => $data['role_id'],
            'is_active' => $data['is_active'] ? 1 : 0,
            'avatar' => $data['avatar'] ?? null,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json(['message' => 'Đã thêm tài khoản.', 'id' => $id], 201);
    }

    public function updateUser(Request $request, $id): JsonResponse
    {
        $data = $request->validate([
            'name' => 'sometimes|string|max:255',
            'email' => ['sometimes', 'email', 'max:191', Rule::unique('users', 'email')->ignore($id)],
            'password' => 'sometimes|nullable|string|min:6',
            'role_id' => 'sometimes|integer|exists:roles,id',
            'is_active' => 'sometimes|boolean',
            'avatar' => 'sometimes|nullable|string|max:1000',
        ]);

        if (!DB::table('users')->where('id', $id)->exists()) {
            return response()->json(['message' => 'Không tìm thấy tài khoản.'], 404);
        }

        $update = [];
        foreach (['name', 'email', 'role_id', 'avatar'] as $field) {
            if (array_key_exists($field, $data)) $update[$field] = $data[$field];
        }
        if (array_key_exists('is_active', $data)) $update['is_active'] = $data['is_active'] ? 1 : 0;
        if (!empty($data['password'])) $update['password'] = Hash::make($data['password']);
        $update['updated_at'] = now();

        DB::table('users')->where('id', $id)->update($update);

        return response()->json(['message' => 'Cập nhật tài khoản thành công.']);
    }

    public function deleteUser($id): JsonResponse
    {
        $user = DB::table('users')->where('id', $id)->first();
        if (!$user) {
            return response()->json(['message' => 'Không tìm thấy tài khoản.'], 404);
        }

        if ((int) $user->role_id === 1 && DB::table('users')->where('role_id', 1)->count() <= 1) {
            return response()->json(['message' => 'Không thể xoá admin cuối cùng.'], 422);
        }

        if (DB::table('orders')->where('user_id', $id)->exists()) {
            return response()->json(['message' => 'Tài khoản đã có đơn hàng, hãy khoá tài khoản thay vì xoá để không mất lịch sử đơn.'], 422);
        }

        DB::table('users')->where('id', $id)->delete();

        return response()->json(['message' => 'Đã xoá tài khoản.']);
    }

    /* ==========================================================
       KHUYẾN MÃI
       ========================================================== */

    public function createPromotion(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'discount_value' => 'required|numeric|min:0',
            'start_date' => 'required|date',
            'end_date' => 'required|date|after_or_equal:start_date',
        ]);

        $id = DB::table('promotions')->insertGetId([
            'name' => $data['name'],
            'discount_value' => $data['discount_value'],
            'start_date' => Carbon::parse($data['start_date']),
            'end_date' => Carbon::parse($data['end_date']),
        ]);

        return response()->json(['message' => 'Đã tạo khuyến mãi.', 'id' => $id], 201);
    }

    public function updatePromotion(Request $request, $id): JsonResponse
    {
        $data = $request->validate([
            'name' => 'sometimes|string|max:255',
            'discount_value' => 'sometimes|numeric|min:0',
            'start_date' => 'sometimes|date',
            'end_date' => 'sometimes|date',
        ]);

        if (!DB::table('promotions')->where('id', $id)->exists()) {
            return response()->json(['message' => 'Không tìm thấy khuyến mãi.'], 404);
        }

        if (isset($data['start_date'], $data['end_date']) && Carbon::parse($data['end_date'])->lt(Carbon::parse($data['start_date']))) {
            return response()->json(['message' => 'Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.'], 422);
        }

        $update = [];
        if (array_key_exists('name', $data)) $update['name'] = $data['name'];
        if (array_key_exists('discount_value', $data)) $update['discount_value'] = $data['discount_value'];
        if (array_key_exists('start_date', $data)) $update['start_date'] = Carbon::parse($data['start_date']);
        if (array_key_exists('end_date', $data)) $update['end_date'] = Carbon::parse($data['end_date']);

        DB::table('promotions')->where('id', $id)->update($update);

        return response()->json(['message' => 'Cập nhật khuyến mãi thành công.']);
    }

    public function deletePromotion($id): JsonResponse
    {
        if (!DB::table('promotions')->where('id', $id)->exists()) {
            return response()->json(['message' => 'Không tìm thấy khuyến mãi.'], 404);
        }

        DB::table('promotion_products')->where('promotion_id', $id)->delete();
        DB::table('promotions')->where('id', $id)->delete();

        return response()->json(['message' => 'Đã xoá khuyến mãi.']);
    }

    /* ==========================================================
       MÃ GIẢM GIÁ / VOUCHER
       ========================================================== */

    public function createCoupon(Request $request): JsonResponse
    {
        $data = $request->validate([
            'code' => 'required|string|max:50|unique:vouchers,code',
            'discount_type' => 'required|in:fixed,percent',
            'discount_value' => 'required|numeric|min:0',
            'min_order_value' => 'nullable|numeric|min:0',
            'max_discount_value' => 'nullable|numeric|min:0',
            'quantity' => 'nullable|integer|min:0',
            'start_date' => 'required|date',
            'expired_at' => 'required|date|after_or_equal:start_date',
            'description' => 'nullable|string',
            'is_active' => 'required|boolean',
        ]);

        $id = DB::table('vouchers')->insertGetId([
            'code' => strtoupper(trim($data['code'])),
            'discount_type' => $data['discount_type'],
            'discount_value' => $data['discount_value'],
            'min_order_value' => $data['min_order_value'] ?? 0,
            'max_discount_value' => $data['max_discount_value'] ?? null,
            'quantity' => $data['quantity'] ?? 0,
            'used_count' => 0,
            'start_date' => Carbon::parse($data['start_date']),
            'expired_at' => Carbon::parse($data['expired_at']),
            'description' => $data['description'] ?? null,
            'status' => $data['is_active'] ? 1 : 0,
            'is_active' => $data['is_active'] ? 1 : 0,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json(['message' => 'Đã tạo mã giảm giá.', 'id' => $id], 201);
    }

    public function updateCoupon(Request $request, $id): JsonResponse
    {
        $data = $request->validate([
            'code' => ['sometimes', 'string', 'max:50', Rule::unique('vouchers', 'code')->ignore($id)],
            'discount_type' => 'sometimes|in:fixed,percent',
            'discount_value' => 'sometimes|numeric|min:0',
            'min_order_value' => 'sometimes|nullable|numeric|min:0',
            'max_discount_value' => 'sometimes|nullable|numeric|min:0',
            'quantity' => 'sometimes|nullable|integer|min:0',
            'start_date' => 'sometimes|date',
            'expired_at' => 'sometimes|date',
            'description' => 'sometimes|nullable|string',
            'is_active' => 'sometimes|boolean',
        ]);

        if (!DB::table('vouchers')->where('id', $id)->exists()) {
            return response()->json(['message' => 'Không tìm thấy mã giảm giá.'], 404);
        }

        if (isset($data['start_date'], $data['expired_at']) && Carbon::parse($data['expired_at'])->lt(Carbon::parse($data['start_date']))) {
            return response()->json(['message' => 'Hạn dùng phải lớn hơn hoặc bằng ngày bắt đầu.'], 422);
        }

        $update = [];
        foreach (['discount_type', 'discount_value', 'min_order_value', 'max_discount_value', 'quantity', 'description'] as $field) {
            if (array_key_exists($field, $data)) $update[$field] = $data[$field];
        }
        if (array_key_exists('code', $data)) $update['code'] = strtoupper(trim($data['code']));
        if (array_key_exists('start_date', $data)) $update['start_date'] = Carbon::parse($data['start_date']);
        if (array_key_exists('expired_at', $data)) $update['expired_at'] = Carbon::parse($data['expired_at']);
        if (array_key_exists('is_active', $data)) {
            $update['status'] = $data['is_active'] ? 1 : 0;
            $update['is_active'] = $data['is_active'] ? 1 : 0;
        }
        $update['updated_at'] = now();

        DB::table('vouchers')->where('id', $id)->update($update);

        return response()->json(['message' => 'Cập nhật mã giảm giá thành công.']);
    }

    public function deleteCoupon($id): JsonResponse
    {
        $voucher = DB::table('vouchers')->where('id', $id)->first();
        if (!$voucher) {
            return response()->json(['message' => 'Không tìm thấy mã giảm giá.'], 404);
        }

        if ((int) $voucher->used_count > 0) {
            return response()->json(['message' => 'Mã này đã có lượt dùng, nên tạm ngưng thay vì xoá.'], 422);
        }

        DB::table('voucher_payment_methods')->where('voucher_id', $id)->delete();
        DB::table('voucher_products')->where('voucher_id', $id)->delete();
        DB::table('user_vouchers')->where('voucher_id', $id)->delete();
        DB::table('vouchers')->where('id', $id)->delete();

        return response()->json(['message' => 'Đã xoá mã giảm giá.']);
    }
}

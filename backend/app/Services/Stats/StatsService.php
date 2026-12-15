<?php

namespace App\Services\Stats;

use App\Enums\FulfillmentMethod;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderItemOption;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

class StatsService
{
    /**
     * @return array{from: Carbon, to: Carbon}
     */
    public function resolveRange(?string $from, ?string $to): array
    {
        $fromAt = $from
            ? Carbon::parse($from)->startOfDay()
            : now()->subDays(29)->startOfDay();
        $toAt = $to
            ? Carbon::parse($to)->endOfDay()
            : now()->endOfDay();

        if ($fromAt->gt($toAt)) {
            [$fromAt, $toAt] = [$toAt->copy()->startOfDay(), $fromAt->copy()->endOfDay()];
        }

        return ['from' => $fromAt, 'to' => $toAt];
    }

    public function forUser(User $user, Carbon $from, Carbon $to): array
    {
        $role = $user->role instanceof UserRole
            ? $user->role
            : UserRole::tryFrom((string) $user->role);

        if ($role === UserRole::Admin || $role === UserRole::Editor || $role === UserRole::Staff) {
            return [
                'role' => $role?->value ?? 'admin',
                'period' => $this->periodMeta($from, $to),
                'admin' => $this->adminStats($from, $to),
            ];
        }

        if ($role === UserRole::Rider) {
            return [
                'role' => UserRole::Rider->value,
                'period' => $this->periodMeta($from, $to),
                'rider' => $this->riderStats($from, $to),
            ];
        }

        if ($role === UserRole::Pizzaiolo) {
            return [
                'role' => UserRole::Pizzaiolo->value,
                'period' => $this->periodMeta($from, $to),
                'pizzaiolo' => $this->pizzaioloStats($from, $to),
            ];
        }

        return [
            'role' => UserRole::User->value,
            'period' => $this->periodMeta($from, $to),
            'customer' => $this->customerStats($user, $from, $to),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function adminStats(Carbon $from, Carbon $to): array
    {
        $base = Order::query()->whereBetween('created_at', [$from, $to]);
        $active = (clone $base)->whereNotIn('status', [
            OrderStatus::Cancelled,
            OrderStatus::FailedPayment,
        ]);

        $ordersCount = (clone $active)->count();
        $revenueTotal = (float) $this->revenueQuery($from, $to)->sum('total');
        $revenueOrders = $this->revenueQuery($from, $to)->count();
        $aov = $revenueOrders > 0 ? round($revenueTotal / $revenueOrders, 2) : 0.0;

        $completed = (clone $base)->where('status', OrderStatus::Completed)->count();
        $cancelled = (clone $base)->where('status', OrderStatus::Cancelled)->count();

        $tableOrders = (clone $active)->whereNotNull('table_number')->count();
        $delivery = (clone $active)->where('fulfillment_method', FulfillmentMethod::Delivery)->count();
        $pickup = (clone $active)->where('fulfillment_method', FulfillmentMethod::Pickup)->count();

        $itemsQty = (int) OrderItem::query()
            ->whereHas('order', function ($q) use ($from, $to) {
                $q->whereBetween('created_at', [$from, $to])
                    ->whereNotIn('status', [OrderStatus::Cancelled, OrderStatus::FailedPayment]);
            })
            ->sum('quantity');

        return [
            'orders_count' => $ordersCount,
            'orders_completed' => $completed,
            'orders_cancelled' => $cancelled,
            'revenue_total' => $this->money($revenueTotal),
            'average_order_value' => $this->money($aov),
            'items_sold' => $itemsQty,
            'table_orders' => $tableOrders,
            'fulfillment' => [
                'delivery' => $delivery,
                'pickup' => $pickup,
            ],
            'sales_by_day' => $this->salesByDay($from, $to),
            'top_products' => $this->topProducts($from, $to, 10),
            'status_breakdown' => $this->statusBreakdown($from, $to),
            'orders_by_table' => $this->ordersByTable($from, $to),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function customerStats(User $user, Carbon $from, Carbon $to): array
    {
        $base = Order::query()
            ->where('user_id', $user->id)
            ->whereBetween('created_at', [$from, $to]);

        $active = (clone $base)->whereNotIn('status', [
            OrderStatus::Cancelled,
            OrderStatus::FailedPayment,
        ]);

        $ordersCount = (clone $active)->count();
        $spent = (float) (clone $active)->sum('total');
        $completed = (clone $base)->where('status', OrderStatus::Completed)->count();

        $topProducts = OrderItem::query()
            ->select([
                'product_id',
                'product_name',
                DB::raw('SUM(quantity) as qty'),
                DB::raw('SUM(line_total) as revenue'),
            ])
            ->whereHas('order', function ($q) use ($user, $from, $to) {
                $q->where('user_id', $user->id)
                    ->whereBetween('created_at', [$from, $to])
                    ->whereNotIn('status', [OrderStatus::Cancelled, OrderStatus::FailedPayment]);
            })
            ->groupBy('product_id', 'product_name')
            ->orderByDesc('qty')
            ->limit(5)
            ->get()
            ->map(fn ($row) => [
                'product_id' => $row->product_id,
                'product_name' => $row->product_name,
                'qty' => (int) $row->qty,
                'revenue' => $this->money((float) $row->revenue),
            ])
            ->values()
            ->all();

        $lastOrder = Order::query()
            ->where('user_id', $user->id)
            ->orderByDesc('created_at')
            ->first();

        return [
            'orders_count' => $ordersCount,
            'orders_completed' => $completed,
            'total_spent' => $this->money($spent),
            'average_order_value' => $ordersCount > 0 ? $this->money($spent / $ordersCount) : $this->money(0),
            'top_products' => $topProducts,
            'last_order' => $lastOrder ? [
                'number' => $lastOrder->number,
                'total' => $this->money((float) $lastOrder->total),
                'status' => $lastOrder->status instanceof OrderStatus
                    ? $lastOrder->status->value
                    : (string) $lastOrder->status,
                'created_at' => optional($lastOrder->created_at)?->toIso8601String(),
            ] : null,
        ];
    }

    /**
     * Rider stats: personal tips/km require rider assignment (Phase 2).
     * Until then, show kitchen-wide delivery KPIs for the period.
     *
     * @return array<string, mixed>
     */
    public function riderStats(Carbon $from, Carbon $to): array
    {
        $deliveryBase = Order::query()
            ->whereBetween('created_at', [$from, $to])
            ->where('fulfillment_method', FulfillmentMethod::Delivery)
            ->whereNotIn('status', [OrderStatus::Cancelled, OrderStatus::FailedPayment]);

        $delivered = (clone $deliveryBase)->where('status', OrderStatus::Completed)->count();
        $outForDelivery = (clone $deliveryBase)->where('status', OrderStatus::OutForDelivery)->count();
        $ready = (clone $deliveryBase)->where('status', OrderStatus::Ready)->count();

        $pizzasDelivered = (int) OrderItem::query()
            ->whereHas('order', function ($q) use ($from, $to) {
                $q->whereBetween('created_at', [$from, $to])
                    ->where('fulfillment_method', FulfillmentMethod::Delivery)
                    ->where('status', OrderStatus::Completed);
            })
            ->sum('quantity');

        return [
            'scope' => 'all_riders',
            'note' => 'Le mance, i km e le consegne personali saranno disponibili dopo l’assegnazione rider agli ordini.',
            'deliveries_completed' => $delivered,
            'deliveries_out_for_delivery' => $outForDelivery,
            'deliveries_ready' => $ready,
            'pizzas_delivered' => $pizzasDelivered,
            'tips_total' => null,
            'km_total' => null,
            'personal_available' => false,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function pizzaioloStats(Carbon $from, Carbon $to): array
    {
        $kitchenStatuses = [
            OrderStatus::Preparing,
            OrderStatus::Ready,
            OrderStatus::OutForDelivery,
            OrderStatus::Completed,
        ];

        $ordersEvasi = Order::query()
            ->whereBetween('created_at', [$from, $to])
            ->whereIn('status', [OrderStatus::Ready, OrderStatus::OutForDelivery, OrderStatus::Completed])
            ->count();

        $ordersPreparing = Order::query()
            ->whereBetween('created_at', [$from, $to])
            ->where('status', OrderStatus::Preparing)
            ->count();

        $pizzasPrepared = (int) OrderItem::query()
            ->whereHas('order', function ($q) use ($from, $to, $kitchenStatuses) {
                $q->whereBetween('created_at', [$from, $to])
                    ->whereIn('status', $kitchenStatuses);
            })
            ->sum('quantity');

        $topPizzas = $this->topProducts($from, $to, 10, $kitchenStatuses);

        $ingredients = OrderItemOption::query()
            ->select([
                'order_item_options.name',
                DB::raw('COUNT(*) as times'),
                DB::raw('SUM(order_items.quantity) as qty'),
            ])
            ->join('order_items', 'order_items.id', '=', 'order_item_options.order_item_id')
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->whereBetween('orders.created_at', [$from, $to])
            ->whereIn('orders.status', array_map(
                fn (OrderStatus $s) => $s->value,
                $kitchenStatuses
            ))
            ->whereNull('orders.deleted_at')
            ->groupBy('order_item_options.name')
            ->orderByDesc('qty')
            ->limit(15)
            ->get()
            ->map(fn ($row) => [
                'name' => $row->name,
                'times' => (int) $row->times,
                'qty' => (int) $row->qty,
            ])
            ->values()
            ->all();

        return [
            'orders_fulfilled' => $ordersEvasi,
            'orders_preparing' => $ordersPreparing,
            'pizzas_prepared' => $pizzasPrepared,
            'top_pizzas' => $topPizzas,
            'ingredients_used' => $ingredients,
        ];
    }

    private function revenueQuery(Carbon $from, Carbon $to)
    {
        return Order::query()
            ->whereBetween('created_at', [$from, $to])
            ->where(function ($q) {
                $q->where('payment_status', PaymentStatus::Paid)
                    ->orWhere(function ($q2) {
                        $q2->whereIn('payment_method', [
                            PaymentMethod::CashOnDelivery,
                            PaymentMethod::PayOnPickup,
                        ])->whereIn('status', [
                            OrderStatus::Confirmed,
                            OrderStatus::Preparing,
                            OrderStatus::Ready,
                            OrderStatus::OutForDelivery,
                            OrderStatus::Completed,
                        ]);
                    });
            });
    }

    /**
     * @param  list<OrderStatus>|null  $statuses
     * @return list<array<string, mixed>>
     */
    private function topProducts(Carbon $from, Carbon $to, int $limit = 10, ?array $statuses = null): array
    {
        return OrderItem::query()
            ->select([
                'product_id',
                'product_name',
                DB::raw('SUM(quantity) as qty'),
                DB::raw('SUM(line_total) as revenue'),
            ])
            ->whereHas('order', function ($q) use ($from, $to, $statuses) {
                $q->whereBetween('created_at', [$from, $to]);
                if ($statuses) {
                    $q->whereIn('status', $statuses);
                } else {
                    $q->whereNotIn('status', [
                        OrderStatus::Cancelled,
                        OrderStatus::FailedPayment,
                    ]);
                }
            })
            ->groupBy('product_id', 'product_name')
            ->orderByDesc('qty')
            ->limit($limit)
            ->get()
            ->map(fn ($row) => [
                'product_id' => $row->product_id,
                'product_name' => $row->product_name,
                'qty' => (int) $row->qty,
                'revenue' => $this->money((float) $row->revenue),
            ])
            ->values()
            ->all();
    }

    /**
     * @return list<array{date: string, count: int, total: string}>
     */
    private function salesByDay(Carbon $from, Carbon $to): array
    {
        $rows = [];
        $cursor = $from->copy()->startOfDay();
        $endDay = $to->copy()->startOfDay();
        while ($cursor->lte($endDay)) {
            $dayStart = $cursor->copy()->startOfDay();
            $dayEnd = $cursor->copy()->endOfDay();
            $dayOrders = Order::query()
                ->whereBetween('created_at', [$dayStart, $dayEnd])
                ->whereNotIn('status', [OrderStatus::Cancelled, OrderStatus::FailedPayment]);
            $rows[] = [
                'date' => $cursor->toDateString(),
                'count' => (clone $dayOrders)->count(),
                'total' => $this->money((float) (clone $dayOrders)->sum('total')),
            ];
            $cursor->addDay();
        }

        return $rows;
    }

    /**
     * @return list<array{status: string, count: int}>
     */
    private function statusBreakdown(Carbon $from, Carbon $to): array
    {
        return Order::query()
            ->whereBetween('created_at', [$from, $to])
            ->select('status', DB::raw('COUNT(*) as cnt'))
            ->groupBy('status')
            ->get()
            ->map(fn ($row) => [
                'status' => $row->status instanceof OrderStatus ? $row->status->value : (string) $row->status,
                'count' => (int) $row->cnt,
            ])
            ->values()
            ->all();
    }

    /**
     * @return list<array{table_number: int, count: int, total: string}>
     */
    private function ordersByTable(Carbon $from, Carbon $to): array
    {
        return Order::query()
            ->whereBetween('created_at', [$from, $to])
            ->whereNotNull('table_number')
            ->whereNotIn('status', [OrderStatus::Cancelled, OrderStatus::FailedPayment])
            ->select('table_number', DB::raw('COUNT(*) as cnt'), DB::raw('SUM(total) as revenue'))
            ->groupBy('table_number')
            ->orderBy('table_number')
            ->get()
            ->map(fn ($row) => [
                'table_number' => (int) $row->table_number,
                'count' => (int) $row->cnt,
                'total' => $this->money((float) $row->revenue),
            ])
            ->values()
            ->all();
    }

    /**
     * @return array{from: string, to: string}
     */
    private function periodMeta(Carbon $from, Carbon $to): array
    {
        return [
            'from' => $from->toDateString(),
            'to' => $to->toDateString(),
        ];
    }

    private function money(float $value): string
    {
        return number_format($value, 2, '.', '');
    }
}

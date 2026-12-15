<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Enums\FulfillmentMethod;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Traits\ApiResponse;
use App\Models\Coupon;
use App\Models\DeliveryZone;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Supplement;
use App\Models\User;
use App\Services\Order\OrderStateMachine;
use App\Services\Stats\StatsService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly OrderStateMachine $stateMachine,
        private readonly StatsService $stats
    ) {}

    public function __invoke(Request $request): JsonResponse
    {
        $role = $this->userRole($request);
        $view = $this->viewForRole($role);

        $from = $request->filled('from')
            ? Carbon::parse($request->input('from'))->startOfDay()
            : now()->subDays(6)->startOfDay();
        $to = $request->filled('to')
            ? Carbon::parse($request->input('to'))->endOfDay()
            : now()->endOfDay();

        if ($view === 'kitchen') {
            return $this->success($this->kitchenDashboard($request, $role, $from, $to));
        }

        if ($view === 'delivery') {
            return $this->success($this->deliveryDashboard($request, $role, $from, $to));
        }

        return $this->success(array_merge(
            $this->adminDashboard($from, $to),
            ['role' => $role, 'view' => 'admin']
        ));
    }

    /**
     * @return array<string, mixed>
     */
    private function kitchenDashboard(Request $request, string $role, Carbon $from, Carbon $to): array
    {
        $todayStart = now()->startOfDay();
        $todayEnd = now()->endOfDay();

        $confirmed = Order::query()->where('status', OrderStatus::Confirmed)->count();
        $preparing = Order::query()->where('status', OrderStatus::Preparing)->count();
        $ready = Order::query()->where('status', OrderStatus::Ready)->count();
        $completedToday = Order::query()
            ->where('status', OrderStatus::Completed)
            ->whereBetween('updated_at', [$todayStart, $todayEnd])
            ->count();

        $pizzaiolo = $this->stats->pizzaioloStats($from, $to);

        return [
            'role' => $role,
            'view' => 'kitchen',
            'kpis' => [
                'confirmed' => $confirmed,
                'preparing' => $preparing,
                'ready' => $ready,
                'completed_today' => $completedToday,
                'pizzas_prepared' => $pizzaiolo['pizzas_prepared'] ?? 0,
                'orders_fulfilled' => $pizzaiolo['orders_fulfilled'] ?? 0,
            ],
            'queue' => $this->buildQueue($request, 'kitchen', $role),
            'top_products' => $pizzaiolo['top_pizzas'] ?? [],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function deliveryDashboard(Request $request, string $role, Carbon $from, Carbon $to): array
    {
        $todayStart = now()->startOfDay();
        $todayEnd = now()->endOfDay();

        $ready = Order::query()
            ->where('fulfillment_method', FulfillmentMethod::Delivery)
            ->where('status', OrderStatus::Ready)
            ->count();
        $out = Order::query()
            ->where('fulfillment_method', FulfillmentMethod::Delivery)
            ->where('status', OrderStatus::OutForDelivery)
            ->count();
        $completedToday = Order::query()
            ->where('fulfillment_method', FulfillmentMethod::Delivery)
            ->where('status', OrderStatus::Completed)
            ->whereBetween('updated_at', [$todayStart, $todayEnd])
            ->count();

        $rider = $this->stats->riderStats($from, $to);

        return [
            'role' => $role,
            'view' => 'delivery',
            'kpis' => [
                'ready' => $ready,
                'out_for_delivery' => $out,
                'completed_today' => $completedToday,
                'pizzas_delivered' => $rider['pizzas_delivered'] ?? 0,
            ],
            'note' => $rider['note'] ?? null,
            'queue' => $this->buildQueue($request, 'delivery', $role),
        ];
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function buildQueue(Request $request, string $scope, string $role): array
    {
        $query = Order::query()
            ->with(['items:id,order_id,product_name,quantity', 'user:id,name,phone'])
            ->orderBy('created_at');

        if ($scope === 'delivery') {
            $query->where('fulfillment_method', FulfillmentMethod::Delivery)
                ->whereIn('status', [OrderStatus::Ready, OrderStatus::OutForDelivery]);
        } else {
            $query->whereIn('status', [
                OrderStatus::Confirmed,
                OrderStatus::Preparing,
                OrderStatus::Ready,
                OrderStatus::OutForDelivery,
            ]);
        }

        return $query->limit(40)->get()->map(function (Order $o) use ($role) {
            $addr = is_array($o->address_snapshot) ? $o->address_snapshot : [];
            $addressLine = trim(implode(', ', array_filter([
                $addr['street'] ?? $addr['address'] ?? null,
                $addr['street_number'] ?? null,
                $addr['city'] ?? null,
            ])));

            return [
                'id' => $o->id,
                'number' => $o->number,
                'status' => $o->status instanceof OrderStatus ? $o->status->value : (string) $o->status,
                'fulfillment_method' => $o->fulfillment_method instanceof FulfillmentMethod
                    ? $o->fulfillment_method->value
                    : (string) $o->fulfillment_method,
                'table_number' => $o->table_number,
                'guest_name' => $o->guest_name ?: $o->user?->name,
                'guest_phone' => $o->guest_phone ?: $o->user?->phone,
                'address_line' => $addressLine !== '' ? $addressLine : null,
                'customer_notes' => $o->customer_notes,
                'total' => number_format((float) $o->total, 2, '.', ''),
                'created_at' => optional($o->created_at)?->toIso8601String(),
                'items' => $o->items->map(fn ($i) => [
                    'product_name' => $i->product_name,
                    'quantity' => (int) $i->quantity,
                ])->values()->all(),
                'allowed_next_statuses' => $this->stateMachine->allowedNextForRole($o, $role),
            ];
        })->values()->all();
    }

    /**
     * @return array<string, mixed>
     */
    private function adminDashboard(Carbon $from, Carbon $to): array
    {
        $todayStart = now()->startOfDay();
        $todayEnd = now()->endOfDay();

        $ordersToday = Order::query()
            ->whereBetween('created_at', [$todayStart, $todayEnd])
            ->count();

        $ordersPendingConfirmation = Order::query()
            ->whereIn('status', [
                OrderStatus::PendingPayment,
                OrderStatus::Confirmed,
            ])
            ->count();

        $preparing = Order::query()
            ->where('status', OrderStatus::Preparing)
            ->count();

        $completedToday = Order::query()
            ->where('status', OrderStatus::Completed)
            ->where(function ($q) use ($todayStart, $todayEnd) {
                $q->whereBetween('updated_at', [$todayStart, $todayEnd])
                    ->orWhereBetween('confirmed_at', [$todayStart, $todayEnd]);
            })
            ->count();

        $revenueQuery = Order::query()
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

        $revenueTotal = (float) (clone $revenueQuery)->sum('total');
        $revenueCount = (clone $revenueQuery)->count();
        $averageOrderValue = $revenueCount > 0
            ? round($revenueTotal / $revenueCount, 2)
            : 0.0;

        $topProducts = OrderItem::query()
            ->select([
                'product_id',
                'product_name',
                DB::raw('SUM(quantity) as qty'),
                DB::raw('SUM(line_total) as revenue'),
            ])
            ->whereHas('order', function ($q) use ($from, $to) {
                $q->whereBetween('created_at', [$from, $to])
                    ->whereNotIn('status', [
                        OrderStatus::Cancelled,
                        OrderStatus::FailedPayment,
                    ]);
            })
            ->groupBy('product_id', 'product_name')
            ->orderByDesc('qty')
            ->limit(10)
            ->get()
            ->map(fn ($row) => [
                'product_id' => $row->product_id,
                'product_name' => $row->product_name,
                'qty' => (int) $row->qty,
                'revenue' => number_format((float) $row->revenue, 2, '.', ''),
            ])
            ->values()
            ->all();

        $fulfillmentRows = Order::query()
            ->whereBetween('created_at', [$from, $to])
            ->whereNotIn('status', [
                OrderStatus::Cancelled,
                OrderStatus::FailedPayment,
            ])
            ->select('fulfillment_method', DB::raw('COUNT(*) as cnt'))
            ->groupBy('fulfillment_method')
            ->get();

        $deliveryCount = 0;
        $pickupCount = 0;
        foreach ($fulfillmentRows as $row) {
            $method = $row->fulfillment_method;
            $value = $method instanceof FulfillmentMethod
                ? $method->value
                : (string) $method;
            if ($value === FulfillmentMethod::Delivery->value) {
                $deliveryCount = (int) $row->cnt;
            }
            if ($value === FulfillmentMethod::Pickup->value) {
                $pickupCount = (int) $row->cnt;
            }
        }

        $salesByDay = [];
        $cursor = $from->copy()->startOfDay();
        $endDay = $to->copy()->startOfDay();
        while ($cursor->lte($endDay)) {
            $dayStart = $cursor->copy()->startOfDay();
            $dayEnd = $cursor->copy()->endOfDay();
            $dayOrders = Order::query()
                ->whereBetween('created_at', [$dayStart, $dayEnd])
                ->whereNotIn('status', [OrderStatus::Cancelled, OrderStatus::FailedPayment]);
            $salesByDay[] = [
                'date' => $cursor->toDateString(),
                'count' => (clone $dayOrders)->count(),
                'total' => number_format((float) (clone $dayOrders)->sum('total'), 2, '.', ''),
            ];
            $cursor->addDay();
        }

        $statusBreakdown = Order::query()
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

        $customersCount = User::query()->whereIn('role', UserRole::storeCustomerValues())->count();
        $productsCount = Product::query()->count();
        $productsActive = Product::query()->where('is_available', true)->where('is_visible', true)->count();
        $supplementsCount = Supplement::query()->count();
        $supplementsActive = Supplement::query()->where('is_active', true)->count();
        $ordersTotal = Order::query()->count();
        $panelUsers = User::query()->whereIn('role', [
            UserRole::Admin,
            UserRole::Editor,
            UserRole::Rider,
            UserRole::Pizzaiolo,
        ])->count();

        $recentOrders = Order::query()
            ->with('user:id,name,email')
            ->orderByDesc('created_at')
            ->limit(8)
            ->get()
            ->map(fn (Order $o) => [
                'id' => $o->id,
                'number' => $o->number,
                'status' => $o->status instanceof OrderStatus ? $o->status->value : (string) $o->status,
                'guest_name' => $o->guest_name,
                'user' => $o->user ? ['id' => $o->user->id, 'name' => $o->user->name] : null,
                'total' => number_format((float) $o->total, 2, '.', ''),
                'created_at' => optional($o->created_at)?->toIso8601String(),
            ])
            ->values()
            ->all();

        $revenueToday = (float) Order::query()
            ->whereBetween('created_at', [$todayStart, $todayEnd])
            ->whereNotIn('status', [OrderStatus::Cancelled, OrderStatus::FailedPayment])
            ->sum('total');

        return [
            'orders_today' => $ordersToday,
            'orders_pending_confirmation' => $ordersPendingConfirmation,
            'orders_pending' => $ordersPendingConfirmation,
            'open_orders' => $ordersPendingConfirmation + $preparing,
            'preparing' => $preparing,
            'completed_today' => $completedToday,
            'revenue_today' => number_format($revenueToday, 2, '.', ''),
            'customers_count' => $customersCount,
            'products_count' => $productsCount,
            'products_active' => $productsActive,
            'supplements_count' => $supplementsCount,
            'supplements_active' => $supplementsActive,
            'orders_total' => $ordersTotal,
            'coupons_count' => Coupon::query()->count(),
            'zones_count' => DeliveryZone::query()->count(),
            'panel_users_count' => $panelUsers,
            'revenue' => [
                'from' => $from->toIso8601String(),
                'to' => $to->toIso8601String(),
                'total' => number_format($revenueTotal, 2, '.', ''),
                'orders_count' => $revenueCount,
            ],
            'average_order_value' => number_format($averageOrderValue, 2, '.', ''),
            'top_products' => $topProducts,
            'fulfillment_breakdown' => [
                'delivery' => $deliveryCount,
                'pickup' => $pickupCount,
            ],
            'sales_by_day' => $salesByDay,
            'status_breakdown' => $statusBreakdown,
            'recent_orders' => $recentOrders,
        ];
    }

    private function userRole(Request $request): string
    {
        $role = $request->user()?->role;

        return $role instanceof UserRole
            ? $role->value
            : strtolower(trim((string) $role));
    }

    private function viewForRole(string $role): string
    {
        return match ($role) {
            UserRole::Pizzaiolo->value => 'kitchen',
            UserRole::Rider->value => 'delivery',
            default => 'admin',
        };
    }
}

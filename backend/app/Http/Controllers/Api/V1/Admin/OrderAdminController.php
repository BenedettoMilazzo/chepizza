<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Enums\FulfillmentMethod;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Http\Traits\ApiResponse;
use App\Models\Order;
use App\Services\Order\OrderStateMachine;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use InvalidArgumentException;

class OrderAdminController extends Controller
{
    use ApiResponse;

    public function __construct(protected OrderStateMachine $stateMachine)
    {
    }

    public function index(Request $request): JsonResponse
    {
        $query = Order::query()
            ->with(['latestPayment', 'deliveryZone', 'user:id,name,email'])
            ->orderByDesc('created_at');

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('payment_status')) {
            $query->where('payment_status', $request->input('payment_status'));
        }

        if ($request->filled('fulfillment_method')) {
            $query->where('fulfillment_method', $request->input('fulfillment_method'));
        }

        if ($request->filled('date_from')) {
            $query->whereDate('created_at', '>=', $request->input('date_from'));
        }

        if ($request->filled('date_to')) {
            $query->whereDate('created_at', '<=', $request->input('date_to'));
        }

        if ($request->filled('q')) {
            $q = $request->string('q');
            $query->where(function ($builder) use ($q) {
                $builder->where('number', 'like', "%{$q}%")
                    ->orWhere('guest_email', 'like', "%{$q}%")
                    ->orWhere('guest_name', 'like', "%{$q}%")
                    ->orWhere('guest_phone', 'like', "%{$q}%")
                    ->orWhereHas('user', function ($uq) use ($q) {
                        $uq->where('email', 'like', "%{$q}%")
                            ->orWhere('name', 'like', "%{$q}%");
                    });
            });
        }

        $perPage = min((int) $request->input('per_page', 20), 100);
        $orders = $query->paginate($perPage);

        return $this->success(
            OrderResource::collection($orders)->resolve(),
            null,
            200,
            [
                'current_page' => $orders->currentPage(),
                'last_page' => $orders->lastPage(),
                'per_page' => $orders->perPage(),
                'total' => $orders->total(),
            ]
        );
    }

    public function show(int $id): JsonResponse
    {
        $order = Order::query()
            ->with([
                'items.options',
                'items.product.images',
                'latestPayment',
                'payments',
                'deliveryZone',
                'statusHistory' => fn ($q) => $q->orderBy('created_at'),
                'user:id,name,email,phone',
            ])
            ->findOrFail($id);

        $resource = (new OrderResource($order))->resolve();
        $resource['internal_notes'] = $order->internal_notes;
        $resource['status_history'] = $order->statusHistory->map(fn ($h) => [
            'id' => $h->id,
            'from_status' => $h->from_status,
            'to_status' => $h->to_status,
            'user_id' => $h->user_id,
            'note' => $h->note,
            'created_at' => optional($h->created_at)?->toIso8601String(),
        ])->values()->all();
        $resource['user'] = $order->user ? [
            'id' => $order->user->id,
            'name' => $order->user->name,
            'email' => $order->user->email,
            'phone' => $order->user->phone,
        ] : null;
        $resource['allowed_next_statuses'] = $this->stateMachine->allowedNextForRole(
            $order,
            $this->userRole(request())
        );

        return $this->success($resource);
    }

    /**
     * Lightweight kitchen / delivery queue for role dashboards.
     */
    public function queue(Request $request): JsonResponse
    {
        $data = $request->validate([
            'scope' => ['nullable', 'string', 'in:kitchen,delivery'],
        ]);
        $scope = $data['scope'] ?? $this->defaultQueueScope($request);

        $query = Order::query()
            ->with(['items:id,order_id,product_name,quantity', 'user:id,name,phone'])
            ->orderBy('created_at');

        if ($scope === 'delivery') {
            $query->where('fulfillment_method', FulfillmentMethod::Delivery)
                ->whereIn('status', [
                    OrderStatus::Ready,
                    OrderStatus::OutForDelivery,
                ]);
        } else {
            $query->whereIn('status', [
                OrderStatus::Confirmed,
                OrderStatus::Preparing,
                OrderStatus::Ready,
                OrderStatus::OutForDelivery,
            ]);
        }

        $role = $this->userRole($request);
        if ($role === UserRole::Rider->value) {
            $query->where('fulfillment_method', FulfillmentMethod::Delivery)
                ->whereIn('status', [
                    OrderStatus::Ready,
                    OrderStatus::OutForDelivery,
                ]);
        }

        $orders = $query->limit(40)->get();

        $payload = $orders->map(function (Order $o) use ($request) {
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
                'allowed_next_statuses' => $this->stateMachine->allowedNextForRole(
                    $o,
                    $this->userRole($request)
                ),
            ];
        })->values()->all();

        return $this->success([
            'scope' => $scope,
            'orders' => $payload,
        ]);
    }

    public function updateStatus(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'status' => ['required', Rule::enum(OrderStatus::class)],
            'note' => ['nullable', 'string', 'max:500'],
        ]);

        $order = Order::query()->findOrFail($id);
        $role = $this->userRole($request);

        $status = $data['status'] instanceof OrderStatus
            ? $data['status']
            : OrderStatus::from($data['status']);

        try {
            $order = $this->stateMachine->transition(
                $order,
                $status,
                $request->user()?->id,
                $data['note'] ?? null,
                $role
            );
        } catch (InvalidArgumentException $e) {
            return $this->error($e->getMessage(), ['status' => [$e->getMessage()]], 422);
        }

        $order->load(['items.options', 'items.product.images', 'latestPayment', 'deliveryZone']);
        $resource = (new OrderResource($order))->resolve();
        $resource['allowed_next_statuses'] = $this->stateMachine->allowedNextForRole($order, $role);

        return $this->success($resource, 'Stato aggiornato.');
    }

    private function userRole(Request $request): string
    {
        $user = $request->user();
        $role = $user?->role;

        return $role instanceof UserRole
            ? $role->value
            : strtolower(trim((string) $role));
    }

    private function defaultQueueScope(Request $request): string
    {
        $role = $this->userRole($request);

        return $role === UserRole::Rider->value ? 'delivery' : 'kitchen';
    }

    public function destroy(int $id): JsonResponse
    {
        $order = Order::query()->findOrFail($id);
        $order->delete();

        return $this->success(null, 'Ordine eliminato.');
    }

    public function bulkDestroy(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer'],
        ]);

        $count = Order::query()->whereIn('id', $data['ids'])->delete();

        return $this->success(['deleted' => $count], $count.' ordini eliminati.');
    }

    public function import(Request $request): JsonResponse
    {
        $data = $request->validate([
            'rows' => ['required', 'array', 'min:1'],
            'rows.*' => ['array'],
        ]);

        $created = 0;
        $updated = 0;
        $skipped = 0;

        foreach ($data['rows'] as $row) {
            $number = trim((string) ($row['number'] ?? $row['N°'] ?? $row['Numero'] ?? ''));
            $guestName = trim((string) ($row['guest_name'] ?? $row['Cliente'] ?? $row['customer'] ?? ''));
            $guestEmail = trim((string) ($row['guest_email'] ?? $row['Email'] ?? ''));
            $guestPhone = trim((string) ($row['guest_phone'] ?? $row['Telefono'] ?? ''));
            $status = strtolower(trim((string) ($row['status'] ?? $row['Stato'] ?? 'completed')));
            $fulfillmentRaw = strtolower(trim((string) ($row['fulfillment_method'] ?? $row['Modalità'] ?? $row['modality'] ?? 'pickup')));
            $paymentStatusRaw = strtolower(trim((string) ($row['payment_status'] ?? 'paid')));
            $total = (float) str_replace(',', '.', (string) ($row['total'] ?? $row['Totale'] ?? '0'));

            if ($number === '' && $guestName === '' && $guestEmail === '') {
                $skipped++;
                continue;
            }

            $fulfillment = FulfillmentMethod::tryFrom($fulfillmentRaw) ?? FulfillmentMethod::Pickup;
            $statusEnum = OrderStatus::tryFrom($status) ?? OrderStatus::Completed;
            $paymentStatus = PaymentStatus::tryFrom($paymentStatusRaw) ?? PaymentStatus::Paid;
            $payload = [
                'guest_name' => $guestName !== '' ? $guestName : null,
                'guest_email' => $guestEmail !== '' ? $guestEmail : null,
                'guest_phone' => $guestPhone !== '' ? $guestPhone : null,
                'fulfillment_method' => $fulfillment,
                'status' => $statusEnum,
                'payment_status' => $paymentStatus,
                'payment_method' => PaymentMethod::PayOnPickup,
                'subtotal' => $total,
                'total' => $total,
                'currency' => 'EUR',
            ];

            if ($number !== '') {
                $existing = Order::query()->where('number', $number)->first();
                if ($existing) {
                    $existing->fill($payload);
                    $existing->save();
                    $updated++;
                    continue;
                }
                $payload['number'] = $number;
            } else {
                $payload['number'] = 'IMP-'.now()->format('ymdHis').'-'.strtoupper(substr(bin2hex(random_bytes(2)), 0, 4));
            }

            $payload['idempotency_key'] = 'import-'.($payload['number']).'-'.uniqid();
            $payload['confirmation_token'] = bin2hex(random_bytes(16));
            Order::query()->create($payload);
            $created++;
        }

        return $this->success(
            compact('created', 'updated', 'skipped'),
            "Import completato: {$created} creati, {$updated} aggiornati, {$skipped} saltati."
        );
    }
}

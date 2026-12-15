<?php

namespace App\Services\Order;

use App\Enums\FulfillmentMethod;
use App\Enums\OrderStatus;
use App\Enums\UserRole;
use App\Models\Order;
use App\Models\OrderStatusHistory;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

class OrderStateMachine
{
    /**
     * Allowed transitions: from => list of to.
     * Cancel from preparing is intentionally disallowed (only until preparing starts).
     *
     * @var array<string, list<string>>
     */
    protected array $transitions = [
        OrderStatus::PendingPayment->value => [
            OrderStatus::Confirmed->value,
            OrderStatus::FailedPayment->value,
            OrderStatus::Cancelled->value,
        ],
        OrderStatus::FailedPayment->value => [
            OrderStatus::PendingPayment->value,
            OrderStatus::Cancelled->value,
        ],
        OrderStatus::Confirmed->value => [
            OrderStatus::Preparing->value,
            OrderStatus::Cancelled->value,
        ],
        OrderStatus::Preparing->value => [
            OrderStatus::Ready->value,
        ],
        OrderStatus::Ready->value => [
            OrderStatus::OutForDelivery->value,
            OrderStatus::Completed->value,
        ],
        OrderStatus::OutForDelivery->value => [
            OrderStatus::Completed->value,
        ],
    ];

    /**
     * Role → statuses they may set as destination (intersected with machine + fulfillment).
     *
     * @var array<string, list<string>|null> null = all machine transitions
     */
    protected array $roleTargets = [
        UserRole::Admin->value => null,
        UserRole::Editor->value => null,
        UserRole::Staff->value => null,
        UserRole::Pizzaiolo->value => [
            OrderStatus::Preparing->value,
            OrderStatus::Ready->value,
            OrderStatus::OutForDelivery->value,
            OrderStatus::Completed->value,
        ],
        UserRole::Rider->value => [
            OrderStatus::OutForDelivery->value,
            OrderStatus::Completed->value,
        ],
    ];

    public function canTransition(OrderStatus $from, OrderStatus $to, ?FulfillmentMethod $method = null): bool
    {
        $allowed = $this->transitions[$from->value] ?? [];

        if (! in_array($to->value, $allowed, true)) {
            return false;
        }

        if ($from === OrderStatus::Ready && $to === OrderStatus::OutForDelivery) {
            return $method === null || $method === FulfillmentMethod::Delivery;
        }

        if ($from === OrderStatus::Ready && $to === OrderStatus::Completed) {
            return true;
        }

        return true;
    }

    /**
     * Next statuses allowed for this order and panel role.
     *
     * @return list<string>
     */
    public function allowedNextForRole(Order $order, UserRole|string|null $role): array
    {
        $from = $order->status instanceof OrderStatus
            ? $order->status
            : OrderStatus::tryFrom((string) $order->status);

        if (! $from) {
            return [];
        }

        $method = $order->fulfillment_method instanceof FulfillmentMethod
            ? $order->fulfillment_method
            : FulfillmentMethod::tryFrom((string) $order->fulfillment_method);

        $roleKey = $this->normalizeRole($role);
        if ($roleKey === '' || ! array_key_exists($roleKey, $this->roleTargets)) {
            return [];
        }

        /** @var list<string>|null $roleTargets null = all machine targets */
        $roleTargets = $this->roleTargets[$roleKey];

        $machineNext = $this->transitions[$from->value] ?? [];
        $out = [];
        foreach ($machineNext as $toValue) {
            $to = OrderStatus::from($toValue);
            if (! $this->canTransition($from, $to, $method)) {
                continue;
            }
            if (is_array($roleTargets) && ! in_array($toValue, $roleTargets, true)) {
                continue;
            }
            // Rider: only delivery orders
            if ($roleKey === UserRole::Rider->value && $method !== FulfillmentMethod::Delivery) {
                continue;
            }
            $out[] = $toValue;
        }

        return array_values($out);
    }

    public function roleCanTransition(Order $order, OrderStatus $to, UserRole|string|null $role): bool
    {
        return in_array($to->value, $this->allowedNextForRole($order, $role), true);
    }

    /**
     * @throws InvalidArgumentException
     */
    public function transition(
        Order $order,
        OrderStatus $to,
        ?int $userId = null,
        ?string $note = null,
        UserRole|string|null $role = null
    ): Order {
        return DB::transaction(function () use ($order, $to, $userId, $note, $role) {
            $order = Order::query()->lockForUpdate()->findOrFail($order->id);
            $from = $order->status;

            if ($from === $to) {
                return $order;
            }

            if (! $this->canTransition($from, $to, $order->fulfillment_method)) {
                throw new InvalidArgumentException(
                    "Transizione non consentita: {$from->value} → {$to->value}."
                );
            }

            if ($role !== null && ! $this->roleCanTransition($order, $to, $role)) {
                throw new InvalidArgumentException(
                    'Il tuo ruolo non può impostare lo stato «'.$to->value.'».'
                );
            }

            $order->status = $to;

            if ($to === OrderStatus::Confirmed && ! $order->confirmed_at) {
                $order->confirmed_at = now();
            }

            if ($to === OrderStatus::Cancelled) {
                $order->cancelled_at = now();
            }

            $order->save();

            OrderStatusHistory::query()->create([
                'order_id' => $order->id,
                'from_status' => $from->value,
                'to_status' => $to->value,
                'user_id' => $userId,
                'note' => $note,
                'created_at' => now(),
            ]);

            return $order->fresh(['items.options', 'latestPayment', 'deliveryZone']);
        });
    }

    private function normalizeRole(UserRole|string|null $role): string
    {
        if ($role instanceof UserRole) {
            return $role->value;
        }

        return strtolower(trim((string) $role));
    }
}

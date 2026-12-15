<?php

namespace App\Services\Payment;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\Order;
use App\Models\Payment;
use App\Models\WebhookEvent;
use App\Services\Order\OrderStateMachine;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class StripeWebhookService
{
    public function __construct(protected OrderStateMachine $stateMachine)
    {
    }

    /**
     * Process a verified Stripe event payload (array form of \Stripe\Event).
     *
     * @param  array<string, mixed>  $event
     */
    public function handle(array $event): array
    {
        $eventId = (string) ($event['id'] ?? '');
        $type = (string) ($event['type'] ?? '');

        if ($eventId === '') {
            return ['ok' => false, 'message' => 'Missing event id'];
        }

        $existing = WebhookEvent::query()
            ->where('provider', 'stripe')
            ->where('event_id', $eventId)
            ->first();

        if ($existing && $existing->processed_at) {
            return ['ok' => true, 'message' => 'already_processed', 'duplicate' => true];
        }

        return DB::transaction(function () use ($event, $eventId, $type, $existing) {
            $record = $existing ?: WebhookEvent::query()->create([
                'provider' => 'stripe',
                'event_id' => $eventId,
                'payload' => $event,
                'processed_at' => null,
            ]);

            // Re-check under lock
            $locked = WebhookEvent::query()->whereKey($record->id)->lockForUpdate()->first();
            if ($locked->processed_at) {
                return ['ok' => true, 'message' => 'already_processed', 'duplicate' => true];
            }

            match ($type) {
                'checkout.session.completed' => $this->onCheckoutCompleted($event['data']['object'] ?? []),
                'checkout.session.expired',
                'payment_intent.payment_failed' => $this->onPaymentFailed($event['data']['object'] ?? [], $type),
                default => null,
            };

            $locked->update([
                'payload' => $event,
                'processed_at' => now(),
            ]);

            return ['ok' => true, 'message' => 'processed', 'type' => $type, 'duplicate' => false];
        });
    }

    /**
     * @param  array<string, mixed>  $session
     */
    protected function onCheckoutCompleted(array $session): void
    {
        $payment = $this->resolvePayment($session);
        if (! $payment) {
            Log::warning('Stripe webhook: payment not found for session', ['session' => $session['id'] ?? null]);

            return;
        }

        $order = $payment->order;
        if (! $order) {
            return;
        }

        if ($payment->status !== PaymentStatus::Paid) {
            $payment->update([
                'status' => PaymentStatus::Paid,
                'paid_at' => now(),
                'provider_payment_id' => $session['id'] ?? $payment->provider_payment_id,
                'payload' => array_merge($payment->payload ?? [], ['session' => $session]),
            ]);
        }

        if ($order->payment_status !== PaymentStatus::Paid) {
            $order->update(['payment_status' => PaymentStatus::Paid]);
        }

        if ($order->status === OrderStatus::PendingPayment || $order->status === OrderStatus::FailedPayment) {
            $this->stateMachine->transition($order, OrderStatus::Confirmed, null, 'Pagamento Stripe confermato');
        }
    }

    /**
     * @param  array<string, mixed>  $object
     */
    protected function onPaymentFailed(array $object, string $type): void
    {
        $payment = $this->resolvePayment($object);
        if (! $payment) {
            return;
        }

        $order = $payment->order;
        if (! $order) {
            return;
        }

        if ($payment->status === PaymentStatus::Paid) {
            return;
        }

        $payment->update([
            'status' => PaymentStatus::Failed,
            'payload' => array_merge($payment->payload ?? [], ['failure' => $object, 'type' => $type]),
        ]);

        $order->update(['payment_status' => PaymentStatus::Failed]);

        if ($order->status === OrderStatus::PendingPayment) {
            $this->stateMachine->transition($order, OrderStatus::FailedPayment, null, 'Pagamento Stripe fallito');
        }
    }

    /**
     * @param  array<string, mixed>  $object
     */
    protected function resolvePayment(array $object): ?Payment
    {
        $sessionId = $object['id'] ?? null;
        $orderId = $object['client_reference_id']
            ?? ($object['metadata']['order_id'] ?? null);

        if ($sessionId) {
            $bySession = Payment::query()
                ->where('provider', 'stripe')
                ->where('provider_payment_id', $sessionId)
                ->with('order')
                ->first();
            if ($bySession) {
                return $bySession;
            }
        }

        if ($orderId) {
            return Payment::query()
                ->where('order_id', (int) $orderId)
                ->where('provider', 'stripe')
                ->with('order')
                ->latest('id')
                ->first();
        }

        return null;
    }
}

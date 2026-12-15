<?php

namespace App\Services\Order;

use App\Enums\FulfillmentMethod;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Events\OrderPlaced;
use App\Models\Cart;
use App\Models\CouponRedemption;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderStatusHistory;
use App\Models\Payment;
use App\Models\User;
use App\Services\Cart\CartService;
use App\Services\Delivery\DeliveryService;
use App\Services\Payment\PaymentGateway;
use App\Services\Payment\StripeNotConfiguredException;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class OrderService
{
    public function __construct(
        protected CartService $carts,
        protected DeliveryService $delivery,
        protected OrderStateMachine $stateMachine,
        protected PaymentGateway $payments,
    ) {
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array{order: Order, checkout_url: string|null, access_token: string}
     */
    public function createFromCart(?User $user, ?string $guestToken, array $data, ?string $idempotencyKey = null): array
    {
        $idempotencyKey = $idempotencyKey ?: ($data['idempotency_key'] ?? null);
        if (is_string($idempotencyKey)) {
            $idempotencyKey = trim($idempotencyKey) ?: null;
        } else {
            $idempotencyKey = null;
        }

        if ($idempotencyKey) {
            $existing = Order::query()->where('idempotency_key', $idempotencyKey)->first();
            if ($existing) {
                $existing->load(['items.options', 'latestPayment', 'deliveryZone']);

                return [
                    'order' => $existing,
                    'checkout_url' => $existing->latestPayment?->payload['checkout_url'] ?? null,
                    'access_token' => null,
                    'idempotent' => true,
                ];
            }
        }

        $fulfillment = FulfillmentMethod::from($data['fulfillment_method']);
        $paymentMethod = PaymentMethod::from($data['payment_method']);

        $this->assertPaymentMethodMatchesFulfillment($fulfillment, $paymentMethod);

        if ($paymentMethod === PaymentMethod::Stripe && ! $this->payments->isConfigured()) {
            if (! (app()->environment('local') && config('services.stripe.mock'))) {
                throw ValidationException::withMessages([
                    'payment_method' => ['Stripe non configurato'],
                ]);
            }
        }

        $plainToken = Str::random(48);
        $tokenHash = hash('sha256', $plainToken);
        $checkoutUrl = null;

        $order = DB::transaction(function () use (
            $user,
            $guestToken,
            $data,
            $fulfillment,
            $paymentMethod,
            $idempotencyKey,
            $tokenHash,
            &$checkoutUrl
        ) {
            $cart = $this->carts->resolveCart($user, $guestToken);
            $payload = $this->carts->recalculate($cart);

            if (empty($payload['items'])) {
                throw ValidationException::withMessages([
                    'cart' => ['Il carrello è vuoto.'],
                ]);
            }

            foreach ($payload['warnings'] as $warning) {
                $code = $warning['code'] ?? '';
                if (in_array($code, ['product_unavailable', 'option_unavailable'], true)) {
                    throw ValidationException::withMessages([
                        'cart' => [$warning['message'] ?? 'Uno o più prodotti non sono disponibili.'],
                    ]);
                }
            }

            $subtotal = (float) $payload['subtotal'];
            $discount = (float) $payload['discount_amount'];
            $deliveryFee = 0.0;
            $zoneId = null;
            $addressSnapshot = null;

            if ($fulfillment === FulfillmentMethod::Delivery) {
                $address = $data['address'] ?? null;
                if (! is_array($address) || empty($address['postal_code'])) {
                    throw ValidationException::withMessages([
                        'address.postal_code' => ['Indirizzo di consegna obbligatorio.'],
                    ]);
                }

                $zone = $this->delivery->findZoneByPostalCode((string) $address['postal_code']);
                if (! $zone) {
                    throw ValidationException::withMessages([
                        'address.postal_code' => ['CAP non coperto dal servizio di consegna.'],
                    ]);
                }

                if ($subtotal < (float) $zone->min_order_amount) {
                    throw ValidationException::withMessages([
                        'cart' => ['Importo minimo per la zona "'.$zone->name.'" non raggiunto (min. '
                            .number_format((float) $zone->min_order_amount, 2, '.', '').').'],
                    ]);
                }

                $deliveryFee = (float) $zone->delivery_fee;
                $zoneId = $zone->id;
                $addressSnapshot = [
                    'street' => $address['street'] ?? null,
                    'civic' => $address['civic'] ?? null,
                    'city' => $address['city'] ?? null,
                    'postal_code' => (string) $address['postal_code'],
                    'province' => $address['province'] ?? null,
                    'notes' => $address['notes'] ?? null,
                    'floor' => $address['floor'] ?? null,
                    'intercom' => $address['intercom'] ?? null,
                ];
            } else {
                $addressSnapshot = isset($data['pickup_note'])
                    ? ['pickup_note' => $data['pickup_note']]
                    : null;
            }

            $scheduledFor = null;
            if (! empty($data['scheduled_for'])) {
                $scheduledFor = Carbon::parse($data['scheduled_for']);
                $this->delivery->assertOpenAt($scheduledFor);
                $this->delivery->assertSlotCapacity($scheduledFor);
            }

            $guestName = $data['guest_name'] ?? $user?->name;
            $guestEmail = $data['guest_email'] ?? $user?->email;
            $guestPhone = $data['guest_phone'] ?? $user?->phone;

            $guestErrors = [];
            if (! $guestName) {
                $guestErrors['guest_name'] = ['Nome obbligatorio.'];
            }
            if (! $guestEmail) {
                $guestErrors['guest_email'] = ['Email obbligatoria.'];
            } elseif (! filter_var((string) $guestEmail, FILTER_VALIDATE_EMAIL)) {
                $guestErrors['guest_email'] = ['Email non valida.'];
            }
            if (! $guestPhone) {
                $guestErrors['guest_phone'] = ['Telefono obbligatorio.'];
            } else {
                $digits = preg_replace('/\D+/', '', (string) $guestPhone) ?? '';
                if (strlen($digits) < 8 || strlen($digits) > 15 || preg_match('/[a-zA-Z]/', (string) $guestPhone)) {
                    $guestErrors['guest_phone'] = ['Telefono non valido.'];
                }
            }
            if ($guestErrors !== []) {
                throw ValidationException::withMessages($guestErrors);
            }

            $taxAmount = 0.0;
            $total = max(0, round($subtotal - $discount + $deliveryFee + $taxAmount, 2));

            $status = OrderStatus::PendingPayment;
            $paymentStatus = PaymentStatus::Pending;

            $order = Order::query()->create([
                'number' => $this->generateOrderNumber(),
                'user_id' => $user?->id,
                'guest_email' => $guestEmail,
                'guest_phone' => $guestPhone,
                'guest_name' => $guestName,
                'fulfillment_method' => $fulfillment,
                'status' => $status,
                'payment_status' => $paymentStatus,
                'payment_method' => $paymentMethod,
                'subtotal' => number_format($subtotal, 2, '.', ''),
                'discount_amount' => number_format($discount, 2, '.', ''),
                'delivery_fee' => number_format($deliveryFee, 2, '.', ''),
                'tax_amount' => number_format($taxAmount, 2, '.', ''),
                'total' => number_format($total, 2, '.', ''),
                'coupon_id' => $cart->coupon_id,
                'coupon_code' => $cart->coupon?->code,
                'currency' => 'EUR',
                'address_snapshot' => $addressSnapshot,
                'delivery_zone_id' => $zoneId,
                'scheduled_for' => $scheduledFor,
                'customer_notes' => $data['customer_notes'] ?? null,
                'table_number' => isset($data['table_number']) ? (int) $data['table_number'] : null,
                'idempotency_key' => $idempotencyKey,
                'confirmation_token' => $tokenHash,
            ]);

            OrderStatusHistory::query()->create([
                'order_id' => $order->id,
                'from_status' => null,
                'to_status' => $status->value,
                'user_id' => $user?->id,
                'note' => 'Ordine creato',
                'created_at' => now(),
            ]);

            $cart->loadMissing(['items.options', 'items.product']);

            foreach ($cart->items as $cartItem) {
                $optionsTotal = round($cartItem->options->sum(fn ($o) => (float) $o->price_delta_snapshot), 2);
                $unit = (float) $cartItem->unit_price_snapshot;
                // unit_price_snapshot already includes option deltas from CartService
                $baseUnit = round($unit - $optionsTotal, 2);
                $lineTotal = round($unit * $cartItem->quantity, 2);

                $orderItem = OrderItem::query()->create([
                    'order_id' => $order->id,
                    'product_id' => $cartItem->product_id,
                    'product_name' => $cartItem->product?->name ?? 'Prodotto',
                    'product_sku' => null,
                    'quantity' => $cartItem->quantity,
                    'unit_price' => number_format($baseUnit, 2, '.', ''),
                    'options_total' => number_format($optionsTotal, 2, '.', ''),
                    'line_total' => number_format($lineTotal, 2, '.', ''),
                    'options_snapshot' => $cartItem->options->map(fn ($o) => [
                        'name' => $o->name_snapshot,
                        'price_delta' => (float) $o->price_delta_snapshot,
                    ])->values()->all(),
                    'notes' => $cartItem->notes,
                ]);

                foreach ($cartItem->options as $opt) {
                    $orderItem->options()->create([
                        'name' => $opt->name_snapshot,
                        'price_delta' => $opt->price_delta_snapshot,
                    ]);
                }
            }

            $provider = match ($paymentMethod) {
                PaymentMethod::Stripe => 'stripe',
                PaymentMethod::CashOnDelivery => 'cash_on_delivery',
                PaymentMethod::PayOnPickup => 'pay_on_pickup',
            };

            $payment = Payment::query()->create([
                'order_id' => $order->id,
                'provider' => $provider,
                'provider_payment_id' => null,
                'amount' => $order->total,
                'currency' => 'EUR',
                'status' => PaymentStatus::Pending,
                'payload' => null,
                'paid_at' => null,
            ]);

            if ($cart->coupon_id) {
                CouponRedemption::query()->create([
                    'coupon_id' => $cart->coupon_id,
                    'user_id' => $user?->id,
                    'order_id' => $order->id,
                    'redeemed_at' => now(),
                ]);
            }

            if ($scheduledFor) {
                $this->delivery->incrementSlotBooking($scheduledFor);
            }

            if (in_array($paymentMethod, [PaymentMethod::CashOnDelivery, PaymentMethod::PayOnPickup], true)) {
                $this->stateMachine->transition($order, OrderStatus::Confirmed, $user?->id, 'Pagamento alla consegna/ritiro');
                $order = $order->fresh();
            }

            if ($paymentMethod === PaymentMethod::Stripe) {
                try {
                    $session = $this->payments->createCheckoutSession($order->fresh(['user']), $payment);
                    $payment->update([
                        'provider_payment_id' => $session['provider_payment_id'],
                        'payload' => [
                            'checkout_url' => $session['checkout_url'],
                        ],
                    ]);
                    $checkoutUrl = $session['checkout_url'];
                } catch (StripeNotConfiguredException $e) {
                    throw ValidationException::withMessages([
                        'payment_method' => [$e->getMessage()],
                    ]);
                }
            }

            $this->carts->clear($cart);

            return $order->fresh(['items.options', 'latestPayment', 'deliveryZone']);
        });

        DB::afterCommit(function () use ($order) {
            event(new OrderPlaced($order->fresh(['items'])));
        });

        // When already committed (tests/sync), fire immediately if afterCommit won't run nested.
        if (DB::transactionLevel() === 0) {
            // afterCommit callbacks already registered and will run; no-op here.
        }

        return [
            'order' => $order,
            'checkout_url' => $checkoutUrl ?? ($order->latestPayment?->payload['checkout_url'] ?? null),
            'access_token' => $plainToken,
            'idempotent' => false,
        ];
    }

    public function findForConfirmation(string $number, ?User $user, ?string $token): Order
    {
        $order = Order::query()
            ->with(['items.options', 'latestPayment', 'deliveryZone'])
            ->where('number', $number)
            ->firstOrFail();

        if ($user && $order->user_id && (int) $order->user_id === (int) $user->id) {
            return $order;
        }

        if ($token && $order->confirmation_token && hash_equals($order->confirmation_token, hash('sha256', $token))) {
            return $order;
        }

        abort(403, 'Accesso alla conferma ordine non autorizzato.');
    }

    public function generateOrderNumber(): string
    {
        $prefix = 'CP-'.now()->format('Ymd').'-';

        do {
            $number = $prefix.strtoupper(Str::random(4));
        } while (Order::query()->where('number', $number)->exists());

        return $number;
    }

    protected function assertPaymentMethodMatchesFulfillment(FulfillmentMethod $fulfillment, PaymentMethod $payment): void
    {
        if ($payment === PaymentMethod::CashOnDelivery && $fulfillment !== FulfillmentMethod::Delivery) {
            throw ValidationException::withMessages([
                'payment_method' => ['cash_on_delivery è consentito solo per la consegna.'],
            ]);
        }

        if ($payment === PaymentMethod::PayOnPickup && $fulfillment !== FulfillmentMethod::Pickup) {
            throw ValidationException::withMessages([
                'payment_method' => ['pay_on_pickup è consentito solo per il ritiro.'],
            ]);
        }
    }
}

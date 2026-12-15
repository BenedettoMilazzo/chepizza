<?php

namespace App\Services\Payment;

use App\Models\Order;
use App\Models\Payment;
use Stripe\Checkout\Session;
use Stripe\Stripe;

class StripePaymentGateway implements PaymentGateway
{
    public function isConfigured(): bool
    {
        $secret = (string) config('services.stripe.secret');

        return $secret !== '';
    }

    public function createCheckoutSession(Order $order, Payment $payment): array
    {
        if (! $this->isConfigured()) {
            if (app()->environment('local') && config('services.stripe.mock')) {
                $id = 'cs_test_mock_'.$order->number;

                return [
                    'checkout_url' => rtrim((string) config('app.frontend_url', env('FRONTEND_URL', 'http://localhost:4200')), '/')
                        .'/checkout/mock?session_id='.$id.'&order='.$order->number,
                    'provider_payment_id' => $id,
                    'raw' => ['mock' => true],
                ];
            }

            throw new StripeNotConfiguredException;
        }

        Stripe::setApiKey((string) config('services.stripe.secret'));

        $currency = strtolower((string) config('services.stripe.currency', 'eur'));
        $frontend = rtrim((string) env('FRONTEND_URL', 'http://localhost:4200'), '/');

        $session = Session::create([
            'mode' => 'payment',
            'success_url' => $frontend.'/ordine/'.$order->number.'/conferma?session_id={CHECKOUT_SESSION_ID}',
            'cancel_url' => $frontend.'/checkout?cancelled=1&order='.$order->number,
            'client_reference_id' => (string) $order->id,
            'customer_email' => $order->guest_email ?: ($order->user?->email),
            'metadata' => [
                'order_id' => (string) $order->id,
                'order_number' => $order->number,
            ],
            'line_items' => [
                [
                    'quantity' => 1,
                    'price_data' => [
                        'currency' => $currency,
                        'unit_amount' => (int) round(((float) $order->total) * 100),
                        'product_data' => [
                            'name' => 'Ordine Che Pizza '.$order->number,
                        ],
                    ],
                ],
            ],
        ]);

        return [
            'checkout_url' => $session->url,
            'provider_payment_id' => $session->id,
            'raw' => $session->toArray(),
        ];
    }
}

<?php

namespace App\Services\Payment;

use App\Models\Order;
use App\Models\Payment;

interface PaymentGateway
{
    /**
     * Create a Checkout Session (or equivalent) for the order/payment.
     *
     * @return array{checkout_url: string, provider_payment_id: string, raw?: mixed}
     */
    public function createCheckoutSession(Order $order, Payment $payment): array;

    public function isConfigured(): bool;
}

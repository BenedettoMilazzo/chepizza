<?php

namespace App\Services\Payment;

use RuntimeException;

class StripeNotConfiguredException extends RuntimeException
{
    public function __construct(string $message = 'Stripe non configurato')
    {
        parent::__construct($message);
    }
}

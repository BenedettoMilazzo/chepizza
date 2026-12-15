<?php

namespace App\Enums;

enum PaymentMethod: string
{
    case CashOnDelivery = 'cash_on_delivery';
    case PayOnPickup = 'pay_on_pickup';
    case Stripe = 'stripe';
}

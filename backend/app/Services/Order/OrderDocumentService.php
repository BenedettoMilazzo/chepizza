<?php

namespace App\Services\Order;

use App\Enums\FulfillmentMethod;
use App\Enums\PaymentMethod;
use App\Models\Order;
use App\Models\RestaurantSetting;
use Barryvdh\DomPDF\Facade\Pdf;

class OrderDocumentService
{
    /**
     * Pro-forma invoice PDF (customer + admin).
     */
    public function proformaPdf(Order $order): string
    {
        $data = $this->documentData($order);

        return Pdf::loadView('pdf.orders.proforma', $data)
            ->setPaper('a4')
            ->output();
    }

    /**
     * Kitchen ticket / comanda PDF (pizzaiolo).
     */
    public function kitchenTicketPdf(Order $order): string
    {
        $data = $this->documentData($order);

        return Pdf::loadView('pdf.orders.kitchen', $data)
            ->setPaper('a4')
            ->output();
    }

    /**
     * @return array<string, mixed>
     */
    public function documentData(Order $order): array
    {
        $order->loadMissing(['items', 'user', 'deliveryZone']);

        $restaurant = RestaurantSetting::getValue('restaurant', []);
        $restaurant = is_array($restaurant) ? $restaurant : [];
        $address = is_array($restaurant['address'] ?? null) ? $restaurant['address'] : [];

        $snapshot = is_array($order->address_snapshot) ? $order->address_snapshot : [];

        return [
            'order' => $order,
            'restaurant' => $restaurant,
            'restaurant_address' => $this->formatRestaurantAddress($address),
            'customer_name' => $order->guest_name ?: ($order->user?->name ?: 'Cliente'),
            'customer_email' => $order->guest_email ?: ($order->user?->email ?: ''),
            'customer_phone' => $order->guest_phone ?: ($order->user?->phone ?: ''),
            'fulfillment_label' => $this->fulfillmentLabel($order->fulfillment_method),
            'payment_label' => $this->paymentLabel($order->payment_method),
            'delivery_address' => $this->formatDeliveryAddress($snapshot),
            'issued_at' => now()->timezone(config('app.timezone', 'Europe/Rome')),
        ];
    }

    /**
     * @param  array<string, mixed>  $address
     */
    private function formatRestaurantAddress(array $address): string
    {
        $parts = array_filter([
            trim((string) ($address['street'] ?? '')),
            trim(implode(' ', array_filter([
                (string) ($address['postal_code'] ?? ''),
                (string) ($address['city'] ?? ''),
            ]))),
            trim((string) ($address['province'] ?? '')),
        ]);

        return implode(', ', $parts);
    }

    /**
     * @param  array<string, mixed>  $snapshot
     */
    private function formatDeliveryAddress(array $snapshot): string
    {
        if ($snapshot === []) {
            return '';
        }

        if (! empty($snapshot['formatted']) && is_string($snapshot['formatted'])) {
            return trim($snapshot['formatted']);
        }

        $line1 = trim((string) ($snapshot['street'] ?? $snapshot['address'] ?? $snapshot['line1'] ?? ''));
        $line2 = trim(implode(' ', array_filter([
            (string) ($snapshot['postal_code'] ?? $snapshot['zip'] ?? ''),
            (string) ($snapshot['city'] ?? ''),
            (string) ($snapshot['province'] ?? ''),
        ])));
        $notes = trim((string) ($snapshot['notes'] ?? $snapshot['doorbell'] ?? ''));

        $parts = array_filter([$line1, $line2, $notes !== '' ? 'Note: '.$notes : '']);

        return implode(', ', $parts);
    }

    private function fulfillmentLabel(?FulfillmentMethod $method): string
    {
        return match ($method) {
            FulfillmentMethod::Delivery => 'Consegna a domicilio',
            FulfillmentMethod::Pickup => 'Asporto / ritiro in sede',
            default => '—',
        };
    }

    private function paymentLabel(?PaymentMethod $method): string
    {
        if (! $method) {
            return '—';
        }

        return match ($method) {
            PaymentMethod::CashOnDelivery => 'Contanti alla consegna',
            PaymentMethod::PayOnPickup => 'Pagamento al ritiro',
            PaymentMethod::Stripe => 'Carta (online)',
            default => $method->value,
        };
    }
}

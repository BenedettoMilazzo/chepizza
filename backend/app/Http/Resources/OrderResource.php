<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Order */
class OrderResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $payment = $this->relationLoaded('latestPayment')
            ? $this->latestPayment
            : $this->payments()->latest('id')->first();

        return [
            'id' => $this->id,
            'number' => $this->number,
            'status' => $this->status?->value ?? $this->status,
            'payment_status' => $this->payment_status?->value ?? $this->payment_status,
            'payment_method' => $this->payment_method?->value ?? $this->payment_method,
            'fulfillment_method' => $this->fulfillment_method?->value ?? $this->fulfillment_method,
            'table_number' => $this->table_number,
            'guest_name' => $this->guest_name,
            'guest_email' => $this->guest_email,
            'guest_phone' => $this->guest_phone,
            'subtotal' => number_format((float) $this->subtotal, 2, '.', ''),
            'discount_amount' => number_format((float) $this->discount_amount, 2, '.', ''),
            'delivery_fee' => number_format((float) $this->delivery_fee, 2, '.', ''),
            'tax_amount' => number_format((float) $this->tax_amount, 2, '.', ''),
            'total' => number_format((float) $this->total, 2, '.', ''),
            'currency' => $this->currency,
            'coupon_code' => $this->coupon_code,
            'address' => $this->address_snapshot,
            'delivery_zone' => $this->whenLoaded('deliveryZone', function () {
                if (! $this->deliveryZone) {
                    return null;
                }

                return [
                    'id' => $this->deliveryZone->id,
                    'name' => $this->deliveryZone->name,
                    'delivery_fee' => number_format((float) $this->deliveryZone->delivery_fee, 2, '.', ''),
                ];
            }),
            'scheduled_for' => optional($this->scheduled_for)?->toIso8601String(),
            'customer_notes' => $this->customer_notes,
            'confirmed_at' => optional($this->confirmed_at)?->toIso8601String(),
            'created_at' => optional($this->created_at)?->toIso8601String(),
            'items' => $this->whenLoaded('items', function () {
                return $this->items->map(function ($item) {
                    $image = null;
                    if ($item->relationLoaded('product') && $item->product) {
                        if ($item->product->relationLoaded('images')) {
                            $primary = $item->product->images->firstWhere('is_primary', true)
                                ?: $item->product->images->first();
                            if ($primary) {
                                $image = [
                                    'path' => $primary->path,
                                    'url' => $primary->url,
                                    'alt' => $primary->alt,
                                ];
                            }
                        }
                    }

                    return [
                        'id' => $item->id,
                        'product_id' => $item->product_id,
                        'product_name' => $item->product_name,
                        'product_image' => $image,
                        'quantity' => $item->quantity,
                        'unit_price' => number_format((float) $item->unit_price, 2, '.', ''),
                        'options_total' => number_format((float) $item->options_total, 2, '.', ''),
                        'line_total' => number_format((float) $item->line_total, 2, '.', ''),
                        'notes' => $item->notes,
                        'options' => $item->relationLoaded('options')
                            ? $item->options->map(fn ($o) => [
                                'name' => $o->name,
                                'price_delta' => number_format((float) $o->price_delta, 2, '.', ''),
                            ])->values()->all()
                            : ($item->options_snapshot ?? []),
                    ];
                })->values()->all();
            }),
            'payment' => $payment ? [
                'provider' => $payment->provider,
                'status' => $payment->status?->value ?? $payment->status,
                'amount' => number_format((float) $payment->amount, 2, '.', ''),
                'currency' => $payment->currency,
                'paid_at' => optional($payment->paid_at)?->toIso8601String(),
            ] : null,
        ];
    }
}

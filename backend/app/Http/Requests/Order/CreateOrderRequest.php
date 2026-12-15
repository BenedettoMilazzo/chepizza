<?php

namespace App\Http\Requests\Order;

use App\Enums\FulfillmentMethod;
use App\Enums\PaymentMethod;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CreateOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'fulfillment_method' => ['required', Rule::enum(FulfillmentMethod::class)],
            'payment_method' => ['required', Rule::enum(PaymentMethod::class)],
            'guest_name' => ['nullable', 'string', 'max:120'],
            'guest_email' => ['nullable', 'email', 'max:190'],
            'guest_phone' => ['nullable', 'string', 'max:40', 'regex:/^[+\d\s().\-]{8,20}$/'],
            'customer_notes' => ['nullable', 'string', 'max:1000'],
            'pickup_note' => ['nullable', 'string', 'max:500'],
            'table_number' => ['nullable', 'integer', 'min:1', 'max:80'],
            'scheduled_for' => ['nullable', 'date'],
            'idempotency_key' => ['nullable', 'string', 'max:100'],
            'address' => ['nullable', 'array'],
            'address.street' => ['required_with:address', 'string', 'max:190'],
            'address.civic' => ['nullable', 'string', 'max:30'],
            'address.city' => ['required_with:address', 'string', 'max:120'],
            'address.postal_code' => ['required_if:fulfillment_method,delivery', 'string', 'max:10'],
            'address.province' => ['nullable', 'string', 'max:10'],
            'address.notes' => ['nullable', 'string', 'max:500'],
            'address.floor' => ['nullable', 'string', 'max:30'],
            'address.intercom' => ['nullable', 'string', 'max:60'],
        ];
    }
}

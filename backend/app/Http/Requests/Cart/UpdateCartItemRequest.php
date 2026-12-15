<?php

namespace App\Http\Requests\Cart;

use Illuminate\Foundation\Http\FormRequest;

class UpdateCartItemRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'quantity' => ['sometimes', 'required', 'integer', 'min:1', 'max:99'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:500'],
            'option_ids' => ['sometimes', 'array'],
            'option_ids.*' => ['integer', 'exists:product_options,id'],
        ];
    }
}

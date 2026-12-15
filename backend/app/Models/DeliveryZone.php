<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class DeliveryZone extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'type',
        'postal_codes',
        'min_order_amount',
        'delivery_fee',
        'is_active',
        'sort_order',
    ];

    protected $casts = [
        'postal_codes' => 'array',
        'min_order_amount' => 'decimal:2',
        'delivery_fee' => 'decimal:2',
        'is_active' => 'boolean',
        'sort_order' => 'integer',
    ];

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }
}

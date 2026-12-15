<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Product extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'external_id',
        'external_source',
        'category_id',
        'name',
        'slug',
        'description',
        'short_description',
        'base_price',
        'discount_percent',
        'is_available',
        'is_featured',
        'is_visible',
        'sort_order',
        'prep_minutes',
    ];

    protected $casts = [
        'external_id' => 'integer',
        'base_price' => 'decimal:2',
        'discount_percent' => 'integer',
        'is_available' => 'boolean',
        'is_featured' => 'boolean',
        'is_visible' => 'boolean',
        'sort_order' => 'integer',
        'prep_minutes' => 'integer',
    ];

    protected $appends = ['effective_price'];

    public function getEffectivePriceAttribute(): string
    {
        $base = (float) $this->base_price;
        $pct = max(0, min(100, (int) ($this->discount_percent ?? 0)));
        $price = $pct > 0 ? round($base * (1 - $pct / 100), 2) : $base;

        return number_format($price, 2, '.', '');
    }

    public function discountedUnitBase(): float
    {
        return (float) $this->effective_price;
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function images(): HasMany
    {
        return $this->hasMany(ProductImage::class)->orderBy('sort_order');
    }

    public function ingredients(): BelongsToMany
    {
        return $this->belongsToMany(Ingredient::class, 'product_ingredients')
            ->withPivot(['is_removable', 'is_default'])
            ->withTimestamps();
    }

    public function allergens(): BelongsToMany
    {
        return $this->belongsToMany(Allergen::class, 'product_allergens')
            ->withTimestamps();
    }

    public function optionGroups(): HasMany
    {
        return $this->hasMany(ProductOptionGroup::class)->orderBy('sort_order');
    }

    public function supplements(): BelongsToMany
    {
        return $this->belongsToMany(Supplement::class, 'product_supplement')
            ->withPivot(['sort_order'])
            ->withTimestamps()
            ->orderByPivot('sort_order');
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class);
    }
}

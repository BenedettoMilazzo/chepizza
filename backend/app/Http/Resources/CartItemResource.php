<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CartItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $unit = (float) $this->unit_price_snapshot;
        $line = round($unit * $this->quantity, 2);

        return [
            'id' => $this->id,
            'product' => $this->whenLoaded('product', function () {
                if (! $this->product) {
                    return null;
                }
                $image = null;
                if ($this->product->relationLoaded('images')) {
                    $primary = $this->product->images->firstWhere('is_primary', true)
                        ?: $this->product->images->first();
                    if ($primary) {
                        $image = [
                            'path' => $primary->path,
                            'url' => $primary->url,
                            'alt' => $primary->alt,
                        ];
                    }
                }

                $category = null;
                if ($this->product->relationLoaded('category') && $this->product->category) {
                    $category = [
                        'id' => $this->product->category->id,
                        'name' => $this->product->category->name,
                        'slug' => $this->product->category->slug,
                    ];
                }

                return [
                    'id' => $this->product->id,
                    'name' => $this->product->name,
                    'slug' => $this->product->slug,
                    'base_price' => number_format((float) $this->product->base_price, 2, '.', ''),
                    'discount_percent' => (int) ($this->product->discount_percent ?? 0),
                    'effective_price' => number_format((float) $this->product->effective_price, 2, '.', ''),
                    'is_available' => (bool) $this->product->is_available,
                    'is_visible' => (bool) $this->product->is_visible,
                    'image' => $image,
                    'category' => $category,
                ];
            }),
            'quantity' => $this->quantity,
            'notes' => $this->notes,
            'unit_price' => number_format($unit, 2, '.', ''),
            'line_total' => number_format($line, 2, '.', ''),
            'options' => $this->whenLoaded('options', fn () => $this->options->map(fn ($opt) => [
                'id' => $opt->id,
                'product_option_id' => $opt->product_option_id,
                'name' => $opt->name_snapshot,
                'price_delta' => number_format((float) $opt->price_delta_snapshot, 2, '.', ''),
            ])->values()->all()),
        ];
    }
}

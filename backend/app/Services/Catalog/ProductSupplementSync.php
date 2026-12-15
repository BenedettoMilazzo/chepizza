<?php

namespace App\Services\Catalog;

use App\Models\Product;
use App\Models\ProductOption;
use App\Models\ProductOptionGroup;
use App\Models\Supplement;
use Illuminate\Support\Collection;

class ProductSupplementSync
{
    /**
     * Sync product_supplement pivot into ProductOptionGroup "Supplementi" for cart compatibility.
     *
     * @param  list<int>|null  $supplementIds  null = use current pivot
     */
    public function sync(Product $product, ?array $supplementIds = null): ProductOptionGroup|null
    {
        if (is_array($supplementIds)) {
            $sync = [];
            foreach (array_values(array_unique(array_map('intval', $supplementIds))) as $i => $id) {
                if ($id > 0) {
                    $sync[$id] = ['sort_order' => ($i + 1) * 10];
                }
            }
            $product->supplements()->sync($sync);
        }

        /** @var Collection<int, Supplement> $supplements */
        $supplements = $product->supplements()
            ->where('supplements.is_active', true)
            ->orderByPivot('sort_order')
            ->orderBy('supplements.sort_order')
            ->get();

        if ($supplements->isEmpty()) {
            $group = ProductOptionGroup::query()
                ->where('product_id', $product->id)
                ->where('name', 'Supplementi')
                ->first();
            if ($group) {
                $group->options()->delete();
                $group->delete();
            }

            return null;
        }

        $group = ProductOptionGroup::query()->updateOrCreate(
            [
                'product_id' => $product->id,
                'name' => 'Supplementi',
            ],
            [
                'min_select' => 0,
                'max_select' => min(15, max(1, $supplements->count())),
                'is_required' => false,
                'sort_order' => 10,
            ]
        );

        $kept = [];
        foreach ($supplements as $index => $supplement) {
            $option = ProductOption::query()->updateOrCreate(
                [
                    'product_option_group_id' => $group->id,
                    'name' => $supplement->name,
                ],
                [
                    'price_delta' => $supplement->price,
                    'is_available' => (bool) $supplement->is_active,
                    'sort_order' => (int) ($supplement->pivot->sort_order ?? (($index + 1) * 10)),
                ]
            );
            $kept[] = $option->id;
        }

        ProductOption::query()
            ->where('product_option_group_id', $group->id)
            ->whereNotIn('id', $kept)
            ->delete();

        return $group->fresh('options');
    }
}

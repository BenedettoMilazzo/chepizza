<?php

namespace App\Services\Wishlist;

use App\Models\Product;
use App\Models\User;
use App\Models\WishlistItem;
use Illuminate\Validation\ValidationException;

class WishlistService
{
    /**
     * @return array{items: list<array<string, mixed>>, count: int}
     */
    public function list(User $user): array
    {
        $items = WishlistItem::query()
            ->where('user_id', $user->id)
            ->with(['product.images', 'product.category'])
            ->orderByDesc('created_at')
            ->get();

        $mapped = [];
        foreach ($items as $item) {
            $row = $this->mapItem($item);
            if ($row !== null) {
                $mapped[] = $row;
            }
        }

        return [
            'items' => $mapped,
            'count' => count($mapped),
        ];
    }

    /**
     * @return list<int>
     */
    public function ids(User $user): array
    {
        return WishlistItem::query()
            ->where('user_id', $user->id)
            ->whereHas('product', function ($q) {
                $q->where('is_visible', true);
            })
            ->orderByDesc('created_at')
            ->pluck('product_id')
            ->map(fn ($id) => (int) $id)
            ->values()
            ->all();
    }

    /**
     * @return array{items: list<array<string, mixed>>, count: int}
     */
    public function add(User $user, int $productId): array
    {
        $product = $this->findWishlistableProduct($productId);

        WishlistItem::query()->firstOrCreate([
            'user_id' => $user->id,
            'product_id' => $product->id,
        ]);

        return $this->list($user);
    }

    /**
     * @return array{items: list<array<string, mixed>>, count: int}
     */
    public function remove(User $user, int $productId): array
    {
        WishlistItem::query()
            ->where('user_id', $user->id)
            ->where('product_id', $productId)
            ->delete();

        return $this->list($user);
    }

    /**
     * @return array{items: list<array<string, mixed>>, count: int}
     */
    public function clear(User $user): array
    {
        WishlistItem::query()->where('user_id', $user->id)->delete();

        return [
            'items' => [],
            'count' => 0,
        ];
    }

    protected function findWishlistableProduct(int $productId): Product
    {
        $product = Product::query()->find($productId);

        if (! $product || ! $product->is_visible) {
            throw ValidationException::withMessages([
                'product_id' => ['Prodotto non trovato.'],
            ]);
        }

        return $product;
    }

    /**
     * @return array<string, mixed>|null
     */
    protected function mapItem(WishlistItem $item): ?array
    {
        $product = $item->product;
        if (! $product || ! $product->is_visible) {
            return null;
        }

        $image = null;
        if ($product->relationLoaded('images')) {
            $primary = $product->images->firstWhere('is_primary', true)
                ?: $product->images->first();
            if ($primary) {
                $image = [
                    'path' => $primary->path,
                    'url' => $primary->url,
                    'alt' => $primary->alt,
                ];
            }
        }

        $category = null;
        if ($product->relationLoaded('category') && $product->category) {
            $category = [
                'id' => $product->category->id,
                'name' => $product->category->name,
                'slug' => $product->category->slug,
            ];
        }

        return [
            'product_id' => (int) $product->id,
            'added_at' => optional($item->created_at)?->toIso8601String(),
            'product' => [
                'id' => $product->id,
                'name' => $product->name,
                'slug' => $product->slug,
                'base_price' => number_format((float) $product->base_price, 2, '.', ''),
                'is_available' => (bool) $product->is_available,
                'is_visible' => (bool) $product->is_visible,
                'short_description' => $product->short_description,
                'image' => $image,
                'category' => $category,
            ],
        ];
    }
}

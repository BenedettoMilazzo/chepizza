<?php

namespace App\Services\Cart;

use App\Enums\CouponType;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\CartItemOption;
use App\Models\Coupon;
use App\Models\Product;
use App\Models\ProductOption;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class CartService
{
    protected ?string $issuedGuestToken = null;

    /** @var list<array{code: string, message: string, cart_item_id?: int|null, product_id?: int|null}> */
    protected array $warnings = [];

    public function getIssuedGuestToken(): ?string
    {
        return $this->issuedGuestToken;
    }

    public function resolveCart(?User $user, ?string $guestToken): Cart
    {
        if ($user) {
            $cart = Cart::query()->firstOrCreate(
                ['user_id' => $user->id],
                ['guest_token' => null, 'coupon_id' => null]
            );

            if ($guestToken) {
                $guestCart = Cart::query()
                    ->where('guest_token', $guestToken)
                    ->whereNull('user_id')
                    ->where('id', '!=', $cart->id)
                    ->first();

                if ($guestCart) {
                    $this->mergeGuestIntoUser($guestCart, $cart);
                }
            }

            return $cart->fresh(['items.options', 'items.product.images', 'items.product.category', 'coupon']);
        }

        if ($guestToken) {
            $cart = Cart::query()->where('guest_token', $guestToken)->whereNull('user_id')->first();
            if ($cart) {
                return $cart->load(['items.options', 'items.product.images', 'items.product.category', 'coupon']);
            }
        }

        $token = (string) Str::uuid();
        $this->issuedGuestToken = $token;

        return Cart::query()->create([
            'user_id' => null,
            'guest_token' => $token,
            'coupon_id' => null,
        ])->load(['items.options', 'items.product.images', 'items.product.category', 'coupon']);
    }

    public function mergeGuestIntoUser(Cart $guestCart, Cart $userCart): Cart
    {
        return DB::transaction(function () use ($guestCart, $userCart) {
            if ($guestCart->id === $userCart->id) {
                return $userCart;
            }

            foreach ($guestCart->items()->with('options')->get() as $item) {
                $item->update(['cart_id' => $userCart->id]);
            }

            if (! $userCart->coupon_id && $guestCart->coupon_id) {
                $userCart->update(['coupon_id' => $guestCart->coupon_id]);
            }

            $guestCart->delete();

            return $userCart->fresh(['items.options', 'items.product.images', 'items.product.category', 'coupon']);
        });
    }

    /**
     * @param  list<int>  $optionIds
     */
    public function addItem(Cart $cart, int $productId, int $quantity, ?string $notes, array $optionIds): CartItem
    {
        $product = $this->findSellableProduct($productId);
        $options = $this->resolveAndValidateOptions($product, $optionIds);
        $unitPrice = $this->computeUnitPrice($product, $options);

        return DB::transaction(function () use ($cart, $product, $quantity, $notes, $options, $unitPrice) {
            $item = $cart->items()->create([
                'product_id' => $product->id,
                'quantity' => $quantity,
                'unit_price_snapshot' => $unitPrice,
                'notes' => $notes,
            ]);

            foreach ($options as $option) {
                $item->options()->create([
                    'product_option_id' => $option->id,
                    'name_snapshot' => $option->name,
                    'price_delta_snapshot' => $option->price_delta,
                ]);
            }

            return $item->load(['options', 'product.images', 'product.category']);
        });
    }

    /**
     * @param  array{quantity?: int, notes?: string|null, option_ids?: list<int>}  $data
     */
    public function updateItem(Cart $cart, int $itemId, array $data): CartItem
    {
        $item = $cart->items()->with(['options', 'product.optionGroups.options'])->find($itemId);

        if (! $item) {
            throw ValidationException::withMessages([
                'id' => ['Voce del carrello non trovata.'],
            ]);
        }

        $product = $this->findSellableProduct($item->product_id);

        return DB::transaction(function () use ($item, $product, $data) {
            if (array_key_exists('quantity', $data)) {
                $item->quantity = (int) $data['quantity'];
            }

            if (array_key_exists('notes', $data)) {
                $item->notes = $data['notes'];
            }

            if (array_key_exists('option_ids', $data)) {
                $options = $this->resolveAndValidateOptions($product, $data['option_ids'] ?? []);
                $item->options()->delete();
                foreach ($options as $option) {
                    $item->options()->create([
                        'product_option_id' => $option->id,
                        'name_snapshot' => $option->name,
                        'price_delta_snapshot' => $option->price_delta,
                    ]);
                }
            } else {
                $options = $this->resolveAndValidateOptions(
                    $product,
                    $item->options->pluck('product_option_id')->all()
                );
            }

            $item->unit_price_snapshot = $this->computeUnitPrice($product, $options);
            $item->save();

            return $item->fresh(['options', 'product.images', 'product.category']);
        });
    }

    public function removeItem(Cart $cart, int $itemId): void
    {
        $item = $cart->items()->whereKey($itemId)->first();

        if (! $item) {
            throw ValidationException::withMessages([
                'id' => ['Voce del carrello non trovata.'],
            ]);
        }

        $item->delete();
    }

    public function clear(Cart $cart): void
    {
        $cart->items()->each(fn (CartItem $item) => $item->delete());
        $cart->update(['coupon_id' => null]);
    }

    /**
     * Refresh availability/prices, update snapshots, collect warnings, return payload array.
     *
     * @return array<string, mixed>
     */
    public function recalculate(Cart $cart): array
    {
        $this->warnings = [];

        $cart->load(['items.options.productOption', 'items.product.images', 'items.product.category', 'items.product.optionGroups.options', 'coupon']);

        foreach ($cart->items as $item) {
            $this->refreshItem($item);
        }

        $cart->unsetRelation('items');
        $cart->load(['items.options', 'items.product.images', 'items.product.category', 'coupon']);

        return $this->toArray($cart);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(Cart $cart): array
    {
        $items = [];
        $subtotal = 0.0;

        foreach ($cart->items as $item) {
            $unit = (float) $item->unit_price_snapshot;
            $line = round($unit * $item->quantity, 2);
            $subtotal += $line;

            $items[] = [
                'id' => $item->id,
                'product' => $item->product ? [
                    'id' => $item->product->id,
                    'name' => $item->product->name,
                    'slug' => $item->product->slug,
                    'base_price' => number_format((float) $item->product->base_price, 2, '.', ''),
                    'discount_percent' => (int) ($item->product->discount_percent ?? 0),
                    'effective_price' => number_format((float) $item->product->effective_price, 2, '.', ''),
                    'is_available' => (bool) $item->product->is_available,
                    'is_visible' => (bool) $item->product->is_visible,
                    'image' => (function () use ($item) {
                        if (! $item->product->relationLoaded('images')) {
                            return null;
                        }
                        $primary = $item->product->images->firstWhere('is_primary', true)
                            ?: $item->product->images->first();
                        if (! $primary) {
                            return null;
                        }

                        return [
                            'path' => $primary->path,
                            'url' => $primary->url,
                            'alt' => $primary->alt,
                        ];
                    })(),
                    'category' => ($item->product->relationLoaded('category') && $item->product->category)
                        ? [
                            'id' => $item->product->category->id,
                            'name' => $item->product->category->name,
                            'slug' => $item->product->category->slug,
                        ]
                        : null,
                ] : null,
                'quantity' => $item->quantity,
                'notes' => $item->notes,
                'unit_price' => number_format($unit, 2, '.', ''),
                'line_total' => number_format($line, 2, '.', ''),
                'options' => $item->options->map(fn (CartItemOption $opt) => [
                    'id' => $opt->id,
                    'product_option_id' => $opt->product_option_id,
                    'name' => $opt->name_snapshot,
                    'price_delta' => number_format((float) $opt->price_delta_snapshot, 2, '.', ''),
                ])->values()->all(),
            ];
        }

        $subtotal = round($subtotal, 2);
        $discount = $this->computeDiscount($cart->coupon, $subtotal);
        $deliveryFee = 0.0;
        $total = max(0, round($subtotal - $discount + $deliveryFee, 2));

        return [
            'id' => $cart->id,
            'guest_token' => $cart->guest_token,
            'coupon' => $cart->coupon ? [
                'id' => $cart->coupon->id,
                'code' => $cart->coupon->code,
                'name' => $cart->coupon->name,
                'type' => $cart->coupon->type?->value ?? $cart->coupon->type,
                'value' => number_format((float) $cart->coupon->value, 2, '.', ''),
            ] : null,
            'items' => $items,
            'subtotal' => number_format($subtotal, 2, '.', ''),
            'discount_amount' => number_format($discount, 2, '.', ''),
            'delivery_fee' => number_format($deliveryFee, 2, '.', ''),
            'total' => number_format($total, 2, '.', ''),
            'warnings' => $this->warnings,
        ];
    }

    /**
     * @return array{valid: bool, discount_amount: string, message: string|null, coupon: array<string, mixed>|null}
     */
    public function validateCoupon(Cart $cart, string $code, bool $apply = false): array
    {
        $payload = $this->recalculate($cart);
        $subtotal = (float) $payload['subtotal'];

        $coupon = Coupon::query()->whereRaw('UPPER(code) = ?', [strtoupper(trim($code))])->first();

        if (! $coupon) {
            return [
                'valid' => false,
                'discount_amount' => '0.00',
                'message' => 'Coupon non trovato.',
                'coupon' => null,
            ];
        }

        $error = $this->couponEligibilityError($coupon, $subtotal);
        if ($error !== null) {
            return [
                'valid' => false,
                'discount_amount' => '0.00',
                'message' => $error,
                'coupon' => [
                    'id' => $coupon->id,
                    'code' => $coupon->code,
                    'name' => $coupon->name,
                    'type' => $coupon->type?->value ?? $coupon->type,
                    'value' => number_format((float) $coupon->value, 2, '.', ''),
                ],
            ];
        }

        $discount = $this->computeDiscount($coupon, $subtotal);

        if ($apply) {
            $cart->update(['coupon_id' => $coupon->id]);
            $cart->setRelation('coupon', $coupon);
        }

        return [
            'valid' => true,
            'discount_amount' => number_format($discount, 2, '.', ''),
            'message' => 'Coupon valido.',
            'coupon' => [
                'id' => $coupon->id,
                'code' => $coupon->code,
                'name' => $coupon->name,
                'type' => $coupon->type?->value ?? $coupon->type,
                'value' => number_format((float) $coupon->value, 2, '.', ''),
            ],
            'applied' => $apply,
            'cart' => $apply ? $this->recalculate($cart->fresh()) : null,
        ];
    }

    protected function refreshItem(CartItem $item): void
    {
        $product = $item->product;

        if (! $product || ! $product->is_visible) {
            $this->warnings[] = [
                'code' => 'product_unavailable',
                'message' => 'Il prodotto non è più disponibile.',
                'cart_item_id' => $item->id,
                'product_id' => $item->product_id,
            ];

            return;
        }

        if (! $product->is_available) {
            $this->warnings[] = [
                'code' => 'product_unavailable',
                'message' => 'Il prodotto "'.$product->name.'" non è al momento disponibile.',
                'cart_item_id' => $item->id,
                'product_id' => $product->id,
            ];
        }

        $optionModels = [];
        foreach ($item->options as $cartOption) {
            $live = $cartOption->productOption;
            if (! $live || ! $live->is_available) {
                $this->warnings[] = [
                    'code' => 'option_unavailable',
                    'message' => 'L\'opzione "'.$cartOption->name_snapshot.'" non è più disponibile.',
                    'cart_item_id' => $item->id,
                    'product_id' => $product->id,
                ];
                $optionModels[] = (object) [
                    'price_delta' => $cartOption->price_delta_snapshot,
                ];
                continue;
            }

            if ((float) $live->price_delta !== (float) $cartOption->price_delta_snapshot
                || $live->name !== $cartOption->name_snapshot) {
                $cartOption->update([
                    'name_snapshot' => $live->name,
                    'price_delta_snapshot' => $live->price_delta,
                ]);
            }

            $optionModels[] = $live;
        }

        $newUnit = round(
            (float) $product->discountedUnitBase() + collect($optionModels)->sum(fn ($o) => (float) $o->price_delta),
            2
        );
        $oldUnit = (float) $item->unit_price_snapshot;

        if (abs($newUnit - $oldUnit) > 0.001) {
            $this->warnings[] = [
                'code' => 'price_changed',
                'message' => 'Il prezzo di "'.$product->name.'" è cambiato da '
                    .number_format($oldUnit, 2, '.', '').' a '.number_format($newUnit, 2, '.', '').'.',
                'cart_item_id' => $item->id,
                'product_id' => $product->id,
            ];
            $item->update(['unit_price_snapshot' => $newUnit]);
        }
    }

    protected function findSellableProduct(int $productId): Product
    {
        $product = Product::query()
            ->with(['optionGroups.options'])
            ->find($productId);

        if (! $product || ! $product->is_visible) {
            throw ValidationException::withMessages([
                'product_id' => ['Prodotto non trovato.'],
            ]);
        }

        if (! $product->is_available) {
            throw ValidationException::withMessages([
                'product_id' => ['Il prodotto non è disponibile.'],
            ]);
        }

        return $product;
    }

    /**
     * @param  list<int>  $optionIds
     * @return list<ProductOption>
     */
    protected function resolveAndValidateOptions(Product $product, array $optionIds): array
    {
        $optionIds = array_values(array_unique(array_map('intval', $optionIds)));

        $product->loadMissing(['optionGroups.options']);

        $allOptions = $product->optionGroups->flatMap->options;
        $validIds = $allOptions->pluck('id')->all();

        foreach ($optionIds as $id) {
            if (! in_array($id, $validIds, true)) {
                throw ValidationException::withMessages([
                    'option_ids' => ['Una o più opzioni non appartengono a questo prodotto.'],
                ]);
            }
        }

        $selected = $allOptions->whereIn('id', $optionIds)->values();

        foreach ($selected as $option) {
            if (! $option->is_available) {
                throw ValidationException::withMessages([
                    'option_ids' => ['L\'opzione "'.$option->name.'" non è disponibile.'],
                ]);
            }
        }

        foreach ($product->optionGroups as $group) {
            $count = $selected->where('product_option_group_id', $group->id)->count();
            $min = (int) $group->min_select;
            if ($group->is_required) {
                $min = max(1, $min);
            }

            if ($count > 0 || $group->is_required) {
                if ($count < $min) {
                    throw ValidationException::withMessages([
                        'option_ids' => ['Il gruppo "'.$group->name.'" richiede almeno '.$min.' selezione/i.'],
                    ]);
                }
            }

            if ($count > (int) $group->max_select) {
                throw ValidationException::withMessages([
                    'option_ids' => ['Il gruppo "'.$group->name.'" consente al massimo '.$group->max_select.' selezione/i.'],
                ]);
            }
        }

        return $selected->all();
    }

    /**
     * @param  list<ProductOption>|iterable<ProductOption>  $options
     */
    protected function computeUnitPrice(Product $product, iterable $options): string
    {
        $sum = method_exists($product, 'discountedUnitBase')
            ? (float) $product->discountedUnitBase()
            : (float) $product->base_price;
        foreach ($options as $option) {
            $sum += (float) $option->price_delta;
        }

        return number_format(round($sum, 2), 2, '.', '');
    }

    protected function computeDiscount(?Coupon $coupon, float $subtotal): float
    {
        if (! $coupon) {
            return 0.0;
        }

        if ($this->couponEligibilityError($coupon, $subtotal) !== null) {
            return 0.0;
        }

        if ($coupon->type === CouponType::Percent) {
            return round($subtotal * ((float) $coupon->value / 100), 2);
        }

        return min((float) $coupon->value, $subtotal);
    }

    protected function couponEligibilityError(Coupon $coupon, float $subtotal): ?string
    {
        if (! $coupon->is_active) {
            return 'Coupon non attivo.';
        }

        if ($coupon->starts_at && $coupon->starts_at->isFuture()) {
            return 'Coupon non ancora valido.';
        }

        if ($coupon->ends_at && $coupon->ends_at->isPast()) {
            return 'Coupon scaduto.';
        }

        if ($coupon->min_order_amount !== null && $subtotal < (float) $coupon->min_order_amount) {
            return 'Importo minimo ordine non raggiunto (min. '
                .number_format((float) $coupon->min_order_amount, 2, '.', '').').';
        }

        if ($coupon->max_uses !== null && $coupon->redemptions()->count() >= $coupon->max_uses) {
            return 'Coupon esaurito.';
        }

        return null;
    }
}

<?php

namespace Tests\Feature;

use App\Enums\CouponType;
use App\Enums\UserRole;
use App\Models\Category;
use App\Models\Coupon;
use App\Models\Product;
use App\Models\ProductOption;
use App\Models\ProductOptionGroup;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CartApiTest extends TestCase
{
    use RefreshDatabase;

    protected Product $product;

    protected ProductOption $formatoNormale;

    protected ProductOption $formatoMaxi;

    protected ProductOption $impastoClassico;

    protected function setUp(): void
    {
        parent::setUp();

        $category = Category::query()->create([
            'name' => 'Pizze',
            'slug' => 'pizze',
            'description' => 'Test',
            'sort_order' => 1,
            'is_active' => true,
        ]);

        $this->product = Product::query()->create([
            'category_id' => $category->id,
            'name' => 'Margherita',
            'slug' => 'margherita',
            'description' => 'Test pizza',
            'short_description' => 'Classica',
            'base_price' => 6.50,
            'is_available' => true,
            'is_featured' => true,
            'is_visible' => true,
            'sort_order' => 1,
            'prep_minutes' => 15,
        ]);

        $formato = ProductOptionGroup::query()->create([
            'product_id' => $this->product->id,
            'name' => 'Formato',
            'min_select' => 1,
            'max_select' => 1,
            'is_required' => true,
            'sort_order' => 1,
        ]);

        $this->formatoNormale = ProductOption::query()->create([
            'product_option_group_id' => $formato->id,
            'name' => 'Normale',
            'price_delta' => 0,
            'is_available' => true,
            'sort_order' => 1,
        ]);

        $this->formatoMaxi = ProductOption::query()->create([
            'product_option_group_id' => $formato->id,
            'name' => 'Maxi',
            'price_delta' => 3.00,
            'is_available' => true,
            'sort_order' => 2,
        ]);

        $impasto = ProductOptionGroup::query()->create([
            'product_id' => $this->product->id,
            'name' => 'Impasto',
            'min_select' => 1,
            'max_select' => 1,
            'is_required' => true,
            'sort_order' => 2,
        ]);

        $this->impastoClassico = ProductOption::query()->create([
            'product_option_group_id' => $impasto->id,
            'name' => 'Classico',
            'price_delta' => 0,
            'is_available' => true,
            'sort_order' => 1,
        ]);

        Coupon::query()->create([
            'code' => 'WELCOME10',
            'name' => 'Benvenuto 10%',
            'type' => CouponType::Percent,
            'value' => 10,
            'min_order_amount' => 15.00,
            'max_uses' => 1000,
            'max_uses_per_user' => 1,
            'starts_at' => now()->subDay(),
            'ends_at' => now()->addYear(),
            'is_active' => true,
        ]);

        Coupon::query()->create([
            'code' => 'DEMOEXPIRED',
            'name' => 'Demo scaduto',
            'type' => CouponType::Fixed,
            'value' => 5,
            'min_order_amount' => 10.00,
            'max_uses' => 10,
            'max_uses_per_user' => 1,
            'starts_at' => now()->subMonths(2),
            'ends_at' => now()->subMonth(),
            'is_active' => false,
        ]);
    }

    public function test_guest_can_add_item_to_cart(): void
    {
        $response = $this->postJson('/api/v1/cart/items', [
            'product_id' => $this->product->id,
            'quantity' => 1,
            'notes' => 'poco sale',
            'option_ids' => [$this->formatoNormale->id, $this->impastoClassico->id],
        ]);

        $response->assertCreated()
            ->assertJsonPath('data.items.0.product.id', $this->product->id)
            ->assertJsonPath('data.items.0.quantity', 1)
            ->assertJsonPath('data.items.0.notes', 'poco sale')
            ->assertJsonPath('data.items.0.unit_price', '6.50')
            ->assertJsonPath('data.subtotal', '6.50')
            ->assertHeader('X-Cart-Token');

        $this->assertNotEmpty($response->json('data.guest_token'));
        $this->assertSame(
            $response->headers->get('X-Cart-Token'),
            $response->json('data.guest_token')
        );
    }

    public function test_guest_can_update_item_quantity(): void
    {
        $add = $this->postJson('/api/v1/cart/items', [
            'product_id' => $this->product->id,
            'quantity' => 1,
            'option_ids' => [$this->formatoNormale->id, $this->impastoClassico->id],
        ]);

        $token = $add->headers->get('X-Cart-Token');
        $itemId = $add->json('data.items.0.id');

        $response = $this->withHeader('X-Cart-Token', $token)
            ->patchJson('/api/v1/cart/items/'.$itemId, [
                'quantity' => 3,
            ]);

        $response->assertOk()
            ->assertJsonPath('data.items.0.quantity', 3)
            ->assertJsonPath('data.items.0.line_total', '19.50')
            ->assertJsonPath('data.subtotal', '19.50');
    }

    public function test_rejects_unavailable_product(): void
    {
        $this->product->update(['is_available' => false]);

        $response = $this->postJson('/api/v1/cart/items', [
            'product_id' => $this->product->id,
            'quantity' => 1,
            'option_ids' => [$this->formatoNormale->id, $this->impastoClassico->id],
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['product_id']);
    }

    public function test_unit_price_comes_from_server_not_client(): void
    {
        $response = $this->postJson('/api/v1/cart/items', [
            'product_id' => $this->product->id,
            'quantity' => 1,
            'unit_price' => 0.01,
            'option_ids' => [$this->formatoMaxi->id, $this->impastoClassico->id],
        ]);

        $response->assertCreated()
            ->assertJsonPath('data.items.0.unit_price', '9.50')
            ->assertJsonPath('data.subtotal', '9.50');
    }

    public function test_validate_welcome10_coupon(): void
    {
        $add = $this->postJson('/api/v1/cart/items', [
            'product_id' => $this->product->id,
            'quantity' => 3,
            'option_ids' => [$this->formatoMaxi->id, $this->impastoClassico->id],
        ]);

        $token = $add->headers->get('X-Cart-Token');
        // 3 * 9.50 = 28.50 >= 15 min
        $this->assertSame('28.50', $add->json('data.subtotal'));

        $response = $this->withHeader('X-Cart-Token', $token)
            ->postJson('/api/v1/coupons/validate', [
                'code' => 'WELCOME10',
            ]);

        $response->assertOk()
            ->assertJsonPath('data.valid', true)
            ->assertJsonPath('data.discount_amount', '2.85');
    }

    public function test_reject_demoexpired_coupon(): void
    {
        $add = $this->postJson('/api/v1/cart/items', [
            'product_id' => $this->product->id,
            'quantity' => 3,
            'option_ids' => [$this->formatoMaxi->id, $this->impastoClassico->id],
        ]);

        $token = $add->headers->get('X-Cart-Token');

        $response = $this->withHeader('X-Cart-Token', $token)
            ->postJson('/api/v1/coupons/validate', [
                'code' => 'DEMOEXPIRED',
            ]);

        $response->assertStatus(422)
            ->assertJsonPath('data.valid', false);
    }

    public function test_authenticated_user_can_merge_guest_cart(): void
    {
        $add = $this->postJson('/api/v1/cart/items', [
            'product_id' => $this->product->id,
            'quantity' => 2,
            'option_ids' => [$this->formatoNormale->id, $this->impastoClassico->id],
        ]);

        $token = $add->headers->get('X-Cart-Token');

        $user = User::factory()->create([
            'role' => UserRole::Customer,
            'password' => 'password',
        ]);

        Sanctum::actingAs($user);

        $response = $this->withHeader('X-Cart-Token', $token)
            ->postJson('/api/v1/cart/merge');

        $response->assertOk()
            ->assertJsonPath('data.items.0.quantity', 2)
            ->assertJsonPath('data.guest_token', null);
    }
}

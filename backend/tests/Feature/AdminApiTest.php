<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Models\Category;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminApiTest extends TestCase
{
    use RefreshDatabase;

    protected function makeUser(UserRole $role = UserRole::Customer): User
    {
        return User::factory()->create(['role' => $role]);
    }

    protected function createConfirmedOrder(): Order
    {
        return Order::query()->create([
            'number' => 'CP-TEST-'.uniqid(),
            'user_id' => null,
            'guest_email' => 'guest@example.com',
            'guest_phone' => '+39333111',
            'guest_name' => 'Guest User',
            'fulfillment_method' => 'pickup',
            'status' => OrderStatus::Confirmed,
            'payment_status' => PaymentStatus::Pending,
            'payment_method' => PaymentMethod::PayOnPickup,
            'subtotal' => 10,
            'discount_amount' => 0,
            'delivery_fee' => 0,
            'tax_amount' => 0,
            'total' => 10,
            'currency' => 'EUR',
            'confirmation_token' => hash('sha256', 'tok-'.uniqid()),
            'confirmed_at' => now(),
        ]);
    }

    public function test_customer_token_forbidden_on_dashboard(): void
    {
        $customer = $this->makeUser(UserRole::Customer);
        Sanctum::actingAs($customer);

        $this->getJson('/api/v1/admin/dashboard')
            ->assertStatus(403)
            ->assertJsonPath('message', 'Forbidden.');
    }

    public function test_admin_can_list_products_and_create_category(): void
    {
        $admin = $this->makeUser(UserRole::Admin);
        Sanctum::actingAs($admin);

        $category = Category::query()->create([
            'name' => 'Pizze',
            'slug' => 'pizze',
            'description' => 'Test',
            'sort_order' => 1,
            'is_active' => true,
        ]);

        Product::query()->create([
            'category_id' => $category->id,
            'name' => 'Margherita',
            'slug' => 'margherita',
            'description' => 'Classica',
            'short_description' => 'Classica',
            'base_price' => 6.50,
            'is_available' => true,
            'is_featured' => false,
            'is_visible' => true,
            'sort_order' => 1,
        ]);

        $this->getJson('/api/v1/admin/products')
            ->assertOk()
            ->assertJsonPath('data.0.name', 'Margherita');

        $create = $this->postJson('/api/v1/admin/categories', [
            'name' => 'Bibite',
            'slug' => 'bibite',
            'description' => 'Bevande',
            'sort_order' => 2,
            'is_active' => true,
        ]);

        $create->assertCreated()
            ->assertJsonPath('data.slug', 'bibite')
            ->assertJsonPath('data.name', 'Bibite');

        $this->assertDatabaseHas('categories', ['slug' => 'bibite']);
    }

    public function test_admin_can_patch_order_status_confirmed_to_preparing(): void
    {
        $admin = $this->makeUser(UserRole::Admin);
        Sanctum::actingAs($admin);

        $order = $this->createConfirmedOrder();

        $this->patchJson('/api/v1/admin/orders/'.$order->id.'/status', [
            'status' => OrderStatus::Preparing->value,
            'note' => 'In cucina',
        ])
            ->assertOk()
            ->assertJsonPath('data.status', OrderStatus::Preparing->value);

        $this->assertDatabaseHas('order_status_history', [
            'order_id' => $order->id,
            'from_status' => OrderStatus::Confirmed->value,
            'to_status' => OrderStatus::Preparing->value,
            'note' => 'In cucina',
        ]);
    }

    public function test_invalid_transition_rejected(): void
    {
        $admin = $this->makeUser(UserRole::Admin);
        Sanctum::actingAs($admin);

        $order = $this->createConfirmedOrder();

        $this->patchJson('/api/v1/admin/orders/'.$order->id.'/status', [
            'status' => OrderStatus::Completed->value,
        ])
            ->assertStatus(422)
            ->assertJsonPath('errors.status.0', 'Transizione non consentita: confirmed → completed.');
    }

    public function test_unauthenticated_returns_401(): void
    {
        $this->getJson('/api/v1/admin/dashboard')
            ->assertStatus(401);
    }
}

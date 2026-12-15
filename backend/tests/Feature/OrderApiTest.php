<?php

namespace Tests\Feature;

use App\Enums\CouponType;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\Cart;
use App\Models\Category;
use App\Models\Coupon;
use App\Models\DeliveryZone;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Product;
use App\Models\ProductOption;
use App\Models\ProductOptionGroup;
use App\Models\WebhookEvent;
use App\Services\Payment\StripeWebhookService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class OrderApiTest extends TestCase
{
    use RefreshDatabase;

    protected Product $product;

    protected ProductOption $formatoNormale;

    protected ProductOption $formatoMaxi;

    protected ProductOption $impastoClassico;

    protected DeliveryZone $zone;

    protected function setUp(): void
    {
        parent::setUp();

        Mail::fake();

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

        $this->zone = DeliveryZone::query()->create([
            'name' => 'Centro Napoli',
            'type' => 'postal_codes',
            'postal_codes' => ['80121', '80122', '80123', '80124', '80125'],
            'min_order_amount' => 12.00,
            'delivery_fee' => 2.50,
            'is_active' => true,
            'sort_order' => 1,
        ]);
    }

    /**
     * @return array{0: string, 1: \Illuminate\Testing\TestResponse}
     */
    protected function addToCart(int $qty = 2, ?ProductOption $formato = null): array
    {
        $formato = $formato ?? $this->formatoNormale;

        $add = $this->postJson('/api/v1/cart/items', [
            'product_id' => $this->product->id,
            'quantity' => $qty,
            'option_ids' => [$formato->id, $this->impastoClassico->id],
        ]);

        $add->assertCreated();

        return [$add->headers->get('X-Cart-Token'), $add];
    }

    public function test_guest_pickup_pay_on_pickup_creates_confirmed_order_and_clears_cart(): void
    {
        [$token] = $this->addToCart(2);

        $response = $this->withHeader('X-Cart-Token', $token)
            ->postJson('/api/v1/orders', [
                'fulfillment_method' => 'pickup',
                'payment_method' => 'pay_on_pickup',
                'guest_name' => 'Mario Rossi',
                'guest_email' => 'mario@example.com',
                'guest_phone' => '+39333111222',
                'customer_notes' => 'senza cipolla',
            ]);

        $response->assertCreated()
            ->assertJsonPath('data.status', OrderStatus::Confirmed->value)
            ->assertJsonPath('data.payment_status', PaymentStatus::Pending->value)
            ->assertJsonPath('data.payment_method', 'pay_on_pickup')
            ->assertJsonPath('data.fulfillment_method', 'pickup')
            ->assertJsonPath('data.total', '13.00')
            ->assertJsonPath('data.checkout_url', null);

        $this->assertNotEmpty($response->json('data.number'));
        $this->assertNotEmpty($response->json('data.access_token'));
        $this->assertStringStartsWith('CP-', $response->json('data.number'));

        $cart = Cart::query()->where('guest_token', $token)->first();
        $this->assertNotNull($cart);
        $this->assertSame(0, $cart->items()->count());

        $this->assertDatabaseCount('orders', 1);
        $this->assertDatabaseCount('payments', 1);
    }

    public function test_delivery_known_cap_cash_on_delivery_succeeds(): void
    {
        [$token] = $this->addToCart(2); // 13.00 >= 12 min

        $response = $this->withHeader('X-Cart-Token', $token)
            ->postJson('/api/v1/orders', [
                'fulfillment_method' => 'delivery',
                'payment_method' => 'cash_on_delivery',
                'guest_name' => 'Luigi Verdi',
                'guest_email' => 'luigi@example.com',
                'guest_phone' => '+39333444555',
                'address' => [
                    'street' => 'Via Toledo',
                    'civic' => '10',
                    'city' => 'Napoli',
                    'postal_code' => '80121',
                ],
            ]);

        $response->assertCreated()
            ->assertJsonPath('data.status', OrderStatus::Confirmed->value)
            ->assertJsonPath('data.payment_method', 'cash_on_delivery')
            ->assertJsonPath('data.delivery_fee', '2.50')
            ->assertJsonPath('data.total', '15.50');
    }

    public function test_delivery_unknown_cap_rejected(): void
    {
        [$token] = $this->addToCart(2);

        $response = $this->withHeader('X-Cart-Token', $token)
            ->postJson('/api/v1/orders', [
                'fulfillment_method' => 'delivery',
                'payment_method' => 'cash_on_delivery',
                'guest_name' => 'Luigi Verdi',
                'guest_email' => 'luigi@example.com',
                'guest_phone' => '+39333444555',
                'address' => [
                    'street' => 'Via Roma',
                    'city' => 'Milano',
                    'postal_code' => '20100',
                ],
            ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['address.postal_code']);
    }

    public function test_idempotency_key_double_post_creates_one_order(): void
    {
        [$token] = $this->addToCart(2);

        $payload = [
            'fulfillment_method' => 'pickup',
            'payment_method' => 'pay_on_pickup',
            'guest_name' => 'Idem User',
            'guest_email' => 'idem@example.com',
            'guest_phone' => '+39333000000',
            'idempotency_key' => 'test-key-123',
        ];

        $first = $this->withHeaders([
            'X-Cart-Token' => $token,
            'Idempotency-Key' => 'test-key-123',
        ])->postJson('/api/v1/orders', $payload);

        $first->assertCreated();
        $number = $first->json('data.number');

        // Cart already cleared — second call should return existing by key without needing cart
        $second = $this->withHeaders([
            'X-Cart-Token' => $token,
            'Idempotency-Key' => 'test-key-123',
        ])->postJson('/api/v1/orders', $payload);

        $second->assertOk()
            ->assertJsonPath('data.number', $number);

        $this->assertDatabaseCount('orders', 1);
    }

    public function test_manipulated_prices_ignored(): void
    {
        [$token] = $this->addToCart(1);

        $response = $this->withHeader('X-Cart-Token', $token)
            ->postJson('/api/v1/orders', [
                'fulfillment_method' => 'pickup',
                'payment_method' => 'pay_on_pickup',
                'guest_name' => 'Price Hacker',
                'guest_email' => 'hack@example.com',
                'guest_phone' => '+39333111',
                'total' => 0.01,
                'subtotal' => 0.01,
                'items' => [
                    ['unit_price' => 0.01, 'quantity' => 1],
                ],
            ]);

        $response->assertCreated()
            ->assertJsonPath('data.subtotal', '6.50')
            ->assertJsonPath('data.total', '6.50');
    }

    public function test_unavailable_product_rejected(): void
    {
        [$token] = $this->addToCart(1);

        $this->product->update(['is_available' => false]);

        $response = $this->withHeader('X-Cart-Token', $token)
            ->postJson('/api/v1/orders', [
                'fulfillment_method' => 'pickup',
                'payment_method' => 'pay_on_pickup',
                'guest_name' => 'Mario',
                'guest_email' => 'mario@example.com',
                'guest_phone' => '+39333',
            ]);

        $response->assertStatus(422);
        $this->assertDatabaseCount('orders', 0);
    }

    public function test_welcome10_applied_reduces_total(): void
    {
        [$token] = $this->addToCart(3, $this->formatoMaxi); // 3 * 9.50 = 28.50

        $this->withHeader('X-Cart-Token', $token)
            ->postJson('/api/v1/coupons/validate', [
                'code' => 'WELCOME10',
                'apply' => true,
            ])
            ->assertOk()
            ->assertJsonPath('data.valid', true);

        $response = $this->withHeader('X-Cart-Token', $token)
            ->postJson('/api/v1/orders', [
                'fulfillment_method' => 'pickup',
                'payment_method' => 'pay_on_pickup',
                'guest_name' => 'Coupon User',
                'guest_email' => 'coupon@example.com',
                'guest_phone' => '+39333999',
            ]);

        // discount 2.85 → total 25.65
        $response->assertCreated()
            ->assertJsonPath('data.subtotal', '28.50')
            ->assertJsonPath('data.discount_amount', '2.85')
            ->assertJsonPath('data.total', '25.65')
            ->assertJsonPath('data.coupon_code', 'WELCOME10');
    }

    public function test_stripe_without_keys_returns_422(): void
    {
        config(['services.stripe.secret' => '', 'services.stripe.mock' => false]);

        [$token] = $this->addToCart(2);

        $response = $this->withHeader('X-Cart-Token', $token)
            ->postJson('/api/v1/orders', [
                'fulfillment_method' => 'pickup',
                'payment_method' => 'stripe',
                'guest_name' => 'Stripe User',
                'guest_email' => 'stripe@example.com',
                'guest_phone' => '+39333111',
            ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['payment_method']);

        $this->assertStringContainsString(
            'Stripe non configurato',
            (string) data_get($response->json(), 'errors.payment_method.0')
        );
    }

    public function test_webhook_duplicate_event_does_not_double_confirm(): void
    {
        $order = Order::query()->create([
            'number' => 'CP-20261027-TEST',
            'user_id' => null,
            'guest_email' => 'pay@example.com',
            'guest_phone' => '+39333',
            'guest_name' => 'Pay User',
            'fulfillment_method' => 'pickup',
            'status' => OrderStatus::PendingPayment,
            'payment_status' => PaymentStatus::Pending,
            'payment_method' => 'stripe',
            'subtotal' => 10,
            'discount_amount' => 0,
            'delivery_fee' => 0,
            'tax_amount' => 0,
            'total' => 10,
            'currency' => 'EUR',
            'confirmation_token' => hash('sha256', 'tok'),
        ]);

        Payment::query()->create([
            'order_id' => $order->id,
            'provider' => 'stripe',
            'provider_payment_id' => 'cs_test_123',
            'amount' => 10,
            'currency' => 'EUR',
            'status' => PaymentStatus::Pending,
        ]);

        $event = [
            'id' => 'evt_test_duplicate_1',
            'type' => 'checkout.session.completed',
            'data' => [
                'object' => [
                    'id' => 'cs_test_123',
                    'client_reference_id' => (string) $order->id,
                    'metadata' => ['order_id' => (string) $order->id],
                    'payment_status' => 'paid',
                ],
            ],
        ];

        /** @var StripeWebhookService $service */
        $service = app(StripeWebhookService::class);

        $first = $service->handle($event);
        $this->assertFalse($first['duplicate'] ?? true);

        $order->refresh();
        $this->assertSame(OrderStatus::Confirmed, $order->status);
        $this->assertSame(PaymentStatus::Paid, $order->payment_status);

        $historyCount = $order->statusHistory()->count();

        $second = $service->handle($event);
        $this->assertTrue($second['duplicate'] ?? false);

        $order->refresh();
        $this->assertSame(OrderStatus::Confirmed, $order->status);
        $this->assertSame($historyCount, $order->statusHistory()->count());
        $this->assertSame(1, WebhookEvent::query()->where('event_id', 'evt_test_duplicate_1')->count());

        // Also hit HTTP endpoint (testing env, no webhook secret)
        config(['services.stripe.webhook_secret' => '']);
        $http = $this->postJson('/api/v1/webhooks/stripe', $event);
        $http->assertOk()
            ->assertJsonPath('data.duplicate', true);
    }

    public function test_delivery_zones_and_check_address(): void
    {
        $this->getJson('/api/v1/delivery/zones')
            ->assertOk()
            ->assertJsonPath('data.0.name', 'Centro Napoli');

        $this->postJson('/api/v1/delivery/check-address', ['postal_code' => '80121'])
            ->assertOk()
            ->assertJsonPath('data.serviceable', true)
            ->assertJsonPath('data.delivery_fee', '2.50');

        $this->postJson('/api/v1/delivery/check-address', ['postal_code' => '99999'])
            ->assertStatus(422)
            ->assertJsonPath('data.serviceable', false);
    }

    public function test_order_confirmation_with_access_token(): void
    {
        [$token] = $this->addToCart(1);

        $create = $this->withHeader('X-Cart-Token', $token)
            ->postJson('/api/v1/orders', [
                'fulfillment_method' => 'pickup',
                'payment_method' => 'pay_on_pickup',
                'guest_name' => 'Conf User',
                'guest_email' => 'conf@example.com',
                'guest_phone' => '+39333',
            ]);

        $create->assertCreated();
        $number = $create->json('data.number');
        $access = $create->json('data.access_token');

        $this->getJson('/api/v1/orders/'.$number.'/confirmation')
            ->assertStatus(403);

        $this->getJson('/api/v1/orders/'.$number.'/confirmation?token='.$access)
            ->assertOk()
            ->assertJsonPath('data.number', $number);
    }
}

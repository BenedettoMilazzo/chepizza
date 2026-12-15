<?php

use App\Http\Controllers\Api\V1\Admin\CatalogLookupController;
use App\Http\Controllers\Api\V1\Admin\CategoryAdminController;
use App\Http\Controllers\Api\V1\Admin\CouponAdminController;
use App\Http\Controllers\Api\V1\Admin\CustomerAdminController;
use App\Http\Controllers\Api\V1\Admin\DashboardController;
use App\Http\Controllers\Api\V1\Admin\DeliveryZoneAdminController;
use App\Http\Controllers\Api\V1\Admin\ElencomenuAdminController;
use App\Http\Controllers\Api\V1\Admin\GalleryAdminController;
use App\Http\Controllers\Api\V1\Admin\HomeTemplateAdminController;
use App\Http\Controllers\Api\V1\Admin\OpenAiAdminController;
use App\Http\Controllers\Api\V1\Admin\OrderAdminController;
use App\Http\Controllers\Api\V1\Admin\ProductAdminController;
use App\Http\Controllers\Api\V1\Admin\QrTablesAdminController;
use App\Http\Controllers\Api\V1\Admin\ReservationAdminController;
use App\Http\Controllers\Api\V1\Admin\SettingsAdminController;
use App\Http\Controllers\Api\V1\Admin\StatsAdminController;
use App\Http\Controllers\Api\V1\Admin\SupplementAdminController;
use App\Http\Controllers\Api\V1\Admin\UserAdminController;
use App\Http\Controllers\Api\V1\Auth\AuthController;
use App\Http\Controllers\Api\V1\CartController;
use App\Http\Controllers\Api\V1\WishlistController;
use App\Http\Controllers\Api\V1\CategoryController;
use App\Http\Controllers\Api\V1\ContactController;
use App\Http\Controllers\Api\V1\CouponController;
use App\Http\Controllers\Api\V1\DeliveryController;
use App\Http\Controllers\Api\V1\GoogleReviewsController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\NewsletterController;
use App\Http\Controllers\Api\V1\OrderController;
use App\Http\Controllers\Api\V1\ProductController;
use App\Http\Controllers\Api\V1\FloorPlanController;
use App\Http\Controllers\Api\V1\ReservationController;
use App\Http\Controllers\Api\V1\RestaurantSettingsController;
use App\Http\Controllers\Api\V1\StatsController;
use App\Http\Controllers\Api\V1\TranslateController;
use App\Http\Controllers\Api\V1\StripeWebhookController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('/health', HealthController::class);

    Route::get('/settings', [RestaurantSettingsController::class, 'show']);

    Route::get('/google/reviews', GoogleReviewsController::class)
        ->middleware('throttle:60,1');

    Route::post('/newsletter/subscribe', [NewsletterController::class, 'subscribe'])
        ->middleware('throttle:20,1');

    Route::post('/contact', [ContactController::class, 'send'])
        ->middleware('throttle:10,1');

    Route::post('/reservations', [ReservationController::class, 'store'])
        ->middleware('throttle:10,1');

    Route::get('/floor-plan', [FloorPlanController::class, 'show'])
        ->middleware('throttle:60,1');

    Route::post('/translate', [TranslateController::class, 'translate'])
        ->middleware('throttle:60,1');

    Route::get('/categories', [CategoryController::class, 'index']);
    Route::get('/products', [ProductController::class, 'index']);
    Route::get('/products/{slug}', [ProductController::class, 'show']);

    Route::prefix('auth')->group(function () {
        Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:auth');
        Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:auth');
        Route::post('/google', [AuthController::class, 'google'])->middleware('throttle:auth');
        Route::post('/logout', [AuthController::class, 'logout'])->middleware('auth:sanctum');
        Route::get('/me', [AuthController::class, 'me'])->middleware('auth:sanctum');
    });

    Route::get('/cart', [CartController::class, 'show']);
    Route::post('/cart/items', [CartController::class, 'addItem']);
    Route::patch('/cart/items/{id}', [CartController::class, 'updateItem']);
    Route::delete('/cart/items/{id}', [CartController::class, 'removeItem']);
    Route::delete('/cart', [CartController::class, 'clear']);
    Route::post('/cart/merge', [CartController::class, 'merge'])->middleware('auth:sanctum');

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/wishlist', [WishlistController::class, 'index']);
        Route::get('/wishlist/ids', [WishlistController::class, 'ids']);
        Route::post('/wishlist/items', [WishlistController::class, 'store']);
        Route::delete('/wishlist/items/{productId}', [WishlistController::class, 'destroyItem']);
        Route::delete('/wishlist', [WishlistController::class, 'clear']);

        Route::get('/stats', StatsController::class)->middleware('throttle:60,1');
    });

    Route::post('/coupons/validate', [CouponController::class, 'validateCode']);

    Route::post('/orders', [OrderController::class, 'store'])->middleware('throttle:orders');
    Route::get('/orders/{number}/confirmation', [OrderController::class, 'confirmation']);

    Route::get('/delivery/zones', [DeliveryController::class, 'zones']);
    Route::post('/delivery/check-address', [DeliveryController::class, 'checkAddress']);
    Route::get('/delivery/availability', [DeliveryController::class, 'availability']);
    Route::get('/delivery/address-autocomplete', [DeliveryController::class, 'addressAutocomplete'])
        ->middleware('throttle:60,1');
    Route::get('/delivery/address-resolve', [DeliveryController::class, 'addressResolve'])
        ->middleware('throttle:60,1');

    Route::post('/webhooks/stripe', StripeWebhookController::class);

    Route::prefix('admin')->middleware(['auth:sanctum'])->group(function () {
        // Tutti i ruoli pannello
        Route::middleware(['role:admin,editor,rider,pizzaiolo,staff'])->group(function () {
            Route::get('/dashboard', DashboardController::class);
            Route::get('/stats', StatsAdminController::class);

            Route::get('/orders', [OrderAdminController::class, 'index']);
            Route::get('/orders/queue', [OrderAdminController::class, 'queue']);
            Route::get('/orders/{id}', [OrderAdminController::class, 'show']);
            Route::patch('/orders/{id}/status', [OrderAdminController::class, 'updateStatus']);
        });

        // Eliminazione / import ordini: solo admin
        Route::middleware(['role:admin'])->group(function () {
            Route::delete('/orders/{id}', [OrderAdminController::class, 'destroy']);
            Route::post('/orders/bulk-delete', [OrderAdminController::class, 'bulkDestroy']);
            Route::post('/orders/import', [OrderAdminController::class, 'import']);
        });

        // Catalogo + clienti + gallery: admin ed editor
        Route::middleware(['role:admin,editor,staff'])->group(function () {
            Route::post('/openai/generate-html', [OpenAiAdminController::class, 'generateHtml']);

            Route::get('/categories', [CategoryAdminController::class, 'index']);
            Route::post('/categories', [CategoryAdminController::class, 'store']);
            Route::get('/categories/{id}', [CategoryAdminController::class, 'show']);
            Route::match(['put', 'patch'], '/categories/{id}', [CategoryAdminController::class, 'update']);
            Route::delete('/categories/{id}', [CategoryAdminController::class, 'destroy']);
            Route::post('/categories/bulk-delete', [CategoryAdminController::class, 'bulkDestroy']);

            Route::get('/products', [ProductAdminController::class, 'index']);
            Route::post('/products', [ProductAdminController::class, 'store']);
            Route::get('/products/{id}', [ProductAdminController::class, 'show']);
            Route::match(['put', 'patch'], '/products/{id}', [ProductAdminController::class, 'update']);
            Route::delete('/products/{id}', [ProductAdminController::class, 'destroy']);
            Route::post('/products/bulk-delete', [ProductAdminController::class, 'bulkDestroy']);
            Route::post('/products/bulk-discount', [ProductAdminController::class, 'bulkDiscount']);
            Route::post('/products/{id}/images', [ProductAdminController::class, 'storeImage']);
            Route::delete('/products/{id}/images/{imageId}', [ProductAdminController::class, 'destroyImage']);
            Route::post('/products/{id}/images/{imageId}/primary', [ProductAdminController::class, 'setPrimaryImage']);

            Route::get('/customers', [CustomerAdminController::class, 'index']);
            Route::get('/customers/{id}', [CustomerAdminController::class, 'show']);
            Route::match(['put', 'patch'], '/customers/{id}', [CustomerAdminController::class, 'update']);

            Route::get('/gallery', [GalleryAdminController::class, 'index']);
            Route::post('/gallery', [GalleryAdminController::class, 'store']);
            Route::match(['put', 'patch'], '/gallery/{id}', [GalleryAdminController::class, 'update']);
            Route::delete('/gallery/{id}', [GalleryAdminController::class, 'destroy']);
            Route::post('/gallery/bulk-delete', [GalleryAdminController::class, 'bulkDestroy']);

            Route::get('/home-template', [HomeTemplateAdminController::class, 'show']);
            Route::put('/home-template', [HomeTemplateAdminController::class, 'update']);
            Route::post('/home-template/upload', [HomeTemplateAdminController::class, 'upload']);
            Route::post('/home-template/reset', [HomeTemplateAdminController::class, 'reset']);

            Route::get('/supplements', [SupplementAdminController::class, 'index']);
            Route::post('/supplements', [SupplementAdminController::class, 'store']);
            Route::get('/supplements/{id}', [SupplementAdminController::class, 'show']);
            Route::match(['put', 'patch'], '/supplements/{id}', [SupplementAdminController::class, 'update']);
            Route::delete('/supplements/{id}', [SupplementAdminController::class, 'destroy']);
            Route::post('/supplements/bulk-delete', [SupplementAdminController::class, 'bulkDestroy']);

            Route::get('/ingredients', [CatalogLookupController::class, 'ingredients']);
            Route::get('/allergens', [CatalogLookupController::class, 'allergens']);

            Route::get('/qr-tables', [QrTablesAdminController::class, 'show']);
            Route::put('/qr-tables/sync', [QrTablesAdminController::class, 'syncTables']);
            Route::post('/qr-tables/floor-plan', [QrTablesAdminController::class, 'uploadFloorPlan']);
            Route::delete('/qr-tables/floor-plan', [QrTablesAdminController::class, 'deleteFloorPlan']);
            Route::get('/qr-tables/menu/download', [QrTablesAdminController::class, 'downloadMenuQr']);
            Route::post('/qr-tables/tables', [QrTablesAdminController::class, 'placeTable']);
            Route::patch('/qr-tables/tables/{id}', [QrTablesAdminController::class, 'updateTable']);
            Route::delete('/qr-tables/tables/{id}', [QrTablesAdminController::class, 'deactivateTable']);
            Route::get('/qr-tables/tables/{number}/download', [QrTablesAdminController::class, 'downloadTableQr']);
            Route::get('/qr-tables/download-zip', [QrTablesAdminController::class, 'downloadTablesZip']);

            Route::get('/reservations', [ReservationAdminController::class, 'index']);
            Route::patch('/reservations/{id}', [ReservationAdminController::class, 'update']);
            Route::delete('/reservations/{id}', [ReservationAdminController::class, 'destroy']);
        });

        // Solo admin
        Route::middleware(['role:admin'])->group(function () {
            Route::get('/users', [UserAdminController::class, 'index']);
            Route::post('/users', [UserAdminController::class, 'store']);
            Route::get('/users/{id}', [UserAdminController::class, 'show']);
            Route::match(['put', 'patch'], '/users/{id}', [UserAdminController::class, 'update']);
            Route::delete('/users/{id}', [UserAdminController::class, 'destroy']);
            Route::post('/users/bulk-delete', [UserAdminController::class, 'bulkDestroy']);

            Route::get('/coupons', [CouponAdminController::class, 'index']);
            Route::post('/coupons', [CouponAdminController::class, 'store']);
            Route::get('/coupons/{id}', [CouponAdminController::class, 'show']);
            Route::match(['put', 'patch'], '/coupons/{id}', [CouponAdminController::class, 'update']);
            Route::delete('/coupons/{id}', [CouponAdminController::class, 'destroy']);
            Route::post('/coupons/bulk-delete', [CouponAdminController::class, 'bulkDestroy']);

            Route::get('/delivery-zones', [DeliveryZoneAdminController::class, 'index']);
            Route::post('/delivery-zones', [DeliveryZoneAdminController::class, 'store']);
            Route::get('/delivery-zones/{id}', [DeliveryZoneAdminController::class, 'show']);
            Route::match(['put', 'patch'], '/delivery-zones/{id}', [DeliveryZoneAdminController::class, 'update']);
            Route::delete('/delivery-zones/{id}', [DeliveryZoneAdminController::class, 'destroy']);
            Route::post('/delivery-zones/bulk-delete', [DeliveryZoneAdminController::class, 'bulkDestroy']);

            Route::get('/settings', [SettingsAdminController::class, 'show']);
            Route::put('/settings', [SettingsAdminController::class, 'update']);
            Route::post('/settings/branding/{slot}', [SettingsAdminController::class, 'uploadBranding']);
            Route::post('/settings/seo/generate', [SettingsAdminController::class, 'generateSeoFiles']);

            Route::get('/elencomenu', [ElencomenuAdminController::class, 'show']);
            Route::post('/elencomenu/sync', [ElencomenuAdminController::class, 'sync']);
        });
    });
});

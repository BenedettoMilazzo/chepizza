<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Cart\AddCartItemRequest;
use App\Http\Requests\Cart\UpdateCartItemRequest;
use App\Http\Traits\ApiResponse;
use App\Services\Cart\CartService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CartController extends Controller
{
    use ApiResponse;

    public function __construct(protected CartService $carts)
    {
    }

    public function show(Request $request): JsonResponse
    {
        $cart = $this->resolve($request);
        $payload = $this->carts->recalculate($cart);

        return $this->cartResponse($payload, 'Carrello recuperato.');
    }

    public function addItem(AddCartItemRequest $request): JsonResponse
    {
        $cart = $this->resolve($request);

        $this->carts->addItem(
            $cart,
            (int) $request->validated('product_id'),
            (int) $request->validated('quantity'),
            $request->validated('notes'),
            $request->validated('option_ids', []) ?? []
        );

        $payload = $this->carts->recalculate($cart->fresh());

        return $this->cartResponse($payload, 'Prodotto aggiunto al carrello.', 201);
    }

    public function updateItem(UpdateCartItemRequest $request, int $id): JsonResponse
    {
        $cart = $this->resolve($request);

        $this->carts->updateItem($cart, $id, $request->validated());

        $payload = $this->carts->recalculate($cart->fresh());

        return $this->cartResponse($payload, 'Voce aggiornata.');
    }

    public function removeItem(Request $request, int $id): JsonResponse
    {
        $cart = $this->resolve($request);

        $this->carts->removeItem($cart, $id);

        $payload = $this->carts->recalculate($cart->fresh());

        return $this->cartResponse($payload, 'Voce rimossa.');
    }

    public function clear(Request $request): JsonResponse
    {
        $cart = $this->resolve($request);

        $this->carts->clear($cart);

        $payload = $this->carts->recalculate($cart->fresh());

        return $this->cartResponse($payload, 'Carrello svuotato.');
    }

    public function merge(Request $request): JsonResponse
    {
        $user = $request->user();
        $guestToken = $request->header('X-Cart-Token');

        $cart = $this->carts->resolveCart($user, $guestToken);
        $payload = $this->carts->recalculate($cart);

        return $this->cartResponse($payload, 'Carrello unificato.');
    }

    protected function resolve(Request $request)
    {
        $user = $request->user('sanctum');
        $guestToken = $request->header('X-Cart-Token');

        return $this->carts->resolveCart($user, $guestToken);
    }

    protected function cartResponse(array $payload, ?string $message = null, int $status = 200): JsonResponse
    {
        $response = $this->success($payload, $message, $status);

        $token = $this->carts->getIssuedGuestToken() ?? ($payload['guest_token'] ?? null);
        if ($token) {
            $response->headers->set('X-Cart-Token', $token);
        }

        return $response;
    }
}

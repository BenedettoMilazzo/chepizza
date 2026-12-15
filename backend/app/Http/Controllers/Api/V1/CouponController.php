<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Cart\ValidateCouponRequest;
use App\Http\Traits\ApiResponse;
use App\Services\Cart\CartService;
use Illuminate\Http\JsonResponse;

class CouponController extends Controller
{
    use ApiResponse;

    public function __construct(protected CartService $carts)
    {
    }

    public function validateCode(ValidateCouponRequest $request): JsonResponse
    {
        $user = $request->user('sanctum');
        $guestToken = $request->header('X-Cart-Token');
        $cart = $this->carts->resolveCart($user, $guestToken);

        $result = $this->carts->validateCoupon(
            $cart,
            $request->validated('code'),
            (bool) $request->boolean('apply')
        );

        $response = $result['valid']
            ? $this->success($result, $result['message'])
            : $this->error($result['message'], ['code' => [$result['message']]], 422, $result);

        if ($issued = $this->carts->getIssuedGuestToken()) {
            $response->headers->set('X-Cart-Token', $issued);
        } elseif ($cart->guest_token) {
            $response->headers->set('X-Cart-Token', $cart->guest_token);
        }

        return $response;
    }
}

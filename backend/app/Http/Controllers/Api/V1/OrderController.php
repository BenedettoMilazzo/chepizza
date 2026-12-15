<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Order\CreateOrderRequest;
use App\Http\Resources\OrderResource;
use App\Http\Traits\ApiResponse;
use App\Services\Order\OrderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OrderController extends Controller
{
    use ApiResponse;

    public function __construct(protected OrderService $orders)
    {
    }

    public function store(CreateOrderRequest $request): JsonResponse
    {
        $user = $request->user('sanctum');
        $guestToken = $request->header('X-Cart-Token');
        $idempotencyKey = $request->header('Idempotency-Key') ?: $request->input('idempotency_key');

        $result = $this->orders->createFromCart(
            $user,
            $guestToken,
            $request->validated(),
            is_string($idempotencyKey) ? $idempotencyKey : null
        );

        $data = (new OrderResource($result['order']))->resolve();
        $data['checkout_url'] = $result['checkout_url'];
        $data['access_token'] = $result['access_token'];

        $status = ! empty($result['idempotent']) ? 200 : 201;

        return $this->success($data, ! empty($result['idempotent']) ? 'Ordine già creato (idempotente).' : 'Ordine creato.', $status);
    }

    public function confirmation(Request $request, string $number): JsonResponse
    {
        $user = $request->user('sanctum');
        $token = $request->query('token');

        $order = $this->orders->findForConfirmation($number, $user, is_string($token) ? $token : null);

        return $this->success(new OrderResource($order), 'Conferma ordine.');
    }
}

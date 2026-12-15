<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Wishlist\AddWishlistItemRequest;
use App\Http\Traits\ApiResponse;
use App\Models\User;
use App\Services\Wishlist\WishlistService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WishlistController extends Controller
{
    use ApiResponse;

    public function __construct(protected WishlistService $wishlist)
    {
    }

    public function index(Request $request): JsonResponse
    {
        $user = $this->user($request);
        $payload = $this->wishlist->list($user);

        return $this->success($payload, 'Wishlist recuperata.');
    }

    public function ids(Request $request): JsonResponse
    {
        $user = $this->user($request);

        return $this->success([
            'ids' => $this->wishlist->ids($user),
        ]);
    }

    public function store(AddWishlistItemRequest $request): JsonResponse
    {
        $user = $this->user($request);
        $payload = $this->wishlist->add($user, (int) $request->validated('product_id'));

        return $this->success($payload, 'Prodotto aggiunto ai preferiti.', 201);
    }

    public function destroyItem(Request $request, int $productId): JsonResponse
    {
        $user = $this->user($request);
        $payload = $this->wishlist->remove($user, $productId);

        return $this->success($payload, 'Prodotto rimosso dai preferiti.');
    }

    public function clear(Request $request): JsonResponse
    {
        $user = $this->user($request);
        $payload = $this->wishlist->clear($user);

        return $this->success($payload, 'Preferiti svuotati.');
    }

    protected function user(Request $request): User
    {
        /** @var User $user */
        $user = $request->user();

        return $user;
    }
}

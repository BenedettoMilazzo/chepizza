<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Traits\ApiResponse;
use App\Services\Google\GoogleReviewsService;
use Illuminate\Http\JsonResponse;

class GoogleReviewsController extends Controller
{
    use ApiResponse;

    public function __invoke(GoogleReviewsService $reviews): JsonResponse
    {
        $payload = $reviews->fetch();

        return $this->success($payload);
    }
}

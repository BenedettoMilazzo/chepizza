<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Traits\ApiResponse;
use App\Services\Stats\StatsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StatsAdminController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly StatsService $stats)
    {
    }

    public function __invoke(Request $request): JsonResponse
    {
        /** @var \App\Models\User $user */
        $user = $request->user();
        $range = $this->stats->resolveRange(
            $request->input('from'),
            $request->input('to')
        );

        return $this->success($this->stats->forUser($user, $range['from'], $range['to']));
    }
}

<?php

namespace App\Http\Traits;

use Illuminate\Http\JsonResponse;

trait ApiResponse
{
    protected function success(
        mixed $data = null,
        ?string $message = null,
        int $status = 200,
        mixed $meta = null
    ): JsonResponse {
        return response()->json([
            'data' => $data,
            'meta' => $meta,
            'message' => $message,
            'errors' => null,
        ], $status);
    }

    protected function error(
        ?string $message = null,
        mixed $errors = null,
        int $status = 400,
        mixed $data = null,
        mixed $meta = null
    ): JsonResponse {
        return response()->json([
            'data' => $data,
            'meta' => $meta,
            'message' => $message,
            'errors' => $errors,
        ], $status);
    }
}

<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Traits\ApiResponse;
use App\Models\Allergen;
use App\Models\Ingredient;
use Illuminate\Http\JsonResponse;

class CatalogLookupController extends Controller
{
    use ApiResponse;

    public function ingredients(): JsonResponse
    {
        $items = Ingredient::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'is_active']);

        return $this->success($items);
    }

    public function allergens(): JsonResponse
    {
        $items = Allergen::query()
            ->orderBy('code')
            ->get(['id', 'name', 'code']);

        return $this->success($items);
    }
}

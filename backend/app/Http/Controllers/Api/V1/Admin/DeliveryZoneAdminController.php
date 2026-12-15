<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Traits\ApiResponse;
use App\Models\DeliveryZone;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DeliveryZoneAdminController extends Controller
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        $query = DeliveryZone::query()->orderBy('sort_order')->orderBy('name');

        if ($request->has('is_active')) {
            $query->where('is_active', $request->boolean('is_active'));
        }

        $zones = $query->get();

        return $this->success($zones);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validateZone($request);
        $zone = DeliveryZone::query()->create($data);

        return $this->success($zone, 'Zona creata.', 201);
    }

    public function show(int $id): JsonResponse
    {
        $zone = DeliveryZone::query()->findOrFail($id);

        return $this->success($zone);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $zone = DeliveryZone::query()->findOrFail($id);
        $data = $this->validateZone($request, true);
        $zone->update($data);

        return $this->success($zone->fresh(), 'Zona aggiornata.');
    }

    public function destroy(int $id): JsonResponse
    {
        $zone = DeliveryZone::query()->findOrFail($id);
        $zone->delete();

        return $this->success(null, 'Zona eliminata.');
    }

    public function bulkDestroy(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer'],
        ]);

        $deleted = DeliveryZone::query()->whereIn('id', $data['ids'])->delete();

        return $this->success(['deleted' => $deleted], "Eliminate {$deleted} zone.");
    }

    /**
     * @return array<string, mixed>
     */
    protected function validateZone(Request $request, bool $partial = false): array
    {
        $req = $partial ? 'sometimes' : 'required';

        return $request->validate([
            'name' => [$req, 'string', 'max:255'],
            'type' => [$req, 'string', 'max:50'],
            'postal_codes' => ['nullable', 'array'],
            'postal_codes.*' => ['string', 'max:20'],
            'min_order_amount' => ['nullable', 'numeric', 'min:0'],
            'delivery_fee' => [$req, 'numeric', 'min:0'],
            'is_active' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);
    }
}

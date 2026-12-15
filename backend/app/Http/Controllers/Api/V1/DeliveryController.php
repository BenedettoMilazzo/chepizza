<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Delivery\CheckAddressRequest;
use App\Http\Traits\ApiResponse;
use App\Services\Delivery\DeliveryService;
use App\Services\Geocoding\AddressAutocompleteService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DeliveryController extends Controller
{
    use ApiResponse;

    public function __construct(
        protected DeliveryService $delivery,
        protected AddressAutocompleteService $autocomplete
    ) {
    }

    public function zones(): JsonResponse
    {
        return $this->success($this->delivery->listActiveZones(), 'Zone di consegna.');
    }

    public function checkAddress(CheckAddressRequest $request): JsonResponse
    {
        $result = $this->delivery->checkAddress($request->validated('postal_code'));

        if (! $result['serviceable']) {
            return $this->error($result['message'], ['postal_code' => [$result['message']]], 422, $result);
        }

        return $this->success($result, 'Indirizzo coperto.');
    }

    public function availability(Request $request): JsonResponse
    {
        $date = $request->query('date');
        $method = $request->query('method');

        $payload = $this->delivery->availability(
            is_string($date) ? $date : null,
            is_string($method) ? $method : null
        );

        return $this->success($payload, 'Disponibilità.');
    }

    public function addressAutocomplete(Request $request): JsonResponse
    {
        $data = $request->validate([
            'q' => ['required', 'string', 'min:3', 'max:200'],
            'limit' => ['sometimes', 'integer', 'min:1', 'max:10'],
        ]);

        $result = $this->autocomplete->suggest(
            $data['q'],
            (int) ($data['limit'] ?? 6)
        );

        return $this->success($result, 'Suggerimenti indirizzo.');
    }

    public function addressResolve(Request $request): JsonResponse
    {
        $data = $request->validate([
            'provider' => ['required', 'string', 'in:google,osm'],
            // Places API (New) place IDs can exceed 255 chars.
            'id' => ['required', 'string', 'max:2048'],
        ]);

        $resolved = $this->autocomplete->resolve($data['provider'], $data['id']);
        if (! $resolved) {
            return $this->error('Indirizzo non trovato.', null, 404);
        }

        return $this->success($resolved, 'Indirizzo risolto.');
    }
}

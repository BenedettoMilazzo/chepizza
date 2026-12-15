<?php

namespace App\Services\Geocoding;

use App\Models\RestaurantSetting;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class AddressAutocompleteService
{
    /**
     * @return array{provider: string, suggestions: list<array<string, mixed>>}
     */
    public function suggest(string $query, int $limit = 6): array
    {
        $query = trim($query);
        if (mb_strlen($query) < 3) {
            return ['provider' => 'none', 'suggestions' => []];
        }

        $limit = max(1, min(10, $limit));
        $google = $this->googleSettings();

        if ($this->googleEnabled($google)) {
            try {
                $suggestions = $this->suggestGoogle($query, $limit, $google);
                if ($suggestions !== []) {
                    return ['provider' => 'google', 'suggestions' => $suggestions];
                }
            } catch (Throwable $e) {
                Log::warning('Google address autocomplete failed, falling back to OSM', [
                    'message' => $e->getMessage(),
                ]);
            }
        }

        try {
            return [
                'provider' => 'osm',
                'suggestions' => $this->suggestNominatim($query, $limit),
            ];
        } catch (Throwable $e) {
            Log::warning('Nominatim address autocomplete failed', [
                'message' => $e->getMessage(),
            ]);

            return ['provider' => 'none', 'suggestions' => []];
        }
    }

    /**
     * Resolve a Google place_id (or return OSM suggestion payload as-is).
     *
     * @return array<string, mixed>|null
     */
    public function resolve(string $provider, string $ref): ?array
    {
        $provider = strtolower(trim($provider));
        $ref = trim($ref);
        if ($ref === '') {
            return null;
        }

        if ($provider === 'google') {
            $google = $this->googleSettings();
            if (! $this->googleEnabled($google)) {
                return null;
            }

            return $this->detailsGoogle($ref, $google);
        }

        if ($provider === 'osm') {
            return $this->detailsNominatim($ref);
        }

        return null;
    }

    /**
     * Places API (New) autocomplete.
     *
     * @param  array<string, mixed>  $google
     * @return list<array<string, mixed>>
     */
    private function suggestGoogle(string $query, int $limit, array $google): array
    {
        $key = (string) ($google['maps_key'] ?? '');
        $language = (string) ($google['maps_language'] ?? 'it');
        $region = strtolower((string) ($google['maps_region'] ?? 'it'));

        // Key may be HTTP-referrer restricted (admin Maps key); send site referer for server proxy.
        $response = Http::timeout(8)
            ->withHeaders($this->googleHttpHeaders([
                'Content-Type' => 'application/json',
                'X-Goog-Api-Key' => $key,
            ]))
            ->post('https://places.googleapis.com/v1/places:autocomplete', [
                'input' => $query,
                'languageCode' => $language,
                'includedRegionCodes' => [$region],
                'includedPrimaryTypes' => ['street_address', 'route', 'premise'],
            ]);

        if (! $response->successful()) {
            // Fallback to legacy Places Autocomplete if New API is unavailable.
            return $this->suggestGoogleLegacy($query, $limit, $google, $response->body());
        }

        $json = $response->json();
        $out = [];
        foreach (array_slice($json['suggestions'] ?? [], 0, $limit) as $row) {
            $prediction = $row['placePrediction'] ?? null;
            if (! is_array($prediction)) {
                continue;
            }
            $placeId = (string) ($prediction['placeId'] ?? '');
            $text = $prediction['text']['text']
                ?? $prediction['structuredFormat']['mainText']['text']
                ?? '';
            $label = is_string($text) ? $text : '';
            if ($placeId === '' || $label === '') {
                continue;
            }
            $out[] = [
                'id' => $placeId,
                'label' => $label,
                'provider' => 'google',
                'needs_resolve' => true,
                'street' => null,
                'street_number' => null,
                'city' => null,
                'province' => null,
                'postal_code' => null,
                'lat' => null,
                'lng' => null,
            ];
        }

        if ($out === []) {
            // Try legacy if New returned empty (or project only has legacy enabled).
            return $this->suggestGoogleLegacy($query, $limit, $google);
        }

        return $out;
    }

    /**
     * Legacy Places Autocomplete (requires Places API legacy enabled).
     *
     * @param  array<string, mixed>  $google
     * @return list<array<string, mixed>>
     */
    private function suggestGoogleLegacy(string $query, int $limit, array $google, ?string $newApiError = null): array
    {
        $key = (string) ($google['maps_key'] ?? '');
        $language = (string) ($google['maps_language'] ?? 'it');
        $region = strtolower((string) ($google['maps_region'] ?? 'it'));

        $response = Http::timeout(6)
            ->withHeaders($this->googleHttpHeaders())
            ->get('https://maps.googleapis.com/maps/api/place/autocomplete/json', [
                'input' => $query,
                'key' => $key,
                'language' => $language,
                'components' => 'country:'.$region,
                'types' => 'address',
            ]);

        if (! $response->successful()) {
            throw new \RuntimeException(
                'Google Places HTTP '.$response->status().($newApiError ? ' (new API: '.$newApiError.')' : '')
            );
        }

        $json = $response->json();
        $status = (string) ($json['status'] ?? '');
        if (! in_array($status, ['OK', 'ZERO_RESULTS'], true)) {
            throw new \RuntimeException(
                'Google Places status '.$status.': '.($json['error_message'] ?? '').($newApiError ? ' | new: '.$newApiError : '')
            );
        }

        $out = [];
        foreach (array_slice($json['predictions'] ?? [], 0, $limit) as $row) {
            $placeId = (string) ($row['place_id'] ?? '');
            $description = (string) ($row['description'] ?? '');
            if ($placeId === '' || $description === '') {
                continue;
            }
            $out[] = [
                'id' => $placeId,
                'label' => $description,
                'provider' => 'google',
                'needs_resolve' => true,
                'street' => null,
                'street_number' => null,
                'city' => null,
                'province' => null,
                'postal_code' => null,
                'lat' => null,
                'lng' => null,
            ];
        }

        return $out;
    }

    /**
     * @param  array<string, mixed>  $google
     * @return array<string, mixed>|null
     */
    private function detailsGoogle(string $placeId, array $google): ?array
    {
        $key = (string) ($google['maps_key'] ?? '');
        $language = (string) ($google['maps_language'] ?? 'it');

        // Places API (New) details
        $placeName = str_starts_with($placeId, 'places/') ? $placeId : 'places/'.$placeId;
        $response = Http::timeout(8)
            ->withHeaders($this->googleHttpHeaders([
                'X-Goog-Api-Key' => $key,
                'X-Goog-FieldMask' => 'id,formattedAddress,addressComponents,location',
            ]))
            ->get('https://places.googleapis.com/v1/'.$placeName, [
                'languageCode' => $language,
            ]);

        if ($response->successful()) {
            $result = $response->json();
            $parsed = $this->parseGoogleComponentsNew($result['addressComponents'] ?? []);
            $loc = $result['location'] ?? [];

            return [
                'id' => $placeId,
                'label' => (string) ($result['formattedAddress'] ?? ''),
                'provider' => 'google',
                'needs_resolve' => false,
                'street' => $parsed['street'],
                'street_number' => $parsed['street_number'],
                'city' => $parsed['city'],
                'province' => $parsed['province'],
                'postal_code' => $parsed['postal_code'],
                'lat' => isset($loc['latitude']) ? (float) $loc['latitude'] : null,
                'lng' => isset($loc['longitude']) ? (float) $loc['longitude'] : null,
            ];
        }

        // Legacy Place Details fallback
        $legacy = Http::timeout(6)
            ->withHeaders($this->googleHttpHeaders())
            ->get('https://maps.googleapis.com/maps/api/place/details/json', [
                'place_id' => $placeId,
                'key' => $key,
                'language' => $language,
                'fields' => 'formatted_address,address_component,geometry',
            ]);

        if (! $legacy->successful()) {
            throw new \RuntimeException('Google Place Details HTTP '.$legacy->status());
        }

        $json = $legacy->json();
        if (($json['status'] ?? '') !== 'OK' || empty($json['result'])) {
            return null;
        }

        $result = $json['result'];
        $parsed = $this->parseGoogleComponentsLegacy($result['address_components'] ?? []);
        $loc = $result['geometry']['location'] ?? [];

        return [
            'id' => $placeId,
            'label' => (string) ($result['formatted_address'] ?? ''),
            'provider' => 'google',
            'needs_resolve' => false,
            'street' => $parsed['street'],
            'street_number' => $parsed['street_number'],
            'city' => $parsed['city'],
            'province' => $parsed['province'],
            'postal_code' => $parsed['postal_code'],
            'lat' => isset($loc['lat']) ? (float) $loc['lat'] : null,
            'lng' => isset($loc['lng']) ? (float) $loc['lng'] : null,
        ];
    }

    /**
     * @param  list<array<string, mixed>>  $components
     * @return array{street:?string,street_number:?string,city:?string,province:?string,postal_code:?string}
     */
    private function parseGoogleComponentsNew(array $components): array
    {
        $map = [];
        foreach ($components as $c) {
            foreach ($c['types'] ?? [] as $type) {
                $map[$type] = [
                    'long' => (string) ($c['longText'] ?? ''),
                    'short' => (string) ($c['shortText'] ?? ''),
                ];
            }
        }

        return $this->mapGoogleAddressParts($map);
    }

    /**
     * @param  list<array<string, mixed>>  $components
     * @return array{street:?string,street_number:?string,city:?string,province:?string,postal_code:?string}
     */
    private function parseGoogleComponentsLegacy(array $components): array
    {
        $map = [];
        foreach ($components as $c) {
            foreach ($c['types'] ?? [] as $type) {
                $map[$type] = [
                    'long' => (string) ($c['long_name'] ?? ''),
                    'short' => (string) ($c['short_name'] ?? ''),
                ];
            }
        }

        return $this->mapGoogleAddressParts($map);
    }

    /**
     * @param  array<string, array{long:string,short:string}>  $map
     * @return array{street:?string,street_number:?string,city:?string,province:?string,postal_code:?string}
     */
    private function mapGoogleAddressParts(array $map): array
    {
        $city = $map['locality']['long']
            ?? $map['postal_town']['long']
            ?? $map['administrative_area_level_3']['long']
            ?? $map['sublocality']['long']
            ?? null;

        return [
            'street' => $map['route']['long'] ?? null,
            'street_number' => $map['street_number']['long'] ?? null,
            'city' => $city,
            'province' => $map['administrative_area_level_2']['short']
                ?? $map['administrative_area_level_2']['long']
                ?? null,
            'postal_code' => $map['postal_code']['long'] ?? null,
        ];
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function suggestNominatim(string $query, int $limit): array
    {
        $response = Http::timeout(8)
            ->withHeaders([
                'User-Agent' => 'ChePizza/1.0 (https://www.chepizzact.com; info@chepizzact.it)',
                'Accept-Language' => 'it',
            ])
            ->get('https://nominatim.openstreetmap.org/search', [
                'q' => $query,
                'format' => 'json',
                'addressdetails' => 1,
                'countrycodes' => 'it',
                'limit' => $limit,
            ]);

        if (! $response->successful()) {
            throw new \RuntimeException('Nominatim HTTP '.$response->status());
        }

        $out = [];
        foreach ($response->json() ?? [] as $row) {
            $parsed = $this->parseNominatimAddress(is_array($row['address'] ?? null) ? $row['address'] : []);
            $placeId = (string) ($row['place_id'] ?? '');
            $label = (string) ($row['display_name'] ?? '');
            if ($label === '') {
                continue;
            }
            $out[] = [
                'id' => $placeId !== '' ? $placeId : md5($label),
                'label' => $label,
                'provider' => 'osm',
                'needs_resolve' => false,
                'street' => $parsed['street'],
                'street_number' => $parsed['street_number'],
                'city' => $parsed['city'],
                'province' => $parsed['province'],
                'postal_code' => $parsed['postal_code'],
                'lat' => isset($row['lat']) ? (float) $row['lat'] : null,
                'lng' => isset($row['lon']) ? (float) $row['lon'] : null,
            ];
        }

        return $out;
    }

    /**
     * @return array<string, mixed>|null
     */
    private function detailsNominatim(string $placeId): ?array
    {
        if (! ctype_digit($placeId)) {
            return null;
        }

        $response = Http::timeout(8)
            ->withHeaders([
                'User-Agent' => 'ChePizza/1.0 (https://www.chepizzact.com; info@chepizzact.it)',
                'Accept-Language' => 'it',
            ])
            ->get('https://nominatim.openstreetmap.org/details', [
                'place_id' => $placeId,
                'format' => 'json',
                'addressdetails' => 1,
            ]);

        if (! $response->successful()) {
            return null;
        }

        $json = $response->json();
        if (! is_array($json)) {
            return null;
        }

        $addr = is_array($json['address'] ?? null) ? $json['address'] : [];
        // Nominatim details uses typed keys differently; also try localname
        $flat = [];
        foreach ($addr as $part) {
            if (is_array($part) && isset($part['type'], $part['localname'])) {
                $flat[$part['type']] = $part['localname'];
            }
        }
        $parsed = $this->parseNominatimAddress($flat !== [] ? $flat : $addr);
        $centroid = $json['centroid']['coordinates'] ?? null;

        return [
            'id' => $placeId,
            'label' => (string) ($json['localname'] ?? $json['names']['name'] ?? ''),
            'provider' => 'osm',
            'needs_resolve' => false,
            'street' => $parsed['street'],
            'street_number' => $parsed['street_number'],
            'city' => $parsed['city'],
            'province' => $parsed['province'],
            'postal_code' => $parsed['postal_code'],
            'lat' => is_array($centroid) && isset($centroid[1]) ? (float) $centroid[1] : null,
            'lng' => is_array($centroid) && isset($centroid[0]) ? (float) $centroid[0] : null,
        ];
    }

    /**
     * @param  array<string, mixed>  $address
     * @return array{street:?string,street_number:?string,city:?string,province:?string,postal_code:?string}
     */
    private function parseNominatimAddress(array $address): array
    {
        $city = $address['city']
            ?? $address['town']
            ?? $address['village']
            ?? $address['municipality']
            ?? $address['suburb']
            ?? null;

        $province = $address['province']
            ?? $address['county']
            ?? $address['state_district']
            ?? $address['state']
            ?? null;

        if (is_string($province) && preg_match('/\b([A-Z]{2})\b/', $province, $m)) {
            $province = $m[1];
        } elseif (is_string($province) && str_contains(mb_strtolower($province), 'catania')) {
            $province = 'CT';
        }

        return [
            'street' => isset($address['road']) ? (string) $address['road'] : (isset($address['pedestrian']) ? (string) $address['pedestrian'] : null),
            'street_number' => isset($address['house_number']) ? (string) $address['house_number'] : null,
            'city' => is_string($city) ? $city : null,
            'province' => is_string($province) ? $province : null,
            'postal_code' => isset($address['postcode']) ? (string) $address['postcode'] : null,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function googleSettings(): array
    {
        $value = RestaurantSetting::getValue('google', []);

        return is_array($value) ? $value : [];
    }

    /**
     * @param  array<string, mixed>  $google
     */
    private function googleEnabled(array $google): bool
    {
        $key = trim((string) ($google['maps_key'] ?? ''));
        if ($key === '' || $key === '***') {
            return false;
        }

        if (array_key_exists('places_autocomplete', $google) && ! $google['places_autocomplete']) {
            return false;
        }

        return true;
    }

    /**
     * Headers so HTTP-referrer-restricted Maps keys accept server-side proxy calls.
     *
     * @param  array<string, string>  $extra
     * @return array<string, string>
     */
    private function googleHttpHeaders(array $extra = []): array
    {
        $origin = rtrim((string) config('app.url', 'https://chepizzact.com'), '/');
        if ($origin === '') {
            $origin = 'https://chepizzact.com';
        }

        return array_merge([
            'Referer' => $origin.'/',
            'Origin' => $origin,
            'User-Agent' => 'ChePizza-AddressProxy/1.0',
        ], $extra);
    }
}

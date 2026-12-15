<?php

namespace App\Services\Google;

use App\Models\RestaurantSetting;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class GoogleReviewsService
{
    /**
     * Fetch Google Place reviews (Places API New), cached.
     *
     * @return array{
     *   enabled: bool,
     *   source: string,
     *   place_id: string|null,
     *   name: string|null,
     *   rating: float|null,
     *   user_ratings_total: int|null,
     *   maps_url: string|null,
     *   reviews: list<array<string, mixed>>,
     *   error: string|null
     * }
     */
    public function fetch(): array
    {
        $google = $this->googleSettings();
        $enabled = ($google['reviews_enabled'] ?? true) !== false;
        $placeId = trim((string) ($google['place_id'] ?? ''));
        $key = trim((string) ($google['maps_key'] ?? ''));

        $empty = [
            'enabled' => $enabled,
            'source' => 'google',
            'place_id' => $placeId !== '' ? $placeId : null,
            'name' => null,
            'rating' => null,
            'user_ratings_total' => null,
            'maps_url' => null,
            'reviews' => [],
            'error' => null,
        ];

        if (! $enabled) {
            $empty['error'] = 'disabled';

            return $empty;
        }

        if ($placeId === '') {
            $empty['error'] = 'missing_place_id';

            return $empty;
        }

        if ($key === '' || $key === '***') {
            $empty['error'] = 'missing_maps_key';

            return $empty;
        }

        $cacheMinutes = max(5, (int) ($google['reviews_cache_minutes'] ?? 60));
        $language = trim((string) ($google['reviews_language'] ?? 'it')) ?: 'it';
        $max = max(1, min(5, (int) ($google['reviews_max'] ?? 5)));
        $minRating = (float) ($google['reviews_min_rating'] ?? 0);
        $sort = (string) ($google['reviews_sort'] ?? 'most_relevant');

        $cacheKey = 'google_reviews:'.md5(implode('|', [$placeId, $language, $max, $minRating, $sort]));

        try {
            return Cache::remember($cacheKey, now()->addMinutes($cacheMinutes), function () use (
                $empty,
                $placeId,
                $key,
                $language,
                $max,
                $minRating,
                $sort
            ) {
                return $this->fetchFromGoogle($empty, $placeId, $key, $language, $max, $minRating, $sort);
            });
        } catch (Throwable $e) {
            Log::warning('Google reviews fetch failed', ['message' => $e->getMessage()]);
            $empty['error'] = 'fetch_failed';

            return $empty;
        }
    }

    /**
     * @param  array<string, mixed>  $base
     * @return array<string, mixed>
     */
    private function fetchFromGoogle(
        array $base,
        string $placeId,
        string $key,
        string $language,
        int $max,
        float $minRating,
        string $sort
    ): array {
        $url = 'https://places.googleapis.com/v1/places/'.rawurlencode($placeId)
            .'?languageCode='.rawurlencode($language);

        $response = Http::timeout(12)
            ->withHeaders($this->googleHttpHeaders([
                'X-Goog-Api-Key' => $key,
                'X-Goog-FieldMask' => 'id,displayName,rating,userRatingCount,googleMapsUri,reviews',
            ]))
            ->get($url);

        if (! $response->successful()) {
            $body = $response->json();
            $message = is_array($body)
                ? (string) data_get($body, 'error.message', 'HTTP '.$response->status())
                : 'HTTP '.$response->status();
            Log::warning('Google Places reviews HTTP error', [
                'status' => $response->status(),
                'message' => $message,
            ]);
            $base['error'] = 'http_error';

            return $base;
        }

        $json = $response->json();
        if (! is_array($json)) {
            $base['error'] = 'invalid_response';

            return $base;
        }

        if (isset($json['error'])) {
            $base['error'] = (string) data_get($json, 'error.message', 'api_error');

            return $base;
        }

        $reviewsRaw = $json['reviews'] ?? [];
        if (! is_array($reviewsRaw)) {
            $reviewsRaw = [];
        }

        $mapped = [];
        foreach ($reviewsRaw as $row) {
            if (! is_array($row)) {
                continue;
            }
            $rating = (float) ($row['rating'] ?? 0);
            if ($rating < $minRating) {
                continue;
            }
            $text = trim((string) data_get($row, 'text.text', data_get($row, 'originalText.text', '')));
            $name = trim((string) data_get($row, 'authorAttribution.displayName', 'Utente Google'));
            $photo = trim((string) data_get($row, 'authorAttribution.photoUri', ''));
            $authorUri = trim((string) data_get($row, 'authorAttribution.uri', ''));
            $relative = trim((string) ($row['relativePublishTimeDescription'] ?? ''));
            $publishTime = trim((string) ($row['publishTime'] ?? ''));

            $mapped[] = [
                'name' => $name !== '' ? $name : 'Utente Google',
                'text' => $text,
                'rating' => (int) round($rating),
                'rating_exact' => $rating,
                'photo' => $photo !== '' ? $photo : null,
                'author_url' => $authorUri !== '' ? $authorUri : null,
                'relative_time' => $relative !== '' ? $relative : null,
                'publish_time' => $publishTime !== '' ? $publishTime : null,
            ];
        }

        if ($sort === 'newest') {
            usort($mapped, static function (array $a, array $b): int {
                return strcmp((string) ($b['publish_time'] ?? ''), (string) ($a['publish_time'] ?? ''));
            });
        } elseif ($sort === 'highest') {
            usort($mapped, static function (array $a, array $b): int {
                return ($b['rating_exact'] <=> $a['rating_exact']);
            });
        } elseif ($sort === 'lowest') {
            usort($mapped, static function (array $a, array $b): int {
                return ($a['rating_exact'] <=> $b['rating_exact']);
            });
        }

        $mapped = array_slice(array_values($mapped), 0, $max);

        $base['name'] = data_get($json, 'displayName.text');
        $base['rating'] = isset($json['rating']) ? round((float) $json['rating'], 1) : null;
        $base['user_ratings_total'] = isset($json['userRatingCount']) ? (int) $json['userRatingCount'] : null;
        $base['maps_url'] = isset($json['googleMapsUri']) ? (string) $json['googleMapsUri'] : null;
        $base['reviews'] = $mapped;
        $base['error'] = null;

        return $base;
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
            'User-Agent' => 'ChePizza-ReviewsProxy/1.0',
        ], $extra);
    }
}

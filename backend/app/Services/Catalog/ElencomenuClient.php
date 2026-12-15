<?php

namespace App\Services\Catalog;

use App\Models\Category;
use App\Models\RestaurantSetting;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class ElencomenuClient
{
    public const SOURCE = 'elencomenu';

    /**
     * @return array{enabled: bool, push_enabled: bool, slug: string, base_url: string, api_token: string}
     */
    public function config(): array
    {
        $cfg = RestaurantSetting::getValue('elencomenu', []);
        if (! is_array($cfg)) {
            $cfg = [];
        }

        $baseUrl = rtrim((string) ($cfg['base_url'] ?? 'https://elencomenu.it'), '/');
        if ($baseUrl === '') {
            $baseUrl = 'https://elencomenu.it';
        }

        $token = trim((string) ($cfg['api_token'] ?? ''));
        $enabled = ($cfg['enabled'] ?? true) !== false;
        $pushEnabled = array_key_exists('push_enabled', $cfg)
            ? (bool) $cfg['push_enabled']
            : ($token !== '');

        return [
            'enabled' => $enabled,
            'push_enabled' => $pushEnabled,
            'slug' => trim((string) ($cfg['slug'] ?? 'che-pizza-3')),
            'base_url' => $baseUrl,
            'api_token' => $token,
        ];
    }

    public function isPushActive(): bool
    {
        $cfg = $this->config();

        return $cfg['enabled'] && $cfg['push_enabled'];
    }

    /**
     * @throws RuntimeException when token is missing
     */
    public function requireToken(): string
    {
        $token = $this->config()['api_token'];
        if ($token === '') {
            throw new RuntimeException(
                'API token elencomenu mancante. Impostalo in Impostazioni → ElencoMenu (permessi scrittura).'
            );
        }

        return $token;
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function createDish(array $payload): array
    {
        return $this->requestJson('POST', '/api/my/dishes', $payload);
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function updateDish(int $externalId, array $payload): array
    {
        return $this->requestJson('PUT', '/api/my/dishes/'.$externalId, $payload);
    }

    public function deleteDish(int $externalId): void
    {
        $this->requestJson('DELETE', '/api/my/dishes/'.$externalId);
    }

    /**
     * Resolve elencomenu menu_category_id for a local category.
     */
    public function resolveCategoryExternalId(Category $category): ?int
    {
        if ($category->external_source === self::SOURCE && $category->external_id) {
            return (int) $category->external_id;
        }

        $cfg = $this->config();
        $slug = $cfg['slug'];
        if ($slug === '') {
            return null;
        }

        try {
            $payload = $this->fetchPublicRestaurant($cfg['base_url'], $slug, $cfg['api_token'] !== '' ? $cfg['api_token'] : null);
        } catch (\Throwable) {
            return null;
        }

        $localSlug = strtolower((string) $category->slug);
        $localName = mb_strtolower(trim((string) $category->name));
        foreach ($payload['menu'] ?? [] as $cat) {
            if (! is_array($cat)) {
                continue;
            }
            $remoteSlug = strtolower((string) ($cat['slug'] ?? ''));
            $remoteName = mb_strtolower(trim((string) ($cat['name'] ?? '')));
            if (($localSlug !== '' && $remoteSlug === $localSlug)
                || ($localName !== '' && $remoteName === $localName)) {
                $id = (int) ($cat['id'] ?? 0);
                if ($id > 0) {
                    $category->forceFill([
                        'external_id' => $id,
                        'external_source' => self::SOURCE,
                    ])->save();

                    return $id;
                }
            }
        }

        return null;
    }

    /**
     * Find a remote dish id by slug on the public restaurant menu.
     */
    public function findDishExternalIdBySlug(string $dishSlug): ?int
    {
        $cfg = $this->config();
        $slug = $cfg['slug'];
        if ($slug === '' || $dishSlug === '') {
            return null;
        }

        try {
            $payload = $this->fetchPublicRestaurant($cfg['base_url'], $slug, $cfg['api_token'] !== '' ? $cfg['api_token'] : null);
        } catch (\Throwable) {
            return null;
        }

        $want = strtolower($dishSlug);
        foreach ($payload['menu'] ?? [] as $cat) {
            if (! is_array($cat)) {
                continue;
            }
            foreach ($cat['dishes'] ?? [] as $dish) {
                if (! is_array($dish)) {
                    continue;
                }
                if (strtolower((string) ($dish['slug'] ?? '')) === $want) {
                    $id = (int) ($dish['id'] ?? 0);

                    return $id > 0 ? $id : null;
                }
            }
        }

        return null;
    }

    /**
     * @return array<string, mixed>
     */
    public function fetchPublicRestaurant(string $baseUrl, string $slug, ?string $apiToken = null): array
    {
        $urls = [
            rtrim($baseUrl, '/').'/api/public/restaurants/'.$slug,
            rtrim($baseUrl, '/').'/api/v1/restaurants/'.$slug,
        ];

        $lastError = 'Nessuna risposta da elencomenu.';
        foreach ($urls as $url) {
            try {
                $request = Http::timeout(60)
                    ->acceptJson()
                    ->withHeaders(['User-Agent' => 'ChePizzaElencomenuClient/1.0']);
                if ($apiToken) {
                    $request = $request->withToken($apiToken);
                }
                $response = $request->get($url);
                if (! $response->successful()) {
                    $lastError = 'HTTP '.$response->status().' su '.$url;
                    continue;
                }
                $json = $response->json();
                if (! is_array($json)) {
                    $lastError = 'JSON non valido da '.$url;
                    continue;
                }
                if (isset($json['data']) && is_array($json['data']) && (isset($json['data']['menu']) || isset($json['data']['restaurant']))) {
                    $json = $json['data'];
                }
                if (! isset($json['menu']) || ! is_array($json['menu'])) {
                    $lastError = 'Payload senza menu da '.$url;
                    continue;
                }

                return $json;
            } catch (\Throwable $e) {
                $lastError = $e->getMessage();
            }
        }

        throw new RuntimeException('Impossibile recuperare il menu elencomenu: '.$lastError);
    }

    /**
     * Persist last push status on settings.elencomenu.
     */
    public function recordPushResult(?string $error = null): void
    {
        $cfg = RestaurantSetting::getValue('elencomenu', []);
        if (! is_array($cfg)) {
            $cfg = [];
        }
        $cfg['last_push_at'] = now()->toIso8601String();
        $cfg['last_push_error'] = $error;
        RestaurantSetting::setValue('elencomenu', $cfg);
    }

    /**
     * @param  array<string, mixed>|null  $payload
     * @return array<string, mixed>
     */
    private function requestJson(string $method, string $path, ?array $payload = null): array
    {
        $token = $this->requireToken();
        $cfg = $this->config();
        $url = $cfg['base_url'].$path;

        /** @var PendingRequest $request */
        $request = Http::timeout(60)
            ->acceptJson()
            ->withToken($token)
            ->withHeaders(['User-Agent' => 'ChePizzaElencomenuClient/1.0']);

        $response = match (strtoupper($method)) {
            'POST' => $request->post($url, $payload ?? []),
            'PUT' => $request->put($url, $payload ?? []),
            'PATCH' => $request->patch($url, $payload ?? []),
            'DELETE' => $request->delete($url),
            default => $request->get($url),
        };

        if ($response->status() === 401 || $response->status() === 403) {
            throw new RuntimeException(
                'Autenticazione elencomenu fallita (HTTP '.$response->status().'). Verifica il token API e i permessi di scrittura.'
            );
        }

        if ($response->status() === 404 && strtoupper($method) === 'DELETE') {
            return [];
        }

        if (! $response->successful()) {
            $body = $response->json();
            $msg = is_array($body)
                ? (string) ($body['message'] ?? $body['error'] ?? json_encode($body))
                : trim((string) $response->body());
            if ($msg === '') {
                $msg = 'HTTP '.$response->status();
            }
            throw new RuntimeException('elencomenu '.$method.' '.$path.': '.$msg);
        }

        $json = $response->json();
        if (! is_array($json)) {
            return [];
        }
        if (isset($json['data']) && is_array($json['data'])) {
            return $json['data'];
        }

        return $json;
    }
}

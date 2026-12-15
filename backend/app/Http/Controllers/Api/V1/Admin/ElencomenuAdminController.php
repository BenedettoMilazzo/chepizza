<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Traits\ApiResponse;
use App\Models\RestaurantSetting;
use App\Services\Catalog\ElencomenuCatalogSyncService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;
use Throwable;

class ElencomenuAdminController extends Controller
{
    use ApiResponse;

    public function show(): JsonResponse
    {
        $cfg = RestaurantSetting::getValue('elencomenu', []);
        if (! is_array($cfg)) {
            $cfg = [];
        }

        $tokenSet = trim((string) ($cfg['api_token'] ?? '')) !== '';

        return $this->success([
            'enabled' => ($cfg['enabled'] ?? true) !== false,
            'push_enabled' => array_key_exists('push_enabled', $cfg)
                ? (bool) $cfg['push_enabled']
                : $tokenSet,
            'slug' => (string) ($cfg['slug'] ?? 'che-pizza-3'),
            'base_url' => (string) ($cfg['base_url'] ?? 'https://elencomenu.it'),
            'api_token_set' => $tokenSet,
            'last_sync_at' => $cfg['last_sync_at'] ?? null,
            'last_sync_stats' => $cfg['last_sync_stats'] ?? null,
            'last_sync_error' => $cfg['last_sync_error'] ?? null,
            'last_push_at' => $cfg['last_push_at'] ?? null,
            'last_push_error' => $cfg['last_push_error'] ?? null,
        ]);
    }

    public function sync(Request $request, ElencomenuCatalogSyncService $sync): JsonResponse
    {
        $data = $request->validate([
            'slug' => ['nullable', 'string', 'max:120'],
            'save_slug' => ['sometimes', 'boolean'],
        ]);

        $cfg = RestaurantSetting::getValue('elencomenu', []);
        if (! is_array($cfg)) {
            $cfg = [];
        }

        $slug = trim((string) ($data['slug'] ?? $cfg['slug'] ?? ''));
        if ($slug === '') {
            return $this->error('Configura lo slug attività elencomenu prima di sincronizzare.', null, 422);
        }

        if (! empty($data['save_slug']) || empty($cfg['slug'])) {
            $cfg['slug'] = $slug;
            $cfg['enabled'] = true;
            if (empty($cfg['base_url'])) {
                $cfg['base_url'] = 'https://elencomenu.it';
            }
            RestaurantSetting::setValue('elencomenu', $cfg);
        }

        try {
            $stats = $sync->syncFromSettings($slug);

            return $this->success($stats, 'Catalogo aggiornato da elencomenu.');
        } catch (RuntimeException $e) {
            $cfg['last_sync_error'] = $e->getMessage();
            $cfg['last_sync_at'] = now()->toIso8601String();
            RestaurantSetting::setValue('elencomenu', $cfg);

            return $this->error($e->getMessage(), null, 422);
        } catch (Throwable $e) {
            report($e);
            $cfg['last_sync_error'] = 'Errore interno durante la sync.';
            $cfg['last_sync_at'] = now()->toIso8601String();
            RestaurantSetting::setValue('elencomenu', $cfg);

            return $this->error('Sync elencomenu non riuscita.', null, 500);
        }
    }
}

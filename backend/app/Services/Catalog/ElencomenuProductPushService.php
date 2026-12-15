<?php

namespace App\Services\Catalog;

use App\Models\Product;
use Illuminate\Support\Facades\Log;
use RuntimeException;
use Throwable;

class ElencomenuProductPushService
{
    /** @var array<string, string> EU allergen code → Italian label used by elencomenu */
    private array $allergenCodeToLabel = [
        'A' => 'glutine',
        'B' => 'crostacei',
        'C' => 'uova',
        'D' => 'pesce',
        'E' => 'arachidi',
        'F' => 'soia',
        'G' => 'latte',
        'H' => 'frutta a guscio',
        'I' => 'sedano',
        'L' => 'senape',
        'M' => 'sesamo',
        'N' => 'solfiti',
        'O' => 'lupini',
        'P' => 'molluschi',
    ];

    public function __construct(
        private readonly ElencomenuClient $client
    ) {}

    /**
     * @return array{ok: bool, skipped?: bool, message: string, external_id?: int|null}
     */
    public function pushCreated(Product $product): array
    {
        return $this->runPush('create', $product, null);
    }

    /**
     * @return array{ok: bool, skipped?: bool, message: string, external_id?: int|null}
     */
    public function pushUpdated(Product $product): array
    {
        return $this->runPush('update', $product, null);
    }

    /**
     * @return array{ok: bool, skipped?: bool, message: string, external_id?: int|null}
     */
    public function pushDeleted(Product $product, ?int $externalId = null): array
    {
        return $this->runPush('delete', $product, $externalId);
    }

    /**
     * @return array{ok: bool, skipped?: bool, message: string, external_id?: int|null}
     */
    private function runPush(string $action, Product $product, ?int $externalIdOverride): array
    {
        if (! $this->client->isPushActive()) {
            return [
                'ok' => true,
                'skipped' => true,
                'message' => 'Push elencomenu disabilitato.',
                'external_id' => $product->external_id ? (int) $product->external_id : null,
            ];
        }

        try {
            $this->client->requireToken();
        } catch (RuntimeException $e) {
            $this->client->recordPushResult($e->getMessage());

            return [
                'ok' => false,
                'skipped' => true,
                'message' => $e->getMessage(),
                'external_id' => null,
            ];
        }

        try {
            $result = match ($action) {
                'create' => $this->doCreate($product),
                'update' => $this->doUpdate($product),
                'delete' => $this->doDelete($product, $externalIdOverride),
                default => throw new RuntimeException('Azione push sconosciuta: '.$action),
            };
            $this->client->recordPushResult(null);

            return $result;
        } catch (Throwable $e) {
            report($e);
            Log::warning('Elencomenu product push failed', [
                'action' => $action,
                'product_id' => $product->id,
                'error' => $e->getMessage(),
            ]);
            $this->client->recordPushResult($e->getMessage());

            return [
                'ok' => false,
                'message' => $e->getMessage(),
                'external_id' => $product->external_id ? (int) $product->external_id : $externalIdOverride,
            ];
        }
    }

    /**
     * @return array{ok: bool, message: string, external_id?: int|null}
     */
    private function doCreate(Product $product): array
    {
        if ($product->external_source === ElencomenuClient::SOURCE && $product->external_id) {
            return $this->doUpdate($product);
        }

        $existing = $this->client->findDishExternalIdBySlug((string) $product->slug);
        if ($existing) {
            $product->forceFill([
                'external_id' => $existing,
                'external_source' => ElencomenuClient::SOURCE,
            ])->save();

            return $this->doUpdate($product);
        }

        $payload = $this->buildDishPayload($product);
        $remote = $this->client->createDish($payload);
        $remoteId = (int) ($remote['id'] ?? 0);
        if ($remoteId <= 0) {
            throw new RuntimeException('elencomenu non ha restituito un id dish dopo il create.');
        }

        $product->forceFill([
            'external_id' => $remoteId,
            'external_source' => ElencomenuClient::SOURCE,
        ])->save();

        return [
            'ok' => true,
            'message' => 'Prodotto inviato a elencomenu.',
            'external_id' => $remoteId,
        ];
    }

    /**
     * @return array{ok: bool, message: string, external_id?: int|null}
     */
    private function doUpdate(Product $product): array
    {
        $externalId = $product->external_source === ElencomenuClient::SOURCE
            ? (int) ($product->external_id ?? 0)
            : 0;

        if ($externalId <= 0) {
            $externalId = (int) ($this->client->findDishExternalIdBySlug((string) $product->slug) ?? 0);
            if ($externalId > 0) {
                $product->forceFill([
                    'external_id' => $externalId,
                    'external_source' => ElencomenuClient::SOURCE,
                ])->save();
            }
        }

        if ($externalId <= 0) {
            return $this->doCreate($product);
        }

        $payload = $this->buildDishPayload($product);
        $this->client->updateDish($externalId, $payload);

        return [
            'ok' => true,
            'message' => 'Prodotto aggiornato su elencomenu.',
            'external_id' => $externalId,
        ];
    }

    /**
     * @return array{ok: bool, message: string, external_id?: int|null}
     */
    private function doDelete(Product $product, ?int $externalIdOverride): array
    {
        $externalId = $externalIdOverride
            ?: ($product->external_source === ElencomenuClient::SOURCE ? (int) ($product->external_id ?? 0) : 0);

        if ($externalId <= 0) {
            return [
                'ok' => true,
                'skipped' => true,
                'message' => 'Nessun external_id: skip delete remoto.',
                'external_id' => null,
            ];
        }

        $this->client->deleteDish($externalId);

        if ($product->exists) {
            $product->forceFill([
                'external_id' => null,
                'external_source' => null,
            ])->save();
        }

        return [
            'ok' => true,
            'message' => 'Prodotto eliminato su elencomenu.',
            'external_id' => $externalId,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function buildDishPayload(Product $product): array
    {
        $product->loadMissing(['category', 'ingredients', 'allergens']);

        $category = $product->category;
        if (! $category) {
            throw new RuntimeException('Il prodotto non ha una categoria: impossibile pushare su elencomenu.');
        }

        $menuCategoryId = $this->client->resolveCategoryExternalId($category);
        if (! $menuCategoryId) {
            throw new RuntimeException(
                'Categoria «'.$category->name.'» senza mapping elencomenu. Esegui prima «Aggiorna catalogo da elencomenu».'
            );
        }

        $available = (bool) $product->is_available && (bool) ($product->is_visible ?? true);
        $ingredients = $product->ingredients
            ->pluck('name')
            ->map(fn ($n) => trim((string) $n))
            ->filter()
            ->values()
            ->all();

        $allergens = [];
        foreach ($product->allergens as $allergen) {
            $code = strtoupper((string) ($allergen->code ?? ''));
            $label = $this->allergenCodeToLabel[$code] ?? null;
            if ($label) {
                $allergens[] = $label;
            }
        }

        return [
            'name' => (string) $product->name,
            'slug' => (string) $product->slug,
            'description' => (string) ($product->description ?: $product->short_description ?: ''),
            'price' => round((float) $product->base_price, 2),
            'status' => $available ? 'available' : 'unavailable',
            'is_published' => $available,
            'sort_order' => (int) ($product->sort_order ?? 0),
            'menu_category_id' => $menuCategoryId,
            'base_ingredients' => $ingredients,
            'allergens' => array_values(array_unique($allergens)),
        ];
    }
}

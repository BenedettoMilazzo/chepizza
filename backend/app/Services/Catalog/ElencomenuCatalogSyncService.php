<?php

namespace App\Services\Catalog;

use App\Models\Allergen;
use App\Models\Category;
use App\Models\Ingredient;
use App\Models\Product;
use App\Models\ProductOptionGroup;
use App\Models\RestaurantSetting;
use App\Models\Supplement;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use RuntimeException;

class ElencomenuCatalogSyncService
{
    /** @var array<string, string> Italian allergen label → EU code */
    private array $allergenMap = [
        'glutine' => 'A',
        'crostacei' => 'B',
        'uova' => 'C',
        'pesce' => 'D',
        'arachidi' => 'E',
        'soia' => 'F',
        'latte' => 'G',
        'frutta a guscio' => 'H',
        'sedano' => 'I',
        'senape' => 'L',
        'sesamo' => 'M',
        'semi di sesamo' => 'M',
        'solfiti' => 'N',
        'anidride solforosa e solfiti' => 'N',
        'lupini' => 'O',
        'molluschi' => 'P',
    ];

    public function __construct(
        private readonly ProductSupplementSync $productSupplementSync
    ) {}

    /**
     * Sync catalog from settings.elencomenu (slug + optional api_token).
     *
     * @return array{categories: int, products: int, supplements: int, slug: string, source: string}
     */
    public function syncFromSettings(?string $slugOverride = null): array
    {
        $cfg = RestaurantSetting::getValue('elencomenu', []);
        if (! is_array($cfg)) {
            $cfg = [];
        }

        $slug = trim((string) ($slugOverride ?: ($cfg['slug'] ?? '')));
        if ($slug === '') {
            throw new RuntimeException('Configura lo slug attività elencomenu (es. che-pizza-3).');
        }

        $baseUrl = rtrim((string) ($cfg['base_url'] ?? 'https://elencomenu.it'), '/');
        if ($baseUrl === '') {
            $baseUrl = 'https://elencomenu.it';
        }

        $token = trim((string) ($cfg['api_token'] ?? ''));
        $payload = $this->fetchRestaurant($baseUrl, $slug, $token !== '' ? $token : null);
        $catalog = $this->normalizePayload($payload, $slug);
        $stats = $this->importCatalog($catalog);

        $cfg['slug'] = $slug;
        $cfg['base_url'] = $baseUrl;
        $cfg['last_sync_at'] = now()->toIso8601String();
        $cfg['last_sync_stats'] = $stats;
        $cfg['last_sync_error'] = null;
        RestaurantSetting::setValue('elencomenu', $cfg);

        return $stats;
    }

    /**
     * @return array<string, mixed>
     */
    public function fetchRestaurant(string $baseUrl, string $slug, ?string $apiToken = null): array
    {
        $slug = trim($slug);
        if ($slug === '' || ! preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/i', $slug)) {
            throw new RuntimeException('Slug attività non valido.');
        }

        $urls = [
            $baseUrl.'/api/public/restaurants/'.$slug,
            $baseUrl.'/api/v1/restaurants/'.$slug,
        ];

        $lastError = 'Nessuna risposta da elencomenu.';
        foreach ($urls as $url) {
            try {
                $request = Http::timeout(90)
                    ->acceptJson()
                    ->withHeaders(['User-Agent' => 'ChePizzaCatalogSync/1.0']);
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
                // Unwrap { data: {...} } if present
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
     * Normalize live API payload into the compact catalog shape used by the seeder.
     *
     * @param  array<string, mixed>  $payload
     * @return array{source: string, categories: array<int, mixed>, supplements: array<int, mixed>}
     */
    public function normalizePayload(array $payload, string $slug): array
    {
        $supplements = [];
        $seenSupp = [];
        foreach ($payload['supplements'] ?? [] as $i => $row) {
            if (! is_array($row)) {
                continue;
            }
            $name = trim((string) ($row['name'] ?? ''));
            if ($name === '' || isset($seenSupp[mb_strtolower($name)])) {
                continue;
            }
            $seenSupp[mb_strtolower($name)] = true;
            $supplements[] = [
                'name' => $name,
                'price' => (float) ($row['price'] ?? 0),
                'sort_order' => (int) ($row['sort_order'] ?? ($i + 1)),
                'description' => (string) ($row['description'] ?? 'Supplemento'),
                'is_active' => ($row['is_active'] ?? true) !== false,
            ];
        }

        $categories = [];
        foreach ($payload['menu'] ?? [] as $cat) {
            if (! is_array($cat)) {
                continue;
            }
            if (($cat['is_active'] ?? true) === false) {
                continue;
            }
            $catName = trim((string) ($cat['name'] ?? ''));
            $catSlug = Str::slug((string) ($cat['slug'] ?? $catName));
            if ($catName === '' || $catSlug === '') {
                continue;
            }

            $dishes = [];
            foreach ($cat['dishes'] ?? [] as $dish) {
                if (! is_array($dish)) {
                    continue;
                }
                $published = ($dish['is_published'] ?? true) !== false;
                $status = strtolower((string) ($dish['status'] ?? 'available'));
                $available = $published && ! in_array($status, ['unavailable', 'disabled', 'hidden'], true);
                $name = trim((string) ($dish['name'] ?? ''));
                if ($name === '') {
                    continue;
                }
                $dishSlug = Str::slug((string) ($dish['slug'] ?? $name)) ?: Str::slug($name);
                $description = trim((string) ($dish['description'] ?? ''));
                $ingredients = [];
                foreach ($dish['base_ingredients'] ?? [] as $ing) {
                    $label = trim(is_string($ing) ? $ing : (string) ($ing['name'] ?? ''));
                    if ($label !== '') {
                        $ingredients[] = $label;
                    }
                }
                $allergens = [];
                foreach ((array) ($dish['allergens'] ?? []) as $a) {
                    $label = trim(is_string($a) ? $a : (string) ($a['name'] ?? ''));
                    if ($label !== '') {
                        $allergens[] = $label;
                    }
                }
                $addonNames = [];
                foreach ($dish['addons'] ?? [] as $addon) {
                    if (is_string($addon)) {
                        $addonNames[] = trim($addon);
                        continue;
                    }
                    if (! is_array($addon)) {
                        continue;
                    }
                    if (($addon['is_active'] ?? true) === false) {
                        continue;
                    }
                    $an = trim((string) ($addon['name'] ?? ''));
                    if ($an !== '') {
                        $addonNames[] = $an;
                        // Ensure supplement catalog has addon even if missing from top-level list
                        $key = mb_strtolower($an);
                        if (! isset($seenSupp[$key])) {
                            $seenSupp[$key] = true;
                            $supplements[] = [
                                'name' => $an,
                                'price' => (float) ($addon['price'] ?? 0),
                                'sort_order' => (int) ($addon['sort_order'] ?? (count($supplements) + 1)),
                                'description' => (string) ($addon['description'] ?? 'Supplemento'),
                                'is_active' => true,
                            ];
                        }
                    }
                }

                $dishes[] = [
                    'external_id' => isset($dish['id']) ? (int) $dish['id'] : null,
                    'name' => $name,
                    'slug' => $dishSlug,
                    'description' => $description,
                    'short_description' => Str::limit($description !== '' ? $description : $name, 160),
                    'base_price' => (float) ($dish['price'] ?? $dish['base_price'] ?? 0),
                    'base_ingredients' => $ingredients,
                    'allergens' => $allergens,
                    'is_available' => $available,
                    'is_featured' => (bool) ($dish['is_featured'] ?? false),
                    'sort_order' => (int) ($dish['sort_order'] ?? 0),
                    'addon_names' => array_values(array_unique($addonNames)),
                ];
            }

            $categories[] = [
                'external_id' => isset($cat['id']) ? (int) $cat['id'] : null,
                'name' => $catName,
                'slug' => $catSlug,
                'description' => (string) ($cat['description'] ?? ''),
                'sort_order' => (int) ($cat['sort_order'] ?? 0),
                'dishes' => $dishes,
            ];
        }

        return [
            'source' => 'https://elencomenu.it/restaurants/'.$slug,
            'categories' => $categories,
            'supplements' => $supplements,
        ];
    }

    /**
     * @param  array{categories: array<int, mixed>, supplements: array<int, mixed>, source?: string}  $catalog
     * @return array{categories: int, products: int, supplements: int, slug: string, source: string}
     */
    public function importCatalog(array $catalog): array
    {
        $keepCategorySlugs = array_values(array_filter(array_column($catalog['categories'] ?? [], 'slug')));
        Category::query()
            ->whereNotIn('slug', $keepCategorySlugs ?: ['__none__'])
            ->update(['is_active' => false]);

        $allergenIdsByCode = Allergen::query()->pluck('id', 'code');
        $ingredientIdsByName = [];
        $supplementIdsByName = [];

        $productsCount = 0;
        $importedSlugs = [];

        DB::transaction(function () use (
            $catalog,
            $allergenIdsByCode,
            &$ingredientIdsByName,
            &$supplementIdsByName,
            &$productsCount,
            &$importedSlugs
        ) {
            foreach ($catalog['supplements'] ?? [] as $row) {
                if (! is_array($row)) {
                    continue;
                }
                $name = trim((string) ($row['name'] ?? ''));
                if ($name === '') {
                    continue;
                }
                $slug = Str::slug($name) ?: ('supplement-'.md5($name));
                $supplement = Supplement::query()->updateOrCreate(
                    ['name' => $name],
                    [
                        'slug' => $slug,
                        'description' => (string) ($row['description'] ?? 'Supplemento'),
                        'price' => (float) ($row['price'] ?? 0),
                        'is_active' => ($row['is_active'] ?? true) !== false,
                        'sort_order' => (int) ($row['sort_order'] ?? 0),
                    ]
                );
                $supplementIdsByName[mb_strtolower($name)] = $supplement->id;
            }

            foreach ($catalog['categories'] ?? [] as $catData) {
                if (! is_array($catData)) {
                    continue;
                }
                $categoryAttrs = [
                    'name' => $catData['name'],
                    'description' => ($catData['description'] ?: ('Categoria '.$catData['name'])),
                    'sort_order' => (int) ($catData['sort_order'] ?? 0),
                    'is_active' => true,
                    'deleted_at' => null,
                ];
                $catExternalId = (int) ($catData['external_id'] ?? 0);
                if ($catExternalId > 0) {
                    $categoryAttrs['external_id'] = $catExternalId;
                    $categoryAttrs['external_source'] = ElencomenuClient::SOURCE;
                }
                $category = Category::withTrashed()->updateOrCreate(
                    ['slug' => $catData['slug']],
                    $categoryAttrs
                );

                foreach ($catData['dishes'] ?? [] as $dish) {
                    if (! is_array($dish)) {
                        continue;
                    }
                    $slug = Str::slug((string) ($dish['slug'] ?? $dish['name'])) ?: 'prodotto';
                    $productAttrs = [
                        'category_id' => $category->id,
                        'name' => $dish['name'],
                        'description' => $dish['description'] ?: ($dish['short_description'] ?? ''),
                        'short_description' => $dish['short_description'] ?: Str::limit((string) ($dish['description'] ?? ''), 120),
                        'base_price' => (float) ($dish['base_price'] ?? 0),
                        'is_available' => (bool) ($dish['is_available'] ?? true),
                        'is_featured' => (bool) ($dish['is_featured'] ?? false),
                        'is_visible' => true,
                        'sort_order' => (int) ($dish['sort_order'] ?? 0),
                        'prep_minutes' => 20,
                        'deleted_at' => null,
                    ];
                    $dishExternalId = (int) ($dish['external_id'] ?? 0);
                    if ($dishExternalId > 0) {
                        $productAttrs['external_id'] = $dishExternalId;
                        $productAttrs['external_source'] = ElencomenuClient::SOURCE;
                    }
                    $product = Product::withTrashed()->updateOrCreate(
                        ['slug' => $slug],
                        $productAttrs
                    );

                    ProductOptionGroup::query()
                        ->where('product_id', $product->id)
                        ->whereIn('name', ['Formato', 'Impasto'])
                        ->each(function (ProductOptionGroup $group) {
                            $group->options()->delete();
                            $group->delete();
                        });

                    $this->syncIngredients($product, $dish['base_ingredients'] ?? [], $ingredientIdsByName);
                    $this->syncAllergens($product, $dish['allergens'] ?? [], $allergenIdsByCode);

                    $addonIds = [];
                    foreach ($dish['addon_names'] ?? [] as $addonName) {
                        $key = mb_strtolower(trim((string) $addonName));
                        if (isset($supplementIdsByName[$key])) {
                            $addonIds[] = $supplementIdsByName[$key];
                        }
                    }
                    $this->productSupplementSync->sync($product, $addonIds);

                    $importedSlugs[] = $product->slug;
                    $productsCount++;
                }
            }

            if ($importedSlugs !== []) {
                Product::query()
                    ->whereNotIn('slug', $importedSlugs)
                    ->update(['is_visible' => false, 'is_available' => false]);
            }
        });

        $source = (string) ($catalog['source'] ?? '');
        $slug = '';
        if (preg_match('~/restaurants/([^/?]+)~', $source, $m)) {
            $slug = $m[1];
        }

        return [
            'categories' => count($catalog['categories'] ?? []),
            'products' => $productsCount,
            'supplements' => count($supplementIdsByName),
            'slug' => $slug,
            'source' => $source,
        ];
    }

    /**
     * @param  array<int, string>  $names
     * @param  array<string, int>  $ingredientIdsByName
     */
    private function syncIngredients(Product $product, array $names, array &$ingredientIdsByName): void
    {
        $sync = [];
        foreach ($names as $raw) {
            $name = trim((string) $raw);
            if ($name === '') {
                continue;
            }
            $key = mb_strtolower($name);
            if (! isset($ingredientIdsByName[$key])) {
                $ingredient = Ingredient::query()->firstOrCreate(
                    ['name' => $name],
                    ['is_active' => true]
                );
                $ingredientIdsByName[$key] = $ingredient->id;
            }
            $sync[$ingredientIdsByName[$key]] = [
                'is_removable' => true,
                'is_default' => true,
            ];
        }
        $product->ingredients()->sync($sync);
    }

    /**
     * @param  array<int, string>  $labels
     * @param  \Illuminate\Support\Collection<string, int>  $allergenIdsByCode
     */
    private function syncAllergens(Product $product, array $labels, $allergenIdsByCode): void
    {
        $ids = [];
        foreach ($labels as $label) {
            $key = mb_strtolower(trim((string) $label));
            $code = $this->allergenMap[$key] ?? null;
            if ($code && isset($allergenIdsByCode[$code])) {
                $ids[] = $allergenIdsByCode[$code];
            }
        }
        $product->allergens()->sync(array_values(array_unique($ids)));
    }
}

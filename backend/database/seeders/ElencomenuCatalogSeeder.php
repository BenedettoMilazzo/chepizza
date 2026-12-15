<?php

namespace Database\Seeders;

use App\Models\Allergen;
use App\Models\Category;
use App\Models\Ingredient;
use App\Models\Product;
use App\Models\ProductOption;
use App\Models\ProductOptionGroup;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ElencomenuCatalogSeeder extends Seeder
{
    /** @var array<string, string> Italian allergen label → EU code used in AllergenSeeder */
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

    public function run(): void
    {
        $path = database_path('data/elencomenu-catalog.json');
        if (! is_file($path)) {
            $this->command?->error("Catalog file missing: {$path}");

            return;
        }

        /** @var array{categories: array<int, mixed>, supplements: array<int, mixed>} $catalog */
        $catalog = json_decode((string) file_get_contents($path), true, 512, JSON_THROW_ON_ERROR);

        $this->deactivateLegacyCategories(array_column($catalog['categories'], 'slug'));

        $allergenIdsByCode = Allergen::query()->pluck('id', 'code');
        $ingredientIdsByName = [];
        $supplementIndex = [];
        foreach ($catalog['supplements'] as $supp) {
            $supplementIndex[$supp['name']] = $supp;
        }

        $createdProducts = 0;
        $importedSlugs = [];

        DB::transaction(function () use ($catalog, $allergenIdsByCode, &$ingredientIdsByName, $supplementIndex, &$createdProducts, &$importedSlugs) {
            foreach ($catalog['categories'] as $catData) {
                $category = Category::withTrashed()->updateOrCreate(
                    ['slug' => $catData['slug']],
                    [
                        'name' => $catData['name'],
                        'description' => $catData['description'] ?: ('Categoria '.$catData['name'].' — Che Pizza! Catania'),
                        'sort_order' => (int) $catData['sort_order'],
                        'is_active' => true,
                        'deleted_at' => null,
                    ]
                );

                foreach ($catData['dishes'] as $dish) {
                    $slug = $this->uniqueProductSlug($dish['slug'] ?: Str::slug($dish['name']), $dish['name']);

                    $product = Product::withTrashed()->updateOrCreate(
                        ['slug' => $slug],
                        [
                            'category_id' => $category->id,
                            'name' => $dish['name'],
                            'description' => $dish['description'] ?: $dish['short_description'],
                            'short_description' => $dish['short_description'] ?: Str::limit((string) $dish['description'], 120),
                            'base_price' => $dish['base_price'],
                            'is_available' => (bool) ($dish['is_available'] ?? true),
                            'is_featured' => (bool) ($dish['is_featured'] ?? false),
                            'is_visible' => true,
                            'sort_order' => (int) ($dish['sort_order'] ?? 0),
                            'prep_minutes' => 20,
                            'deleted_at' => null,
                        ]
                    );

                    // Rimuovi option group demo (Formato/Impasto) se presenti
                    ProductOptionGroup::query()
                        ->where('product_id', $product->id)
                        ->whereIn('name', ['Formato', 'Impasto'])
                        ->each(function (ProductOptionGroup $group) {
                            $group->options()->delete();
                            $group->delete();
                        });

                    $this->syncIngredients($product, $dish['base_ingredients'] ?? [], $ingredientIdsByName);
                    $this->syncAllergens($product, $dish['allergens'] ?? [], $allergenIdsByCode);
                    $this->syncSupplements($product, $dish['addon_names'] ?? [], $supplementIndex);

                    $importedSlugs[] = $product->slug;
                    $createdProducts++;
                }
            }

            // Nascondi prodotti demo non presenti nel catalogo elencomenu
            Product::query()
                ->whereNotIn('slug', $importedSlugs)
                ->update(['is_visible' => false, 'is_available' => false]);
        });

        $this->command?->info("Elencomenu catalog imported: {$createdProducts} products, ".count($catalog['categories']).' categories.');
    }

    /**
     * @param  array<int, string>  $keepSlugs
     */
    private function deactivateLegacyCategories(array $keepSlugs): void
    {
        Category::query()
            ->whereNotIn('slug', $keepSlugs)
            ->update(['is_active' => false]);
    }

    private function uniqueProductSlug(string $slug, string $name): string
    {
        $slug = Str::slug($slug ?: $name) ?: 'prodotto';

        return $slug;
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

    /**
     * @param  array<int, string>  $addonNames
     * @param  array<string, array<string, mixed>>  $supplementIndex
     */
    private function syncSupplements(Product $product, array $addonNames, array $supplementIndex): void
    {
        if ($addonNames === []) {
            return;
        }

        $group = ProductOptionGroup::query()->updateOrCreate(
            [
                'product_id' => $product->id,
                'name' => 'Supplementi',
            ],
            [
                'min_select' => 0,
                'max_select' => 15,
                'is_required' => false,
                'sort_order' => 10,
            ]
        );

        $group->options()->delete();

        $rows = [];
        $sort = 1;
        foreach ($addonNames as $name) {
            $meta = $supplementIndex[$name] ?? ['price' => 0, 'sort_order' => $sort];
            $rows[] = [
                'product_option_group_id' => $group->id,
                'name' => $name,
                'price_delta' => (float) ($meta['price'] ?? 0),
                'is_available' => true,
                'sort_order' => (int) ($meta['sort_order'] ?? $sort),
                'created_at' => now(),
                'updated_at' => now(),
            ];
            $sort++;
        }

        if ($rows !== []) {
            ProductOption::query()->insert($rows);
        }
    }

}

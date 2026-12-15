<?php

namespace Database\Seeders;

use App\Models\Allergen;
use App\Models\Category;
use App\Models\Ingredient;
use App\Models\Product;
use App\Models\ProductOptionGroup;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class ProductSeeder extends Seeder
{
    public function run(): void
    {
        $glutine = Allergen::query()->where('code', 'A')->first();
        $latte = Allergen::query()->where('code', 'G')->first();
        $pesce = Allergen::query()->where('code', 'D')->first();

        $ingredients = Ingredient::query()->pluck('id', 'name');

        $products = [
            [
                'category' => 'Pizze classiche',
                'name' => 'Margherita',
                'price' => 6.50,
                'short' => 'La classica napoletana',
                'ingredients' => ['Pomodoro', 'Mozzarella', 'Basilico', 'Olio EVO'],
                'allergens' => [$glutine?->id, $latte?->id],
                'featured' => true,
            ],
            [
                'category' => 'Pizze classiche',
                'name' => 'Marinara',
                'price' => 5.50,
                'short' => 'Pomodoro, aglio e origano',
                'ingredients' => ['Pomodoro', 'Olio EVO'],
                'allergens' => [$glutine?->id],
                'featured' => false,
            ],
            [
                'category' => 'Pizze classiche',
                'name' => 'Diavola',
                'price' => 8.00,
                'short' => 'Piccante con salame',
                'ingredients' => ['Pomodoro', 'Mozzarella', 'Salame piccante'],
                'allergens' => [$glutine?->id, $latte?->id],
                'featured' => true,
            ],
            [
                'category' => 'Pizze classiche',
                'name' => 'Capricciosa',
                'price' => 9.00,
                'short' => 'Ricca e completa',
                'ingredients' => ['Pomodoro', 'Mozzarella', 'Prosciutto cotto', 'Funghi', 'Carciofi', 'Olive'],
                'allergens' => [$glutine?->id, $latte?->id],
                'featured' => false,
            ],
            [
                'category' => 'Pizze speciali',
                'name' => 'Bufalina',
                'price' => 10.00,
                'short' => 'Con mozzarella di bufala',
                'ingredients' => ['Pomodoro', 'Bufala', 'Basilico', 'Olio EVO'],
                'allergens' => [$glutine?->id, $latte?->id],
                'featured' => true,
            ],
            [
                'category' => 'Pizze speciali',
                'name' => 'Parmigiana',
                'price' => 9.50,
                'short' => 'Melanzane e grana',
                'ingredients' => ['Pomodoro', 'Mozzarella', 'Melanzane', 'Grana padano'],
                'allergens' => [$glutine?->id, $latte?->id],
                'featured' => false,
            ],
            [
                'category' => 'Pizze bianche',
                'name' => 'Quattro Formaggi',
                'price' => 9.00,
                'short' => 'Bianca ai formaggi',
                'ingredients' => ['Mozzarella', 'Gorgonzola', 'Grana padano'],
                'allergens' => [$glutine?->id, $latte?->id],
                'featured' => false,
            ],
            [
                'category' => 'Pizze bianche',
                'name' => 'Speck e Rucola',
                'price' => 10.50,
                'short' => 'Speck, rucola e grana',
                'ingredients' => ['Mozzarella', 'Speck', 'Rucola', 'Grana padano'],
                'allergens' => [$glutine?->id, $latte?->id],
                'featured' => true,
            ],
            [
                'category' => 'Calzoni',
                'name' => 'Calzone Classico',
                'price' => 8.50,
                'short' => 'Ripieno cotto e mozzarella',
                'ingredients' => ['Pomodoro', 'Mozzarella', 'Prosciutto cotto'],
                'allergens' => [$glutine?->id, $latte?->id],
                'featured' => false,
            ],
            [
                'category' => 'Fritti',
                'name' => 'Patatine Fritte',
                'price' => 3.50,
                'short' => 'Porzione generosa',
                'ingredients' => ['Patatine'],
                'allergens' => [],
                'featured' => false,
                'with_options' => false,
            ],
            [
                'category' => 'Antipasti',
                'name' => 'Bruschette Miste',
                'price' => 5.00,
                'short' => '3 pezzi misti',
                'ingredients' => ['Pomodoro', 'Olio EVO', 'Basilico'],
                'allergens' => [$glutine?->id],
                'featured' => false,
                'with_options' => false,
            ],
            [
                'category' => 'Dolci',
                'name' => 'Tiramisù',
                'price' => 4.50,
                'short' => 'Fatto in casa',
                'ingredients' => [],
                'allergens' => [$glutine?->id, $latte?->id],
                'featured' => false,
                'with_options' => false,
            ],
            [
                'category' => 'Bevande',
                'name' => 'Acqua Naturale 50cl',
                'price' => 1.50,
                'short' => 'Bottiglia',
                'ingredients' => [],
                'allergens' => [],
                'featured' => false,
                'with_options' => false,
            ],
            [
                'category' => 'Pizze speciali',
                'name' => 'Tonno e Cipolla',
                'price' => 8.50,
                'short' => 'Tonno e cipolla rossa',
                'ingredients' => ['Pomodoro', 'Mozzarella', 'Tonno', 'Cipolla'],
                'allergens' => [$glutine?->id, $latte?->id, $pesce?->id],
                'featured' => false,
            ],
        ];

        foreach ($products as $index => $data) {
            $category = Category::query()->where('name', $data['category'])->first();
            if (! $category) {
                continue;
            }

            $slug = Str::slug($data['name']);
            $product = Product::query()->updateOrCreate(
                ['slug' => $slug],
                [
                    'category_id' => $category->id,
                    'name' => $data['name'],
                    'description' => 'ESEMPIO — prodotto dimostrativo per Che Pizza. '.$data['short'].'. Non rappresenta un menù reale.',
                    'short_description' => $data['short'],
                    'base_price' => $data['price'],
                    'is_available' => true,
                    'is_featured' => $data['featured'] ?? false,
                    'is_visible' => true,
                    'sort_order' => $index + 1,
                    'prep_minutes' => 15,
                ]
            );

            $ingredientIds = [];
            foreach ($data['ingredients'] as $ingName) {
                if (isset($ingredients[$ingName])) {
                    $ingredientIds[$ingredients[$ingName]] = [
                        'is_removable' => true,
                        'is_default' => true,
                    ];
                }
            }
            $product->ingredients()->sync($ingredientIds);

            $allergenIds = array_filter($data['allergens'] ?? []);
            $product->allergens()->sync($allergenIds);

            if ($data['with_options'] ?? true) {
                $this->attachPizzaOptions($product);
            }
        }
    }

    private function attachPizzaOptions(Product $product): void
    {
        $formato = ProductOptionGroup::query()->updateOrCreate(
            [
                'product_id' => $product->id,
                'name' => 'Formato',
            ],
            [
                'min_select' => 1,
                'max_select' => 1,
                'is_required' => true,
                'sort_order' => 1,
            ]
        );

        $formato->options()->delete();
        $formato->options()->createMany([
            ['name' => 'Normale', 'price_delta' => 0, 'is_available' => true, 'sort_order' => 1],
            ['name' => 'Maxi', 'price_delta' => 3.00, 'is_available' => true, 'sort_order' => 2],
        ]);

        $impasto = ProductOptionGroup::query()->updateOrCreate(
            [
                'product_id' => $product->id,
                'name' => 'Impasto',
            ],
            [
                'min_select' => 1,
                'max_select' => 1,
                'is_required' => true,
                'sort_order' => 2,
            ]
        );

        $impasto->options()->delete();
        $impasto->options()->createMany([
            ['name' => 'Classico', 'price_delta' => 0, 'is_available' => true, 'sort_order' => 1],
            ['name' => 'Integrale', 'price_delta' => 1.00, 'is_available' => true, 'sort_order' => 2],
            ['name' => 'Senza glutine', 'price_delta' => 2.50, 'is_available' => true, 'sort_order' => 3],
        ]);
    }
}

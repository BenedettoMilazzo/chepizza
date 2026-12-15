<?php

namespace Database\Seeders;

use App\Models\Product;
use App\Models\ProductOptionGroup;
use App\Models\Supplement;
use App\Services\Catalog\ProductSupplementSync;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class SupplementSeeder extends Seeder
{
    public function run(): void
    {
        $path = database_path('data/elencomenu-catalog.json');
        if (! is_file($path)) {
            $this->command?->error("Catalog file missing: {$path}");

            return;
        }

        /** @var array{supplements?: array<int, mixed>} $catalog */
        $catalog = json_decode((string) file_get_contents($path), true, 512, JSON_THROW_ON_ERROR);
        $rows = $catalog['supplements'] ?? [];

        $byName = [];
        foreach ($rows as $row) {
            $name = trim((string) ($row['name'] ?? ''));
            if ($name === '') {
                continue;
            }
            $slug = Str::slug($name) ?: ('supplement-'.md5($name));
            $supplement = Supplement::query()->updateOrCreate(
                ['name' => $name],
                [
                    'slug' => $slug,
                    'description' => $row['description'] ?? 'Supplemento',
                    'price' => (float) ($row['price'] ?? 0),
                    'is_active' => true,
                    'sort_order' => (int) ($row['sort_order'] ?? 0),
                ]
            );
            $byName[mb_strtolower($name)] = $supplement->id;
        }

        $this->command?->info('Supplements catalog: '.count($byName).' items.');

        $sync = app(ProductSupplementSync::class);
        $linked = 0;

        // Backfill from existing "Supplementi" option groups
        ProductOptionGroup::query()
            ->where('name', 'Supplementi')
            ->with(['options', 'product'])
            ->each(function (ProductOptionGroup $group) use ($byName, $sync, &$linked) {
                $product = $group->product;
                if (! $product) {
                    return;
                }
                $ids = [];
                foreach ($group->options as $opt) {
                    $key = mb_strtolower(trim($opt->name));
                    if (isset($byName[$key])) {
                        $ids[] = $byName[$key];
                    }
                }
                if ($ids === []) {
                    return;
                }
                $sync->sync($product, $ids);
                $linked++;
            });

        $this->command?->info("Products linked to supplements: {$linked}");
    }
}

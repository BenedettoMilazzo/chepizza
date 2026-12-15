<?php

namespace Database\Seeders;

use App\Models\Category;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class CategorySeeder extends Seeder
{
    public function run(): void
    {
        $categories = [
            'Pizze classiche',
            'Pizze speciali',
            'Pizze bianche',
            'Calzoni',
            'Fritti',
            'Antipasti',
            'Dolci',
            'Bevande',
            'Menu e offerte',
        ];

        foreach ($categories as $index => $name) {
            Category::query()->updateOrCreate(
                ['slug' => Str::slug($name)],
                [
                    'name' => $name,
                    'description' => "Categoria {$name}",
                    'sort_order' => $index + 1,
                    'is_active' => true,
                ]
            );
        }
    }
}

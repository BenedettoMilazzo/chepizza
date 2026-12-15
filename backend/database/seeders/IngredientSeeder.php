<?php

namespace Database\Seeders;

use App\Models\Ingredient;
use Illuminate\Database\Seeder;

class IngredientSeeder extends Seeder
{
    public function run(): void
    {
        $ingredients = [
            'Mozzarella',
            'Pomodoro',
            'Basilico',
            'Olio EVO',
            'Prosciutto cotto',
            'Prosciutto crudo',
            'Funghi',
            'Carciofi',
            'Olive',
            'Wurstel',
            'Patatine',
            'Gorgonzola',
            'Speck',
            'Rucola',
            'Grana padano',
            'Bufala',
            'Salsiccia',
            'Nduja',
            'Cipolla',
            'Peperoni',
            'Tonno',
            'Acciughe',
            'Capperi',
            'Mais',
            'Panna',
            'Zucchine',
            'Melanzane',
            'Salame piccante',
            'Stracciatella',
            'Pistacchio',
        ];

        foreach ($ingredients as $name) {
            Ingredient::query()->updateOrCreate(
                ['name' => $name],
                ['is_active' => true]
            );
        }
    }
}

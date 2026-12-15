<?php

namespace Database\Seeders;

use App\Models\Allergen;
use Illuminate\Database\Seeder;

class AllergenSeeder extends Seeder
{
    public function run(): void
    {
        $allergens = [
            ['name' => 'Glutine', 'code' => 'A'],
            ['name' => 'Crostacei', 'code' => 'B'],
            ['name' => 'Uova', 'code' => 'C'],
            ['name' => 'Pesce', 'code' => 'D'],
            ['name' => 'Arachidi', 'code' => 'E'],
            ['name' => 'Soia', 'code' => 'F'],
            ['name' => 'Latte', 'code' => 'G'],
            ['name' => 'Frutta a guscio', 'code' => 'H'],
            ['name' => 'Sedano', 'code' => 'I'],
            ['name' => 'Senape', 'code' => 'L'],
            ['name' => 'Semi di sesamo', 'code' => 'M'],
            ['name' => 'Anidride solforosa e solfiti', 'code' => 'N'],
            ['name' => 'Lupini', 'code' => 'O'],
            ['name' => 'Molluschi', 'code' => 'P'],
        ];

        foreach ($allergens as $allergen) {
            Allergen::query()->updateOrCreate(
                ['code' => $allergen['code']],
                ['name' => $allergen['name']]
            );
        }
    }
}

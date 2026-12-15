<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            AdminUserSeeder::class,
            AllergenSeeder::class,
            IngredientSeeder::class,
            // Catalogo reale da https://elencomenu.it/restaurants/che-pizza-3
            ElencomenuCatalogSeeder::class,
            SupplementSeeder::class,
            RestaurantSettingsSeeder::class,
            OpeningHoursSeeder::class,
            DeliveryZoneSeeder::class,
            DeliveryTimeSlotSeeder::class,
            CouponSeeder::class,
            ReviewSeeder::class,
        ]);
    }
}

<?php

namespace Database\Seeders;

use App\Models\DeliveryZone;
use Illuminate\Database\Seeder;

class DeliveryZoneSeeder extends Seeder
{
    public function run(): void
    {
        // Disable legacy demo zones (Napoli)
        DeliveryZone::query()
            ->whereIn('name', ['Centro Napoli', 'Periferia / Colli'])
            ->update(['is_active' => false]);

        DeliveryZone::query()->updateOrCreate(
            ['name' => 'Catania Centro'],
            [
                'type' => 'postal_codes',
                'postal_codes' => ['95121', '95122', '95124', '95125', '95127', '95128'],
                'min_order_amount' => 12.00,
                'delivery_fee' => 2.50,
                'is_active' => true,
                'sort_order' => 1,
            ]
        );

        DeliveryZone::query()->updateOrCreate(
            ['name' => 'Catania Estesa'],
            [
                'type' => 'postal_codes',
                'postal_codes' => ['95123', '95126', '95129'],
                'min_order_amount' => 15.00,
                'delivery_fee' => 4.00,
                'is_active' => true,
                'sort_order' => 2,
            ]
        );
    }
}

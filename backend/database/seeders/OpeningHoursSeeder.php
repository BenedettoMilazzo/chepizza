<?php

namespace Database\Seeders;

use App\Models\OpeningHour;
use Illuminate\Database\Seeder;

class OpeningHoursSeeder extends Seeder
{
    public function run(): void
    {
        // Orari tipici Che Pizza! Catania (sera; pranzo feriale gestibile da admin)
        $hours = [
            // 0 = Sunday … 6 = Saturday
            ['day_of_week' => 0, 'opens_at' => '18:45:00', 'closes_at' => '23:30:00', 'is_closed' => false],
            ['day_of_week' => 1, 'opens_at' => '18:45:00', 'closes_at' => '23:30:00', 'is_closed' => false],
            ['day_of_week' => 2, 'opens_at' => '18:45:00', 'closes_at' => '23:30:00', 'is_closed' => false],
            ['day_of_week' => 3, 'opens_at' => '18:45:00', 'closes_at' => '23:30:00', 'is_closed' => false],
            ['day_of_week' => 4, 'opens_at' => '18:45:00', 'closes_at' => '23:30:00', 'is_closed' => false],
            ['day_of_week' => 5, 'opens_at' => '18:45:00', 'closes_at' => '23:30:00', 'is_closed' => false],
            ['day_of_week' => 6, 'opens_at' => '18:45:00', 'closes_at' => '23:30:00', 'is_closed' => false],
        ];

        foreach ($hours as $row) {
            OpeningHour::query()->updateOrCreate(
                ['day_of_week' => $row['day_of_week']],
                $row
            );
        }
    }
}

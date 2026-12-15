<?php

namespace Database\Seeders;

use App\Models\DeliveryTimeSlot;
use Carbon\Carbon;
use Illuminate\Database\Seeder;

class DeliveryTimeSlotSeeder extends Seeder
{
    public function run(): void
    {
        $windows = [
            ['18:00:00', '18:30:00'],
            ['18:30:00', '19:00:00'],
            ['19:00:00', '19:30:00'],
            ['19:30:00', '20:00:00'],
            ['20:00:00', '20:30:00'],
            ['20:30:00', '21:00:00'],
            ['21:00:00', '21:30:00'],
            ['21:30:00', '22:00:00'],
            ['22:00:00', '22:30:00'],
            ['22:30:00', '23:00:00'],
        ];

        foreach ([Carbon::today(), Carbon::tomorrow()] as $day) {
            foreach ($windows as [$start, $end]) {
                DeliveryTimeSlot::query()->updateOrCreate(
                    [
                        'date' => $day->toDateString(),
                        'starts_at' => $start,
                        'ends_at' => $end,
                    ],
                    [
                        'day_of_week' => (int) $day->dayOfWeek,
                        'capacity' => 20,
                        'booked_count' => 0,
                        'is_active' => true,
                    ]
                );
            }
        }
    }
}

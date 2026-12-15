<?php

namespace Database\Seeders;

use App\Enums\CouponType;
use App\Models\Coupon;
use Illuminate\Database\Seeder;

class CouponSeeder extends Seeder
{
    public function run(): void
    {
        Coupon::query()->updateOrCreate(
            ['code' => 'WELCOME10'],
            [
                'name' => 'Benvenuto 10%',
                'type' => CouponType::Percent,
                'value' => 10,
                'min_order_amount' => 15.00,
                'max_uses' => 1000,
                'max_uses_per_user' => 1,
                'starts_at' => now()->subDay(),
                'ends_at' => now()->addYear(),
                'is_active' => true,
            ]
        );

        Coupon::query()->updateOrCreate(
            ['code' => 'DEMOEXPIRED'],
            [
                'name' => 'Demo scaduto',
                'type' => CouponType::Fixed,
                'value' => 5,
                'min_order_amount' => 10.00,
                'max_uses' => 10,
                'max_uses_per_user' => 1,
                'starts_at' => now()->subMonths(2),
                'ends_at' => now()->subMonth(),
                'is_active' => false,
            ]
        );
    }
}

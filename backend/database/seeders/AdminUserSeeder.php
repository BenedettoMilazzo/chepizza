<?php

namespace Database\Seeders;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class AdminUserSeeder extends Seeder
{
    public function run(): void
    {
        User::query()->updateOrCreate(
            ['email' => 'admin@chepizza.local'],
            [
                'name' => 'Admin Che Pizza',
                'password' => Hash::make('admin123!'),
                'role' => UserRole::Admin,
                'phone' => '+390000000000',
                'email_verified_at' => now(),
            ]
        );

        User::query()->updateOrCreate(
            ['email' => 'customer@chepizza.local'],
            [
                'name' => 'Cliente Demo',
                'password' => Hash::make('password'),
                'role' => UserRole::User,
                'phone' => '+393331112233',
                'email_verified_at' => now(),
            ]
        );
    }
}

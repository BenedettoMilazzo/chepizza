<?php

namespace Database\Seeders;

use App\Models\Product;
use App\Models\Review;
use App\Models\User;
use Illuminate\Database\Seeder;

class ReviewSeeder extends Seeder
{
    public function run(): void
    {
        $customer = User::query()->where('email', 'customer@chepizza.local')->first();
        $margherita = Product::query()->where('slug', 'margherita')->first();
        $diavola = Product::query()->where('slug', 'diavola')->first();
        $bufalina = Product::query()->where('slug', 'bufalina')->first();

        $reviews = [
            [
                'product_id' => $margherita?->id,
                'author_name' => 'Marco R.',
                'rating' => 5,
                'body' => 'Margherita eccellente, impasto leggero. ESEMPIO review demo.',
            ],
            [
                'product_id' => $diavola?->id,
                'author_name' => 'Laura B.',
                'rating' => 4,
                'body' => 'Buona piccantezza, cottura perfetta. ESEMPIO review demo.',
            ],
            [
                'product_id' => $bufalina?->id,
                'author_name' => 'Cliente Demo',
                'rating' => 5,
                'body' => 'Bufala freschissima, da ripetere. ESEMPIO review demo.',
                'user_id' => $customer?->id,
            ],
        ];

        foreach ($reviews as $review) {
            Review::query()->updateOrCreate(
                [
                    'author_name' => $review['author_name'],
                    'product_id' => $review['product_id'],
                ],
                [
                    'user_id' => $review['user_id'] ?? null,
                    'rating' => $review['rating'],
                    'body' => $review['body'],
                    'is_approved' => true,
                ]
            );
        }
    }
}

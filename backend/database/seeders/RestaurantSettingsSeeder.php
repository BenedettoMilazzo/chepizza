<?php

namespace Database\Seeders;

use App\Models\RestaurantSetting;
use Illuminate\Database\Seeder;

class RestaurantSettingsSeeder extends Seeder
{
    public function run(): void
    {
        $settings = [
            'restaurant' => [
                'name' => 'Che Pizza!',
                'tagline' => 'Passione, professionalità e cortesia — asporto e delivery a Catania',
                'address' => [
                    'street' => 'Via Padova 108/110',
                    'city' => 'Catania',
                    'province' => 'CT',
                    'postal_code' => '95127',
                    'country' => 'IT',
                ],
                'phone' => '+39095430343',
                'email' => 'chepizza.ct@gmail.com',
                'vat_number' => 'IT00000000000',
            ],
            'ordering' => [
                'delivery_enabled' => true,
                'pickup_enabled' => true,
                'min_order_amount' => 10.00,
                'currency' => 'EUR',
                'tax_included' => true,
            ],
            'contact' => [
                'whatsapp' => '+393425519833',
                'instagram' => '@chepizzact',
                'phone_mobile' => '+393425519833',
            ],
            // Passwords are set in production admin / .env — do not seed secrets here.
            'email' => [
                'smtp_host' => 'mail.chepizzact.com',
                'smtp_port' => 465,
                'smtp_encryption' => 'ssl',
                'smtp_username' => 'info@chepizzact.it',
                'smtp_password' => '',
                'smtp_from_address' => 'info@chepizzact.it',
                'smtp_from_name' => 'Che Pizza!',
                'imap_host' => 'mail.chepizzact.com',
                'imap_port' => 993,
                'imap_encryption' => 'ssl',
                'imap_username' => 'info@chepizzact.it',
                'imap_password' => '',
                // Destinatari notifiche ordine (virgola/spazio/punto e virgola)
                'order_notify_admin_emails' => 'chepizza.ct@gmail.com',
                'order_notify_kitchen_emails' => 'chepizza.ct@gmail.com',
            ],
        ];

        foreach ($settings as $key => $value) {
            RestaurantSetting::setValue($key, $value);
        }
    }
}

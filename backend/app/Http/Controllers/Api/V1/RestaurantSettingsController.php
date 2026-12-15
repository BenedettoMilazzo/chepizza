<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Traits\ApiResponse;
use App\Models\DeliveryZone;
use App\Models\OpeningHour;
use App\Models\RestaurantSetting;
use App\Support\HomeTemplateDefaults;
use Illuminate\Http\JsonResponse;

class RestaurantSettingsController extends Controller
{
    use ApiResponse;

    public function show(): JsonResponse
    {
        $settings = RestaurantSetting::query()->pluck('value', 'key')->toArray();

        $storedHome = $settings['home_template'] ?? null;
        $settings['home_template'] = HomeTemplateDefaults::merge(is_array($storedHome) ? $storedHome : null);

        $settings = $this->stripPublicSecrets($settings);

        $openingHours = OpeningHour::query()
            ->orderBy('day_of_week')
            ->get(['day_of_week', 'opens_at', 'closes_at', 'is_closed']);

        $deliveryZones = DeliveryZone::query()
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->get(['id', 'name', 'type', 'postal_codes', 'min_order_amount', 'delivery_fee']);

        return $this->success([
            'settings' => $settings,
            'opening_hours' => $openingHours,
            'delivery_zones' => $deliveryZones,
        ]);
    }

    /**
     * Remove secret fields from the public settings payload.
     *
     * @param  array<string, mixed>  $settings
     * @return array<string, mixed>
     */
    private function stripPublicSecrets(array $settings): array
    {
        $secretKeys = [
            'openai' => ['api_key'],
            'google' => ['maps_key', 'oauth_client_secret', 'recaptcha_secret', 'calendar_api_key', 'translation_key'],
            'email' => ['smtp_password', 'imap_password'],
            'getresponse' => ['api_key'],
            'mailchimp' => ['api_key'],
            'meta' => ['app_secret', 'page_token', 'instagram_token'],
            'payments' => ['paypal_secret', 'nexi_secret', 'stripe_secret'],
            'telegram' => ['bot_token'],
            'elencomenu' => ['api_token'],
        ];

        foreach ($secretKeys as $group => $fields) {
            if (! isset($settings[$group]) || ! is_array($settings[$group])) {
                continue;
            }
            foreach ($fields as $field) {
                unset($settings[$group][$field]);
            }
        }

        return $settings;
    }
}

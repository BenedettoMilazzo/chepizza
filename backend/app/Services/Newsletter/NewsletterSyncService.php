<?php

namespace App\Services\Newsletter;

use App\Models\NewsletterSubscriber;
use App\Models\RestaurantSetting;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class NewsletterSyncService
{
    public function sync(NewsletterSubscriber $subscriber): void
    {
        $this->syncGetResponse($subscriber);
        $this->syncMailchimp($subscriber);
    }

    private function syncGetResponse(NewsletterSubscriber $subscriber): void
    {
        $cfg = RestaurantSetting::getValue('getresponse', []) ?: [];
        if (! is_array($cfg) || empty($cfg['sync']) || empty($cfg['api_key']) || empty($cfg['list_id'])) {
            return;
        }
        if ($cfg['api_key'] === '***') {
            return;
        }

        try {
            $response = Http::withHeaders([
                'X-Auth-Token' => 'api-key '.$cfg['api_key'],
                'Content-Type' => 'application/json',
            ])->timeout(8)->post('https://api.getresponse.com/v3/contacts', [
                'email' => $subscriber->email,
                'campaign' => ['campaignId' => $cfg['list_id']],
            ]);

            if ($response->successful() || $response->status() === 409) {
                $subscriber->forceFill(['synced_getresponse_at' => now()])->save();
            } else {
                Log::warning('GetResponse newsletter sync failed', [
                    'email' => $subscriber->email,
                    'status' => $response->status(),
                    'body' => $response->body(),
                ]);
            }
        } catch (\Throwable $e) {
            Log::warning('GetResponse newsletter sync exception', ['message' => $e->getMessage()]);
        }
    }

    private function syncMailchimp(NewsletterSubscriber $subscriber): void
    {
        $cfg = RestaurantSetting::getValue('mailchimp', []) ?: [];
        if (! is_array($cfg) || empty($cfg['sync']) || empty($cfg['api_key']) || empty($cfg['audience_id'])) {
            return;
        }
        if ($cfg['api_key'] === '***') {
            return;
        }

        $apiKey = (string) $cfg['api_key'];
        $parts = explode('-', $apiKey);
        $dc = $parts[1] ?? null;
        if (! $dc) {
            return;
        }

        $hash = md5(strtolower($subscriber->email));
        $url = "https://{$dc}.api.mailchimp.com/3.0/lists/{$cfg['audience_id']}/members/{$hash}";

        try {
            $response = Http::withBasicAuth('anystring', $apiKey)
                ->timeout(8)
                ->put($url, [
                    'email_address' => $subscriber->email,
                    'status_if_new' => 'subscribed',
                    'status' => 'subscribed',
                ]);

            if ($response->successful()) {
                $subscriber->forceFill(['synced_mailchimp_at' => now()])->save();
            } else {
                Log::warning('Mailchimp newsletter sync failed', [
                    'email' => $subscriber->email,
                    'status' => $response->status(),
                    'body' => $response->body(),
                ]);
            }
        } catch (\Throwable $e) {
            Log::warning('Mailchimp newsletter sync exception', ['message' => $e->getMessage()]);
        }
    }
}

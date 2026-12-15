<?php

namespace App\Services\Security;

use App\Models\RestaurantSetting;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;

class RecaptchaVerifier
{
    /**
     * Verify a reCAPTCHA token when keys are configured. Skips in local/dev if secret empty.
     */
    public function assertValid(?string $token, string $action = 'submit'): void
    {
        $google = $this->googleSettings();
        $secret = trim((string) ($google['recaptcha_secret'] ?? ''));
        $site = trim((string) ($google['recaptcha_site'] ?? ''));

        // Not configured → no-op (local/dev without keys).
        if ($secret === '' || $site === '') {
            return;
        }

        if (! $token) {
            throw ValidationException::withMessages([
                'recaptcha_token' => ['Completa la verifica anti-bot (reCAPTCHA).'],
            ]);
        }

        $response = Http::asForm()
            ->timeout(8)
            ->post('https://www.google.com/recaptcha/api/siteverify', [
                'secret' => $secret,
                'response' => $token,
            ]);

        if (! $response->ok()) {
            Log::warning('reCAPTCHA siteverify HTTP failure', ['status' => $response->status()]);
            throw ValidationException::withMessages([
                'recaptcha_token' => ['Verifica reCAPTCHA non disponibile. Riprova.'],
            ]);
        }

        $payload = $response->json() ?? [];
        if (empty($payload['success'])) {
            throw ValidationException::withMessages([
                'recaptcha_token' => ['Verifica reCAPTCHA fallita. Riprova.'],
            ]);
        }

        $version = (string) ($google['recaptcha_version'] ?? 'v3');
        if ($version === 'v3') {
            $minScore = (float) ($google['recaptcha_score'] ?? 0.5);
            $score = isset($payload['score']) ? (float) $payload['score'] : 0.0;
            if ($score < $minScore) {
                throw ValidationException::withMessages([
                    'recaptcha_token' => ['Verifica anti-bot non superata. Riprova.'],
                ]);
            }
            $expected = strtolower($action);
            $got = strtolower((string) ($payload['action'] ?? ''));
            if ($got !== '' && $expected !== '' && $got !== $expected) {
                Log::info('reCAPTCHA action mismatch', ['expected' => $expected, 'got' => $got]);
            }
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function googleSettings(): array
    {
        $row = RestaurantSetting::query()->where('key', 'google')->first();
        $value = $row?->value;

        return is_array($value) ? $value : [];
    }
}

<?php

namespace App\Services\Auth;

use App\Models\RestaurantSetting;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;

class GoogleIdTokenVerifier
{
    /**
     * @return array{sub: string, email: string, email_verified: bool, name?: string, given_name?: string, family_name?: string, picture?: string}
     */
    public function verify(string $idToken): array
    {
        $google = $this->googleSettings();
        if (empty($google['oauth_enabled'])) {
            throw ValidationException::withMessages([
                'id_token' => ['Login Google non abilitato.'],
            ]);
        }

        $clientId = trim((string) ($google['oauth_client_id'] ?? ''));
        if ($clientId === '') {
            throw ValidationException::withMessages([
                'id_token' => ['OAuth Google non configurato (client id mancante).'],
            ]);
        }

        $response = Http::timeout(8)->get('https://oauth2.googleapis.com/tokeninfo', [
            'id_token' => $idToken,
        ]);

        if (! $response->ok()) {
            throw ValidationException::withMessages([
                'id_token' => ['Token Google non valido o scaduto.'],
            ]);
        }

        $payload = $response->json() ?? [];
        $aud = (string) ($payload['aud'] ?? '');
        if ($aud !== $clientId) {
            throw ValidationException::withMessages([
                'id_token' => ['Token Google non riconosciuto per questa app.'],
            ]);
        }

        $email = strtolower(trim((string) ($payload['email'] ?? '')));
        if ($email === '') {
            throw ValidationException::withMessages([
                'id_token' => ['Account Google senza email.'],
            ]);
        }

        $verified = filter_var($payload['email_verified'] ?? false, FILTER_VALIDATE_BOOLEAN)
            || ($payload['email_verified'] ?? '') === 'true';

        if (! $verified) {
            throw ValidationException::withMessages([
                'id_token' => ['Email Google non verificata.'],
            ]);
        }

        return [
            'sub' => (string) ($payload['sub'] ?? ''),
            'email' => $email,
            'email_verified' => true,
            'name' => (string) ($payload['name'] ?? ''),
            'given_name' => (string) ($payload['given_name'] ?? ''),
            'family_name' => (string) ($payload['family_name'] ?? ''),
            'picture' => (string) ($payload['picture'] ?? ''),
        ];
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

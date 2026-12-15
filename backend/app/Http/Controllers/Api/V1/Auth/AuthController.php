<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Resources\UserResource;
use App\Http\Traits\ApiResponse;
use App\Models\User;
use App\Services\Auth\GoogleIdTokenVerifier;
use App\Services\Security\RecaptchaVerifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly RecaptchaVerifier $recaptcha,
        private readonly GoogleIdTokenVerifier $googleTokens,
    ) {}

    public function register(RegisterRequest $request): JsonResponse
    {
        $this->recaptcha->assertValid($request->input('recaptcha_token'), 'register');

        $user = User::create([
            'name' => $request->validated('name'),
            'email' => $request->validated('email'),
            'password' => $request->validated('password'),
            'phone' => $request->validated('phone'),
            'role' => UserRole::User,
        ]);

        $token = $user->createToken($request->input('device_name', 'spa'))->plainTextToken;

        return $this->success([
            'user' => new UserResource($user),
            'token' => $token,
            'token_type' => 'Bearer',
        ], 'Registrazione completata.', 201);
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $this->recaptcha->assertValid($request->input('recaptcha_token'), 'login');

        $key = 'login:'.strtolower($request->input('email')).'|'.$request->ip();

        if (RateLimiter::tooManyAttempts($key, 5)) {
            $seconds = RateLimiter::availableIn($key);

            return $this->error(
                'Troppi tentativi di accesso. Riprova tra '.$seconds.' secondi.',
                ['email' => ['Troppi tentativi.']],
                429
            );
        }

        $user = User::where('email', $request->validated('email'))->first();

        if (! $user || ! Hash::check($request->validated('password'), $user->password)) {
            RateLimiter::hit($key, 60);

            throw ValidationException::withMessages([
                'email' => ['Credenziali non valide.'],
            ]);
        }

        RateLimiter::clear($key);

        // Optional SPA session (cookie) when stateful domain matches
        Auth::guard('web')->login($user);

        $token = $user->createToken($request->input('device_name', 'spa'))->plainTextToken;

        return $this->success([
            'user' => new UserResource($user),
            'token' => $token,
            'token_type' => 'Bearer',
        ], 'Accesso effettuato.');
    }

    public function google(Request $request): JsonResponse
    {
        $data = $request->validate([
            'id_token' => ['required', 'string'],
            'device_name' => ['nullable', 'string', 'max:120'],
            'recaptcha_token' => ['nullable', 'string'],
        ]);

        $this->recaptcha->assertValid($data['recaptcha_token'] ?? null, 'google_login');

        $profile = $this->googleTokens->verify($data['id_token']);

        $user = null;
        if ($profile['sub'] !== '') {
            $user = User::query()->where('google_id', $profile['sub'])->first();
        }
        if (! $user) {
            $user = User::query()->where('email', $profile['email'])->first();
        }

        if ($user) {
            if (! $user->google_id && $profile['sub'] !== '') {
                $user->google_id = $profile['sub'];
                $user->save();
            }
        } else {
            $name = trim($profile['name'] ?: ($profile['given_name'].' '.$profile['family_name']));
            if ($name === '') {
                $name = Str::before($profile['email'], '@');
            }
            $user = User::create([
                'name' => $name,
                'first_name' => $profile['given_name'] ?: null,
                'last_name' => $profile['family_name'] ?: null,
                'email' => $profile['email'],
                'google_id' => $profile['sub'] ?: null,
                'password' => Str::password(32),
                'email_verified_at' => now(),
                'role' => UserRole::User,
            ]);
        }

        Auth::guard('web')->login($user);

        $token = $user->createToken($data['device_name'] ?? 'spa-google')->plainTextToken;

        return $this->success([
            'user' => new UserResource($user),
            'token' => $token,
            'token_type' => 'Bearer',
        ], 'Accesso Google effettuato.');
    }

    public function logout(Request $request): JsonResponse
    {
        $token = $request->user()?->currentAccessToken();

        if ($token && method_exists($token, 'delete')) {
            $token->delete();
        }

        Auth::guard('web')->logout();

        if ($request->hasSession()) {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return $this->success(null, 'Disconnessione effettuata.');
    }

    public function me(Request $request): JsonResponse
    {
        return $this->success(new UserResource($request->user()));
    }
}

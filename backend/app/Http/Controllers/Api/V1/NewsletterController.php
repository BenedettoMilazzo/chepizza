<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Traits\ApiResponse;
use App\Models\NewsletterSubscriber;
use App\Services\Newsletter\NewsletterSyncService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NewsletterController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly NewsletterSyncService $sync
    ) {}

    public function subscribe(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email', 'max:190'],
            'consent' => ['accepted'],
            'source' => ['nullable', 'string', 'max:40'],
        ]);

        $email = strtolower(trim($data['email']));

        $subscriber = NewsletterSubscriber::query()->firstOrNew(['email' => $email]);
        $wasNew = ! $subscriber->exists;

        $subscriber->fill([
            'source' => $data['source'] ?? 'site',
            'consent_at' => now(),
            'meta' => array_filter([
                'ip' => $request->ip(),
                'user_agent' => substr((string) $request->userAgent(), 0, 255),
            ]),
        ]);
        $subscriber->save();

        try {
            $this->sync->sync($subscriber->fresh());
        } catch (\Throwable $e) {
            // Iscrizione locale già ok; sync best-effort
        }

        return $this->success(
            ['email' => $email, 'created' => $wasNew],
            $wasNew ? 'Iscrizione completata.' : 'Sei già iscritto. Grazie!'
        );
    }
}

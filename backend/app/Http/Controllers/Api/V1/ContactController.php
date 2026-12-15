<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Traits\ApiResponse;
use App\Mail\ContactMessageMail;
use App\Services\Security\RecaptchaVerifier;
use App\Support\SmtpFromSettings;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

class ContactController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly RecaptchaVerifier $recaptcha
    ) {}

    public function send(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:190'],
            'phone' => ['nullable', 'string', 'max:40'],
            'subject' => ['nullable', 'string', 'max:160'],
            'message' => ['required', 'string', 'min:10', 'max:5000'],
            'privacy' => ['accepted'],
            'recaptcha_token' => ['nullable', 'string'],
        ]);

        $this->recaptcha->assertValid(
            isset($data['recaptcha_token']) ? (string) $data['recaptcha_token'] : null,
            'contact'
        );

        SmtpFromSettings::apply();

        $adminEmails = SmtpFromSettings::orderAdminEmails();
        $to = $adminEmails[0] ?? 'info@chepizzact.it';

        $payload = [
            'name' => trim($data['name']),
            'email' => strtolower(trim($data['email'])),
            'phone' => isset($data['phone']) ? trim((string) $data['phone']) : null,
            'subject' => trim((string) ($data['subject'] ?? '')) ?: 'Messaggio dal sito',
            'message' => trim($data['message']),
        ];

        try {
            Mail::to($to)->send(new ContactMessageMail($payload));
        } catch (Throwable $e) {
            Log::error('Contact form mail failed', [
                'message' => $e->getMessage(),
                'to' => $to,
            ]);

            return $this->error(
                'Invio non riuscito. Riprova più tardi o contattaci via WhatsApp.',
                null,
                502
            );
        }

        return $this->success(
            ['to' => $to],
            'Messaggio inviato. Ti risponderemo al più presto.'
        );
    }
}

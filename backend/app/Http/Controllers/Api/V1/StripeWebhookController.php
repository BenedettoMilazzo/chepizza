<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Traits\ApiResponse;
use App\Services\Payment\StripeWebhookService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Stripe\Exception\SignatureVerificationException;
use Stripe\Webhook;
use UnexpectedValueException;

class StripeWebhookController extends Controller
{
    use ApiResponse;

    public function __construct(protected StripeWebhookService $webhooks)
    {
    }

    public function __invoke(Request $request): JsonResponse
    {
        $payload = $request->getContent();
        $sigHeader = $request->header('Stripe-Signature');
        $secret = (string) config('services.stripe.webhook_secret');

        if ($secret === '') {
            // Allow local/testing path: accept JSON body when secret missing and APP_ENV local/testing
            if (! app()->environment(['local', 'testing'])) {
                return $this->error('Webhook Stripe non configurato.', null, 503);
            }

            $event = json_decode($payload, true);
            if (! is_array($event)) {
                return $this->error('Payload non valido.', null, 400);
            }

            $result = $this->webhooks->handle($event);

            return $this->success($result, $result['message'] ?? 'ok');
        }

        try {
            $event = Webhook::constructEvent($payload, (string) $sigHeader, $secret);
        } catch (UnexpectedValueException $e) {
            Log::warning('Stripe webhook invalid payload', ['error' => $e->getMessage()]);

            return $this->error('Payload non valido.', null, 400);
        } catch (SignatureVerificationException $e) {
            Log::warning('Stripe webhook signature failed', ['error' => $e->getMessage()]);

            return $this->error('Firma non valida.', null, 400);
        }

        $result = $this->webhooks->handle($event->toArray());

        return $this->success($result, $result['message'] ?? 'ok');
    }
}

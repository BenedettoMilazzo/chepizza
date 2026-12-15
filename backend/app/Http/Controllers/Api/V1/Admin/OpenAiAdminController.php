<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Traits\ApiResponse;
use App\Models\RestaurantSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class OpenAiAdminController extends Controller
{
    use ApiResponse;

    public function generateHtml(Request $request): JsonResponse
    {
        $data = $request->validate([
            'prompt' => ['required', 'string', 'max:4000'],
            'context' => ['nullable', 'string', 'max:500'],
            'current_html' => ['nullable', 'string', 'max:20000'],
        ]);

        $openai = RestaurantSetting::getValue('openai', []);
        if (! is_array($openai)) {
            $openai = [];
        }

        $key = trim((string) ($openai['api_key'] ?? ''));
        if ($key === '' || $key === '***') {
            return $this->error(
                'OpenAI non configurata. Imposta la API key in Impostazioni → OpenAI.',
                null,
                422
            );
        }

        if (array_key_exists('enabled', $openai) && ! $openai['enabled']) {
            return $this->error('OpenAI è disabilitata nelle Impostazioni.', null, 422);
        }

        $model = trim((string) ($openai['model'] ?? 'gpt-4o-mini')) ?: 'gpt-4o-mini';
        $context = trim((string) ($data['context'] ?? 'sito web pizzeria'));
        $current = trim((string) ($data['current_html'] ?? ''));

        $system = 'Sei un editor HTML per un sito di pizzeria. '
            .'Rispondi SOLO con HTML semantico pulito (paragrafi, titoli h2/h3, liste, link). '
            .'Niente markdown, niente spiegazioni, niente code fence.';

        $user = "Contesto: {$context}\n\nRichiesta:\n{$data['prompt']}";
        if ($current !== '') {
            $user .= "\n\nHTML attuale (puoi migliorarlo o sostituirlo):\n".$current;
        }

        $payload = [
            'model' => $model,
            'messages' => [
                ['role' => 'system', 'content' => $system],
                ['role' => 'user', 'content' => $user],
            ],
            'temperature' => 0.6,
        ];

        $headers = [
            'Authorization' => 'Bearer '.$key,
            'Content-Type' => 'application/json',
        ];
        $org = trim((string) ($openai['organization'] ?? ''));
        if ($org !== '') {
            $headers['OpenAI-Organization'] = $org;
        }

        try {
            $response = Http::timeout(60)
                ->withHeaders($headers)
                ->post('https://api.openai.com/v1/chat/completions', $payload);

            if (! $response->successful()) {
                $message = (string) data_get($response->json(), 'error.message', 'HTTP '.$response->status());
                Log::warning('OpenAI generateHtml failed', ['status' => $response->status(), 'message' => $message]);

                return $this->error('OpenAI: '.$message, null, 502);
            }

            $html = trim((string) data_get($response->json(), 'choices.0.message.content', ''));
            $html = preg_replace('/^```(?:html)?\s*/i', '', $html) ?? $html;
            $html = preg_replace('/\s*```$/', '', $html) ?? $html;
            $html = trim($html);

            if ($html === '') {
                return $this->error('OpenAI non ha restituito HTML.', null, 502);
            }

            return $this->success(['html' => $html], 'HTML generato.');
        } catch (Throwable $e) {
            Log::warning('OpenAI generateHtml exception', ['message' => $e->getMessage()]);

            return $this->error('Chiamata OpenAI non riuscita.', null, 502);
        }
    }
}

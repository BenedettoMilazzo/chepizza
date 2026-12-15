<?php

namespace App\Services\Google;

use App\Models\RestaurantSetting;
use App\Models\TranslationCache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class GoogleTranslationService
{
    /**
     * @param  list<string>  $texts
     * @return list<string>
     */
    public function translate(array $texts, string $target = 'en', string $source = 'it'): array
    {
        $target = strtolower(trim($target));
        $source = strtolower(trim($source));
        if ($target === '' || $target === $source || $texts === []) {
            return array_values($texts);
        }

        $normalized = array_map(fn ($t) => trim((string) $t), $texts);
        $out = [];
        $missing = [];
        $missingIndex = [];

        foreach ($normalized as $i => $text) {
            if ($text === '') {
                $out[$i] = '';
                continue;
            }
            $hash = hash('sha256', $text);
            $cached = TranslationCache::query()
                ->where('source_hash', $hash)
                ->where('source_lang', $source)
                ->where('target_lang', $target)
                ->value('translated_text');
            if ($cached !== null) {
                $out[$i] = $cached;
            } else {
                $missing[] = $text;
                $missingIndex[] = $i;
            }
        }

        if ($missing === []) {
            ksort($out);

            return array_values($out);
        }

        $key = $this->apiKey();
        if ($key === '') {
            foreach ($missingIndex as $j => $i) {
                $out[$i] = $missing[$j];
            }
            ksort($out);

            return array_values($out);
        }

        try {
            $response = Http::timeout(20)
                ->asJson()
                ->withHeaders([
                    'Referer' => 'https://chepizzact.com/',
                    'Origin' => 'https://chepizzact.com',
                ])
                ->post('https://translation.googleapis.com/language/translate/v2?key='.urlencode($key), [
                    'q' => $missing,
                    'source' => $source,
                    'target' => $target,
                    'format' => 'text',
                ]);

            if (! $response->successful()) {
                Log::warning('Google Translation API error', [
                    'status' => $response->status(),
                    'body' => $response->body(),
                ]);
                foreach ($missingIndex as $j => $i) {
                    $out[$i] = $missing[$j];
                }
                ksort($out);

                return array_values($out);
            }

            $translations = $response->json('data.translations') ?? [];
            foreach ($missingIndex as $j => $i) {
                $translated = (string) ($translations[$j]['translatedText'] ?? $missing[$j]);
                $out[$i] = html_entity_decode($translated, ENT_QUOTES | ENT_HTML5, 'UTF-8');
                TranslationCache::query()->updateOrCreate(
                    [
                        'source_hash' => hash('sha256', $missing[$j]),
                        'source_lang' => $source,
                        'target_lang' => $target,
                    ],
                    [
                        'source_text' => $missing[$j],
                        'translated_text' => $out[$i],
                    ]
                );
            }
        } catch (\Throwable $e) {
            Log::warning('Google Translation exception', ['message' => $e->getMessage()]);
            foreach ($missingIndex as $j => $i) {
                $out[$i] = $missing[$j];
            }
        }

        ksort($out);

        return array_values($out);
    }

    private function apiKey(): string
    {
        $google = RestaurantSetting::getValue('google', []);
        $google = is_array($google) ? $google : [];

        return trim((string) ($google['translation_key'] ?? ''));
    }
}

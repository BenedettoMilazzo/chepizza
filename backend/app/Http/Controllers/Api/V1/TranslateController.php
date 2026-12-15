<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Traits\ApiResponse;
use App\Services\Google\GoogleTranslationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TranslateController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly GoogleTranslationService $translator
    ) {}

    public function translate(Request $request): JsonResponse
    {
        $data = $request->validate([
            'target' => ['required', 'string', 'in:en,it,de,fr,es'],
            'source' => ['nullable', 'string', 'in:it,en'],
            'texts' => ['required', 'array', 'min:1', 'max:80'],
            'texts.*' => ['nullable', 'string', 'max:2000'],
        ]);

        $source = $data['source'] ?? 'it';
        $target = $data['target'];
        $texts = array_values($data['texts']);

        if ($target === $source) {
            return $this->success(['translations' => $texts, 'cached' => true]);
        }

        $translations = $this->translator->translate($texts, $target, $source);

        return $this->success([
            'translations' => $translations,
            'target' => $target,
            'source' => $source,
        ]);
    }
}

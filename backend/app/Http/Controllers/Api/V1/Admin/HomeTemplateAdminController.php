<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Traits\ApiResponse;
use App\Models\RestaurantSetting;
use App\Support\HomeTemplateDefaults;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class HomeTemplateAdminController extends Controller
{
    use ApiResponse;

    public function show(): JsonResponse
    {
        $stored = RestaurantSetting::getValue('home_template');
        $template = HomeTemplateDefaults::merge(is_array($stored) ? $stored : null);

        return $this->success($template);
    }

    public function update(Request $request): JsonResponse
    {
        $data = $request->validate([
            'version' => ['sometimes', 'integer', 'min:1'],
            'chrome' => ['sometimes', 'array'],
            'chrome.topbar' => ['sometimes', 'array'],
            'chrome.navbar' => ['sometimes', 'array'],
            'chrome.footer' => ['sometimes', 'array'],
            'sections' => ['sometimes', 'array'],
            'sections.*.id' => ['required_with:sections', 'string', 'max:64'],
            'sections.*.enabled' => ['sometimes', 'boolean'],
            'sections.*.sort' => ['sometimes', 'integer'],
            'sections.*.label' => ['sometimes', 'nullable', 'string', 'max:120'],
            'sections.*.content' => ['sometimes', 'array'],
            'newsletter' => ['sometimes', 'array'],
        ]);

        $stored = RestaurantSetting::getValue('home_template');
        $current = HomeTemplateDefaults::merge(is_array($stored) ? $stored : null);

        if (isset($data['version'])) {
            $current['version'] = (int) $data['version'];
        }
        if (isset($data['chrome']) && is_array($data['chrome'])) {
            $current['chrome'] = array_replace_recursive($current['chrome'], $data['chrome']);
            // Link lists must be replaced wholesale — array_replace_recursive keeps
            // leftover default items (e.g. Contatti) when the client removes rows.
            // Empty arrays are intentional (user removed every voice).
            if (array_key_exists('links', $data['chrome']['navbar'] ?? []) && is_array($data['chrome']['navbar']['links'])) {
                $current['chrome']['navbar']['links'] = $this->normalizeChromeLinks($data['chrome']['navbar']['links']);
            }
            if (array_key_exists('quick_links', $data['chrome']['footer'] ?? []) && is_array($data['chrome']['footer']['quick_links'])) {
                $current['chrome']['footer']['quick_links'] = $this->normalizeChromeLinks($data['chrome']['footer']['quick_links']);
            }
            if (array_key_exists('account_links', $data['chrome']['footer'] ?? []) && is_array($data['chrome']['footer']['account_links'])) {
                $current['chrome']['footer']['account_links'] = $this->normalizeChromeLinks($data['chrome']['footer']['account_links']);
            }
            if (isset($data['chrome']['footer']['column_order']) && is_array($data['chrome']['footer']['column_order'])) {
                $current['chrome']['footer']['column_order'] = array_values($data['chrome']['footer']['column_order']);
            }
        }
        if (isset($data['newsletter']) && is_array($data['newsletter'])) {
            $current['newsletter'] = array_replace_recursive($current['newsletter'], $data['newsletter']);
        }
        if (isset($data['sections']) && is_array($data['sections'])) {
            $byId = [];
            foreach ($current['sections'] as $section) {
                $byId[$section['id']] = $section;
            }
            foreach ($data['sections'] as $section) {
                if (! is_array($section) || empty($section['id'])) {
                    continue;
                }
                $id = (string) $section['id'];
                if (! isset($byId[$id])) {
                    $byId[$id] = $section;
                    continue;
                }
                $byId[$id] = array_replace_recursive($byId[$id], $section);
                if (isset($section['content']) && is_array($section['content'])) {
                    $byId[$id]['content'] = $section['content'];
                }
                if (array_key_exists('enabled', $section)) {
                    $byId[$id]['enabled'] = (bool) $section['enabled'];
                }
                if (isset($section['sort'])) {
                    $byId[$id]['sort'] = (int) $section['sort'];
                }
                if (isset($section['label'])) {
                    $byId[$id]['label'] = $section['label'];
                }
            }
            $sections = array_values($byId);
            usort($sections, fn ($a, $b) => ((int) ($a['sort'] ?? 0)) <=> ((int) ($b['sort'] ?? 0)));
            $current['sections'] = $sections;
        }

        RestaurantSetting::setValue('home_template', $current);

        // Return the saved payload as-is (already merged above before applying
        // client link lists). Avoid a second merge pass that could confuse clients.
        return $this->success($current, 'Template home aggiornato.');
    }

    public function upload(Request $request): JsonResponse
    {
        $data = $request->validate([
            'image' => ['required', 'image', 'max:5120'],
            'slot' => ['nullable', 'string', 'max:64'],
        ]);

        $slot = preg_replace('/[^a-z0-9_\-]/i', '', (string) ($data['slot'] ?? 'section')) ?: 'section';
        $path = $request->file('image')->store('home/'.$slot, 'public');

        return $this->success([
            'slot' => $slot,
            'path' => $path,
            'url' => asset('storage/'.$path),
        ], 'Immagine caricata.', 201);
    }

    public function reset(): JsonResponse
    {
        $defaults = HomeTemplateDefaults::all();
        RestaurantSetting::setValue('home_template', $defaults);

        return $this->success($defaults, 'Template ripristinato ai valori di default.');
    }

    /**
     * Normalize chrome link rows: keep label/path, coerce enabled to bool.
     * Empty input yields empty list (all voices removed).
     *
     * @param  array<int, mixed>  $links
     * @return array<int, array{label: string, path: string, enabled: bool}>
     */
    private function normalizeChromeLinks(array $links): array
    {
        $out = [];
        foreach ($links as $link) {
            if (! is_array($link)) {
                continue;
            }
            $out[] = [
                'label' => (string) ($link['label'] ?? ''),
                'path' => (string) ($link['path'] ?? '/'),
                'enabled' => array_key_exists('enabled', $link)
                    ? filter_var($link['enabled'], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE) ?? (bool) $link['enabled']
                    : true,
            ];
        }

        return array_values($out);
    }
}

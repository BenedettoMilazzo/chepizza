<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Traits\ApiResponse;
use App\Models\OpeningHour;
use App\Models\RestaurantSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class SettingsAdminController extends Controller
{
    use ApiResponse;

    /**
     * Nested secret fields masked on admin GET (leave-blank / *** to keep).
     * Google API keys/codes are returned in clear so the eye toggle can show them.
     */
    private array $secretPaths = [
        'email.smtp_password',
        'email.imap_password',
        'getresponse.api_key',
        'mailchimp.api_key',
        'meta.app_secret',
        'meta.page_token',
        'meta.instagram_token',
        'payments.paypal_secret',
        'payments.nexi_secret',
        'payments.stripe_secret',
        'telegram.bot_token',
        'openai.api_key',
        'elencomenu.api_token',
    ];

    public function show(): JsonResponse
    {
        $settings = RestaurantSetting::query()->pluck('value', 'key')->toArray();
        $settings = $this->maskSecrets($settings);

        $openingHours = OpeningHour::query()
            ->orderBy('day_of_week')
            ->get(['day_of_week', 'opens_at', 'closes_at', 'is_closed']);

        return $this->success([
            'settings' => $settings,
            'opening_hours' => $openingHours,
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $data = $request->validate([
            'settings' => ['required', 'array'],
            'opening_hours' => ['sometimes', 'array'],
            'opening_hours.*.day_of_week' => ['required_with:opening_hours', 'integer', 'min:0', 'max:6'],
            'opening_hours.*.opens_at' => ['nullable', 'string'],
            'opening_hours.*.closes_at' => ['nullable', 'string'],
            'opening_hours.*.is_closed' => ['sometimes', 'boolean'],
        ]);

        DB::transaction(function () use ($data) {
            foreach ($data['settings'] as $key => $value) {
                if (! is_string($key) || $key === '') {
                    continue;
                }
                $value = $this->mergeSecrets($key, $value);
                RestaurantSetting::setValue($key, $value);
            }

            if (! empty($data['opening_hours'])) {
                foreach ($data['opening_hours'] as $row) {
                    OpeningHour::query()->updateOrCreate(
                        ['day_of_week' => $row['day_of_week']],
                        [
                            'opens_at' => $row['opens_at'] ?? null,
                            'closes_at' => $row['closes_at'] ?? null,
                            'is_closed' => (bool) ($row['is_closed'] ?? false),
                        ]
                    );
                }
            }
        });

        $settings = RestaurantSetting::query()->pluck('value', 'key')->toArray();
        $settings = $this->maskSecrets($settings);
        $openingHours = OpeningHour::query()
            ->orderBy('day_of_week')
            ->get(['day_of_week', 'opens_at', 'closes_at', 'is_closed']);

        return $this->success([
            'settings' => $settings,
            'opening_hours' => $openingHours,
        ], 'Impostazioni aggiornate.');
    }

    public function uploadBranding(Request $request, string $slot): JsonResponse
    {
        $allowed = [
            'navbar',
            'footer',
            'sidebar',
            'fallback',
            'favicon',
            'breadcrumb',
            'og_image',
            'twitter_image',
            'payment_cards',
        ];
        if (! in_array($slot, $allowed, true)) {
            return $this->error('Slot branding non valido.', null, 422);
        }

        $request->validate([
            'image' => ['required', 'file', 'max:4096', 'mimes:jpg,jpeg,png,webp,svg,ico,gif'],
        ]);

        $path = $request->file('image')->store("branding/{$slot}", 'public');
        // Relative /storage path — FE resolves via mediaUrl (local :8000) or same-origin (prod).
        $relativeUrl = '/storage/'.$path;

        $branding = RestaurantSetting::getValue('branding', []) ?: [];
        if (! is_array($branding)) {
            $branding = [];
        }
        $previous = isset($branding[$slot]) && is_array($branding[$slot]) ? $branding[$slot] : [];
        $entry = [
            'path' => $path,
            'url' => $relativeUrl,
        ];
        // Preserve per-slot display height when replacing the image file.
        if (isset($previous['height']) && is_numeric($previous['height'])) {
            $entry['height'] = (int) $previous['height'];
        }
        $branding[$slot] = $entry;
        RestaurantSetting::setValue('branding', $branding);

        return $this->success([
            'slot' => $slot,
            'path' => $path,
            'url' => $relativeUrl,
            'absolute_url' => url('storage/'.$path),
            'branding' => $branding,
        ], 'Logo aggiornato.');
    }

    public function generateSeoFiles(Request $request): JsonResponse
    {
        $data = $request->validate([
            'which' => ['sometimes', 'string', 'in:sitemap,robots,both'],
        ]);
        $which = $data['which'] ?? 'both';

        $webRoot = $this->resolvePublicWebRoot();
        if ($webRoot === null || ! is_dir($webRoot) || ! is_writable($webRoot)) {
            return $this->error(
                'Directory pubblica non scrivibile (sitemap/robots). Controlla i permessi di public_html.',
                ['web_root' => $webRoot],
                500
            );
        }

        $seo = RestaurantSetting::getValue('seo', []);
        if (! is_array($seo)) {
            $seo = [];
        }
        $base = rtrim((string) ($seo['canonical'] ?? config('app.url') ?? 'https://www.chepizzact.com'), '/');
        if ($base === '') {
            $base = 'https://www.chepizzact.com';
        }

        $out = [
            'sitemap_url' => null,
            'robots_url' => null,
            'sitemap_path' => null,
            'robots_path' => null,
            'web_root' => $webRoot,
        ];

        if (in_array($which, ['sitemap', 'both'], true)) {
            $paths = [
                '/',
                '/menu',
                '/prenota',
                '/offerte',
                '/chi-siamo',
                '/contatti',
                '/delivery',
                '/faq',
                '/privacy',
                '/cookie-policy',
                '/termini-e-condizioni',
            ];

            try {
                $productSlugs = \App\Models\Product::query()
                    ->where('is_available', true)
                    ->orderBy('id')
                    ->limit(500)
                    ->pluck('slug')
                    ->filter()
                    ->values()
                    ->all();
                foreach ($productSlugs as $slug) {
                    $paths[] = '/menu/'.ltrim((string) $slug, '/');
                }
            } catch (\Throwable $e) {
                // keep static paths only
            }

            try {
                $categorySlugs = \App\Models\Category::query()
                    ->where('is_active', true)
                    ->orderBy('sort_order')
                    ->pluck('slug')
                    ->filter()
                    ->values()
                    ->all();
                foreach ($categorySlugs as $slug) {
                    $paths[] = '/menu?category='.rawurlencode((string) $slug);
                }
            } catch (\Throwable $e) {
                // ignore
            }

            $paths = array_values(array_unique($paths));
            $today = now()->toDateString();
            $xml = '<?xml version="1.0" encoding="UTF-8"?>'."\n";
            $xml .= '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'."\n";
            foreach ($paths as $path) {
                $loc = str_starts_with($path, 'http') ? $path : $base.$path;
                // Query strings in sitemap: encode & 
                $loc = htmlspecialchars($loc, ENT_XML1 | ENT_QUOTES, 'UTF-8');
                $priority = $path === '/' ? '1.0' : (str_starts_with($path, '/menu') ? '0.8' : '0.6');
                $xml .= "  <url>\n";
                $xml .= "    <loc>{$loc}</loc>\n";
                $xml .= "    <lastmod>{$today}</lastmod>\n";
                $xml .= "    <changefreq>weekly</changefreq>\n";
                $xml .= "    <priority>{$priority}</priority>\n";
                $xml .= "  </url>\n";
            }
            $xml .= '</urlset>'."\n";

            $sitemapPath = $webRoot.DIRECTORY_SEPARATOR.'sitemap.xml';
            if (file_put_contents($sitemapPath, $xml) === false) {
                return $this->error('Impossibile scrivere sitemap.xml.', null, 500);
            }
            $this->mirrorSeoFile($webRoot, 'sitemap.xml', $xml);
            $sitemapUrl = $base.'/sitemap.xml';
            $seo['sitemap_url'] = $sitemapUrl;
            RestaurantSetting::setValue('seo', $seo);
            $out['sitemap_url'] = $sitemapUrl;
            $out['sitemap_path'] = $sitemapPath;
        }

        if (in_array($which, ['robots', 'both'], true)) {
            $sitemapUrl = (string) ($seo['sitemap_url'] ?? ($base.'/sitemap.xml'));
            $robotsFlag = strtolower((string) ($seo['robots'] ?? 'index,follow'));
            $lines = [
                'User-agent: *',
            ];
            if (str_contains($robotsFlag, 'noindex')) {
                $lines[] = 'Disallow: /';
            } else {
                $lines[] = 'Allow: /';
                $lines[] = 'Disallow: /admin';
                $lines[] = 'Disallow: /api';
                $lines[] = 'Disallow: /checkout';
                $lines[] = 'Disallow: /carrello';
                $lines[] = 'Disallow: /account';
                $lines[] = 'Disallow: /login';
                $lines[] = 'Disallow: /registrazione';
            }
            $lines[] = '';
            $lines[] = 'Sitemap: '.$sitemapUrl;
            $lines[] = '';

            $robotsBody = implode("\n", $lines);
            $robotsPath = $webRoot.DIRECTORY_SEPARATOR.'robots.txt';
            if (file_put_contents($robotsPath, $robotsBody) === false) {
                return $this->error('Impossibile scrivere robots.txt.', null, 500);
            }
            $this->mirrorSeoFile($webRoot, 'robots.txt', $robotsBody);
            $out['robots_url'] = $base.'/robots.txt';
            $out['robots_path'] = $robotsPath;
        }

        return $this->success($out, 'File SEO generati.');
    }

    /** Best-effort copy into Laravel public/ when web root is public_html. */
    private function mirrorSeoFile(string $webRoot, string $filename, string $contents): void
    {
        $laravelPublic = realpath(public_path()) ?: public_path();
        $webReal = realpath($webRoot) ?: $webRoot;
        if ($laravelPublic === $webReal || ! is_dir($laravelPublic) || ! is_writable($laravelPublic)) {
            return;
        }
        @file_put_contents($laravelPublic.DIRECTORY_SEPARATOR.$filename, $contents);
    }

    /**
     * Resolve the public web root that serves static files (prod: public_html).
     * Prefer the SPA docroot — never write sitemap/robots into Laravel's public/
     * when public_html is the real Apache/Nginx document root.
     */
    private function resolvePublicWebRoot(): ?string
    {
        $candidates = [
            dirname(base_path()).DIRECTORY_SEPARATOR.'public_html',
            base_path('../public_html'),
            base_path('../../public_html'),
            public_path(),
        ];

        // 1) SPA docroot (spa.html) — production public_html
        foreach ($candidates as $dir) {
            $real = realpath($dir) ?: $dir;
            if (is_dir($real) && is_file($real.DIRECTORY_SEPARATOR.'spa.html')) {
                return $real;
            }
        }

        // 2) Directory named public_html
        foreach ($candidates as $dir) {
            $real = realpath($dir) ?: $dir;
            if (! is_dir($real)) {
                continue;
            }
            $base = basename(rtrim(str_replace('\\', '/', $real), '/'));
            if ($base === 'public_html') {
                return $real;
            }
        }

        // 3) Writable fallback (local artisan serve)
        foreach ($candidates as $dir) {
            $real = realpath($dir) ?: $dir;
            if (is_dir($real) && is_writable($real)) {
                return $real;
            }
        }

        return null;
    }

    private function maskSecrets(array $settings): array
    {
        foreach ($this->secretPaths as $path) {
            [$root, $field] = array_pad(explode('.', $path, 2), 2, null);
            if (! $field || ! isset($settings[$root]) || ! is_array($settings[$root])) {
                continue;
            }
            if (! empty($settings[$root][$field])) {
                $settings[$root][$field] = '***';
                $settings[$root][$field.'_set'] = true;
            }
        }

        return $settings;
    }

    private function mergeSecrets(string $key, mixed $value): mixed
    {
        if (! is_array($value)) {
            return $value;
        }
        $existing = RestaurantSetting::getValue($key, []);
        if (! is_array($existing)) {
            $existing = [];
        }
        foreach ($value as $field => $fieldValue) {
            if ($fieldValue === '***' || $fieldValue === '' || str_ends_with((string) $field, '_set')) {
                if ($fieldValue === '***' && array_key_exists($field, $existing)) {
                    $value[$field] = $existing[$field];
                } elseif ($fieldValue === '' && array_key_exists($field, $existing) && $this->isSecretField($key, $field)) {
                    $value[$field] = $existing[$field];
                }
                unset($value[$field.'_set']);
            }
        }

        return $value;
    }

    private function isSecretField(string $root, string $field): bool
    {
        return in_array("{$root}.{$field}", $this->secretPaths, true);
    }
}

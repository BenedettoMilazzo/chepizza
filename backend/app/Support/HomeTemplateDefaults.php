<?php

namespace App\Support;

class HomeTemplateDefaults
{
    public static function all(): array
    {
        return [
            'version' => 1,
            'chrome' => self::chrome(),
            'sections' => self::sections(),
            'newsletter' => self::newsletter(),
        ];
    }

    public static function chrome(): array
    {
        return [
            'topbar' => [
                'show' => true,
                'show_address' => true,
                'show_email' => true,
                'show_hours' => true,
                'show_social' => true,
                'show_follow' => true,
                'hours_label' => 'Aperti ogni sera',
                'follow_label' => 'Follow Us',
                'address_text' => '',
                'facebook_url' => 'https://www.facebook.com/chepizzact',
                'instagram_url' => 'https://www.instagram.com/chepizzact/',
                'whatsapp_url' => 'https://wa.me/393425519833',
                'phone_url' => 'tel:+393425519833',
            ],
            'navbar' => [
                'cta_label' => 'Ordina ora',
                'cta_link' => '/menu',
                'phone_subtitle' => 'Consegna in 25 minuti!',
                'search_placeholder' => 'Cerca pizza, burger...',
                'show_search' => true,
                'show_phone' => true,
                'show_cart' => true,
                'show_cta' => true,
                'links' => [
                    ['label' => 'Home', 'path' => '/', 'enabled' => true],
                    ['label' => 'Menu', 'path' => '/menu', 'enabled' => true],
                    ['label' => 'Prenota', 'path' => '/prenota', 'enabled' => true],
                    ['label' => 'Offerte', 'path' => '/offerte', 'enabled' => true],
                    ['label' => 'Delivery', 'path' => '/delivery', 'enabled' => true],
                    ['label' => 'Chi siamo', 'path' => '/chi-siamo', 'enabled' => true],
                    ['label' => 'Contatti', 'path' => '/contatti', 'enabled' => true],
                ],
            ],
            'footer' => [
                'about_text' => 'Passione, professionalità e cortesia. Asporto e delivery a Catania.',
                'collaborate_text' => 'Vuoi ordinare o collaborare?',
                'column_order' => ['brand', 'quick_links', 'account', 'contacts', 'order', 'app'],
                'show_quick_links' => true,
                'show_account' => true,
                'show_address' => true,
                'show_contacts' => true,
                'show_order' => true,
                'show_social' => true,
                'show_payment_cards' => true,
                'payment_cards_image' => '',
                'payment_cards_image_height' => 65,
                'copyright_html' => '© Copyright {year} <a href="/">Che Pizza!</a>. Tutti i diritti riservati.',
                'copyright_extra' => '',
                'quick_links_title' => 'Quick Links',
                'account_title' => 'Il mio account',
                'address_title' => 'Indirizzo:',
                'order_title' => 'Ordina online',
                'hours_title' => 'Orari:',
                'order_subtitle' => 'Dal menu o da WhatsApp',
                'support_title' => 'Centro assistenza 24/7',
                'support_phone' => '+39 342 551 9833',
                'facebook_url' => 'https://www.facebook.com/chepizzact',
                'instagram_url' => 'https://www.instagram.com/chepizzact/',
                'whatsapp_url' => 'https://wa.me/393425519833',
                'phone_url' => 'tel:+393425519833',
                'show_app_download' => true,
                'play_store_url' => 'https://play.google.com/store/apps/details?id=it.webapp.chepizza&hl=it',
                'apple_store_url' => 'https://apps.apple.com/it/app/che-pizza-catania/id6756180036',
                'app_download_label' => 'Scarica l\'app',
                // Empty = public footer uses profile address + opening hours fallback.
                'contact_rows' => [],
                'quick_links' => [
                    ['label' => 'Menu', 'path' => '/menu', 'enabled' => true],
                    ['label' => 'Prenota', 'path' => '/prenota', 'enabled' => true],
                    ['label' => 'Chi siamo', 'path' => '/chi-siamo', 'enabled' => true],
                    ['label' => 'Offerte', 'path' => '/offerte', 'enabled' => true],
                    ['label' => 'Delivery', 'path' => '/delivery', 'enabled' => true],
                    ['label' => 'Contatti', 'path' => '/contatti', 'enabled' => true],
                    ['label' => 'Privacy', 'path' => '/privacy', 'enabled' => true],
                    ['label' => 'Termini', 'path' => '/termini-e-condizioni', 'enabled' => true],
                ],
                'account_links' => [
                    ['label' => 'Accedi', 'path' => '/login', 'enabled' => true],
                    ['label' => 'Registrati', 'path' => '/registrazione', 'enabled' => true],
                    ['label' => 'Il mio profilo', 'path' => '/account', 'enabled' => true],
                    ['label' => 'Preferiti', 'path' => '/account/preferiti', 'enabled' => true],
                    ['label' => 'Carrello', 'path' => '/carrello', 'enabled' => true],
                    ['label' => 'FAQ', 'path' => '/faq', 'enabled' => true],
                ],
            ],
        ];
    }

    public static function newsletter(): array
    {
        return [
            'enabled' => true,
            'eyebrow' => 'Newsletter',
            'title' => 'Resta aggiornato sulle offerte',
            'subtitle' => 'Iscriviti e ricevi promozioni, novità del menu e news da Che Pizza Catania.',
            'placeholder' => 'La tua email',
            'button_label' => 'Iscriviti',
            'privacy_text' => 'Acconsento al trattamento dei dati per finalità di marketing.',
            'success_message' => 'Iscrizione completata! Controlla la tua casella.',
            'bg_image' => null,
        ];
    }

    public static function sections(): array
    {
        return [
            [
                'id' => 'hero',
                'enabled' => true,
                'sort' => 10,
                'label' => 'Hero slider',
                'content' => [
                    'slides' => [
                        [
                            'eyebrow' => 'Fast food',
                            'kicker' => 'croccante, ogni morso un gusto',
                            'title_line1' => 'Pizza',
                            'title_line2' => 'deliziosa',
                            'watermark' => 'PIZZA',
                            'image' => 'assets/brand/gallery-pizza.webp',
                            'alt' => 'Pizza Che Pizza Catania',
                            'offer' => '-20%',
                            'link' => '/menu',
                            'query_params' => ['category' => 'pizze-classiche'],
                        ],
                        [
                            'eyebrow' => 'Fast food',
                            'kicker' => 'croccante, ogni morso un gusto',
                            'title_line1' => 'Burger',
                            'title_line2' => 'special',
                            'watermark' => 'BURGER',
                            'image' => 'assets/brand/feature-burger.webp',
                            'alt' => 'Hamburger Che Pizza',
                            'offer' => 'HOT',
                            'link' => '/menu',
                            'query_params' => ['category' => 'hamburger'],
                        ],
                        [
                            'eyebrow' => 'Fast food',
                            'kicker' => 'croccante, ogni morso un gusto',
                            'title_line1' => 'Senza',
                            'title_line2' => 'glutine',
                            'watermark' => 'FRESH',
                            'image' => 'assets/brand/feature-celiaci.webp',
                            'alt' => 'Pizze senza glutine',
                            'offer' => 'GF',
                            'link' => '/menu',
                            'query_params' => ['category' => 'senza-glutine'],
                        ],
                    ],
                    'features' => [
                        ['icon' => 'bi-award', 'title' => 'Qualità top', 'text' => 'Ingredienti freschi e selezionati ogni giorno.'],
                        ['icon' => 'bi-journal-richtext', 'title' => 'Ricette originali', 'text' => 'Classiche, gourmet, senza glutine e bordo ripieno.'],
                        ['icon' => 'bi-lightning-charge', 'title' => 'Consegna veloce', 'text' => 'Delivery a Catania e asporto in Via Padova.'],
                    ],
                ],
            ],
            [
                'id' => 'popular_categories',
                'enabled' => true,
                'sort' => 20,
                'label' => 'Popular Food Items',
                'content' => [
                    'eyebrow' => 'croccante, ogni morso un gusto',
                    'title' => 'Popular Food Items',
                ],
            ],
            [
                'id' => 'today_best_sale',
                'enabled' => true,
                'sort' => 30,
                'label' => 'Today best sale / Combo',
                'content' => [
                    'badge' => 'Save 20%',
                    'eyebrow' => 'croccante, ogni morso un gusto',
                    'title' => 'Combo in offerta −20%',
                    'cta_label' => 'Ordina ora',
                    'cta_link' => '/menu',
                ],
            ],
            [
                'id' => 'offer_band',
                'enabled' => true,
                'sort' => 40,
                'label' => 'Super deliziosa',
                'content' => [
                    'eyebrow' => 'croccante, ogni morso un gusto',
                    'title_line1' => 'Super',
                    'title_line2' => 'deliziosa',
                    'text' => 'Ingredienti freschi, impasto leggero e specialità senza glutine. Ordina asporto o delivery a Catania.',
                    'cta_label' => 'Ordina ora',
                    'cta_link' => '/menu',
                    'image' => 'assets/brand/gallery-pizza.webp',
                    'stamp' => '-20%',
                ],
            ],
            [
                'id' => 'delicious_best',
                'enabled' => true,
                'sort' => 50,
                'label' => 'Popular Delicious + Best food',
                'content' => [
                    'delicious_eyebrow' => 'croccante, ogni morso un gusto',
                    'delicious_title' => 'Popular Delicious Foods',
                    'best_eyebrow' => 'croccante, ogni morso un gusto',
                    'best_title' => 'Best food',
                    'delivery_label' => 'Delivery',
                    'takeaway_label' => 'Takeaway',
                    'badge_label' => "Ordina\nora",
                ],
            ],
            [
                'id' => 'marquee',
                'enabled' => true,
                'sort' => 60,
                'label' => 'Marquee',
                'content' => [
                    'items' => ['PIZZA', 'BURGER', 'SENZA GLUTINE', 'BORDO RIPIENO', 'DELIVERY', 'ASPORTO'],
                ],
            ],
            [
                'id' => 'why_us',
                'enabled' => false,
                'sort' => 70,
                'label' => 'Perché siamo i migliori',
                'content' => [
                    'eyebrow' => 'perché scegliere noi',
                    'title' => 'Perché siamo i migliori',
                    'image' => 'assets/brand/hero-je.jpg',
                    'features' => [
                        ['icon' => 'bi-award', 'title' => 'Qualità top', 'text' => 'Ingredienti freschi e selezionati per ogni ordine.'],
                        ['icon' => 'bi-journal-richtext', 'title' => 'Ricette originali', 'text' => 'Classiche, gourmet, senza glutine e bordo ripieno.'],
                        ['icon' => 'bi-lightning-charge', 'title' => 'Consegna veloce', 'text' => 'Delivery a Catania e asporto in Via Padova.'],
                        ['icon' => 'bi-leaf', 'title' => '100% freschi', 'text' => 'Preparati al momento, caldi e pronti da gustare.'],
                    ],
                ],
            ],
            [
                'id' => 'about',
                'enabled' => true,
                'sort' => 80,
                'label' => 'Chi siamo',
                'content' => [
                    'eyebrow' => 'Chi siamo',
                    'title' => 'La nostra storia',
                    'text' => 'A Catania, in Via Padova, prepariamo pizze, burger e specialità con ingredienti freschi e tanta passione.',
                    'cta_label' => 'Scopri di più',
                    'cta_link' => '/chi-siamo',
                    'image_main' => 'assets/brand/gallery-pizza.webp',
                    'image_float' => 'assets/brand/feature-burger.webp',
                    'badge_value' => '10+',
                    'badge_label' => 'anni di gusto',
                ],
            ],
            [
                'id' => 'specialties',
                'enabled' => true,
                'sort' => 90,
                'label' => 'Specialità showcase',
                'content' => [
                    'eyebrow' => 'Specialità',
                    'title' => 'Le nostre proposte',
                ],
            ],
            [
                'id' => 'contacts',
                'enabled' => false,
                'sort' => 100,
                'label' => 'Contatti e orari',
                'content' => [
                    'eyebrow' => 'Contatti',
                    'title' => 'Contatti e orari',
                    'text' => 'Vieni a trovarci o ordina online: asporto e delivery a Catania.',
                ],
            ],
            [
                'id' => 'delivery_band',
                'enabled' => true,
                'sort' => 110,
                'label' => 'Delivery band',
                'content' => [
                    'eyebrow' => 'garanzia freschezza',
                    'title_line1' => 'Consegna veloce',
                    'title_line2' => 'a Catania',
                    'text' => 'Ordina online e ricevi a casa nelle zone di consegna. Oppure ritira in Via Padova 108/110.',
                    'cta_label' => 'Ordina delivery',
                    'cta_link' => '/menu',
                    'image' => 'assets/brand/feature-burger.webp',
                ],
            ],
            [
                'id' => 'reviews',
                'enabled' => true,
                'sort' => 120,
                'label' => 'Recensioni',
                'content' => [
                    'eyebrow' => 'Recensioni',
                    'title' => 'Cosa dicono i clienti',
                    'source' => 'google',
                    'items' => [
                        ['name' => 'Roberta', 'text' => 'Pizza buonissima, impasto leggero e ingredienti di qualità. Ideale anche per asporto.', 'rating' => 5],
                        ['name' => 'Francesco', 'text' => 'Location semplice, personale gentile. Le pizze senza glutine sono una garanzia.', 'rating' => 5],
                        ['name' => 'Giulia', 'text' => 'Consegna a domicilio puntuale. Bordo ripieno e hamburger da provare.', 'rating' => 4],
                    ],
                ],
            ],
        ];
    }

    /** Merge stored template with defaults (missing keys filled). */
    public static function merge(?array $stored): array
    {
        $defaults = self::all();
        if (! is_array($stored) || $stored === []) {
            return $defaults;
        }

        $merged = $defaults;
        $merged['version'] = (int) ($stored['version'] ?? 1);
        $merged['chrome'] = self::mergeChrome($defaults['chrome'], $stored['chrome'] ?? []);
        $merged['newsletter'] = array_replace_recursive($defaults['newsletter'], $stored['newsletter'] ?? []);

        $byId = [];
        foreach ($defaults['sections'] as $section) {
            $byId[$section['id']] = $section;
        }
        foreach ($stored['sections'] ?? [] as $section) {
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
                $byId[$id]['content'] = array_replace_recursive($byId[$id]['content'] ?? [], $section['content']);
            }
        }
        $sections = array_values($byId);
        usort($sections, fn ($a, $b) => ((int) ($a['sort'] ?? 0)) <=> ((int) ($b['sort'] ?? 0)));
        $merged['sections'] = $sections;

        return $merged;
    }

    /**
     * Merge chrome settings; list fields (links) are replaced wholesale when present in storage.
     *
     * @param  array<string, mixed>  $defaults
     * @param  array<string, mixed>  $stored
     * @return array<string, mixed>
     */
    private static function mergeChrome(array $defaults, array $stored): array
    {
        $merged = array_replace_recursive($defaults, $stored);

        $listKeys = [
            'navbar' => ['links'],
            'footer' => ['quick_links', 'account_links', 'contact_rows'],
        ];

        foreach ($listKeys as $section => $keys) {
            foreach ($keys as $key) {
                if (isset($stored[$section][$key]) && is_array($stored[$section][$key])) {
                    $merged[$section][$key] = array_values($stored[$section][$key]);
                }
            }
        }

        // Soft-migrate footer only: remap legacy legal URLs. Do NOT re-add or
        // force-enable navbar/footer links — the Home Template editor must be able
        // to disable and remove any voice (including Prenota / Delivery).
        $quick = $merged['footer']['quick_links'] ?? null;
        if (is_array($quick)) {
            $remap = [
                '/privacy-policy' => ['path' => '/privacy', 'label' => 'Privacy'],
                '/terms-and-conditions' => ['path' => '/termini-e-condizioni', 'label' => 'Termini'],
                '/termini' => ['path' => '/termini-e-condizioni', 'label' => 'Termini'],
            ];
            foreach ($quick as &$link) {
                if (! is_array($link)) {
                    continue;
                }
                $path = (string) ($link['path'] ?? '');
                if (isset($remap[$path])) {
                    $link['path'] = $remap[$path]['path'];
                    if (empty($link['label'])) {
                        $link['label'] = $remap[$path]['label'];
                    }
                }
            }
            unset($link);
            $merged['footer']['quick_links'] = array_values($quick);
        }

        return $merged;
    }
}

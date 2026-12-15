<?php

namespace App\Support;

use App\Models\RestaurantSetting;
use Illuminate\Support\Facades\Config;

/**
 * Applies restaurant SMTP settings (Impostazioni → Email) to the runtime mail config.
 */
final class SmtpFromSettings
{
    public static function apply(): void
    {
        $email = RestaurantSetting::getValue('email', []);
        if (! is_array($email)) {
            return;
        }

        $host = trim((string) ($email['smtp_host'] ?? ''));
        $user = trim((string) ($email['smtp_username'] ?? ''));
        $pass = (string) ($email['smtp_password'] ?? '');
        if ($host === '' || $user === '' || $pass === '' || $pass === '***') {
            return;
        }

        $port = (int) ($email['smtp_port'] ?? 465);
        $encryption = strtolower((string) ($email['smtp_encryption'] ?? 'ssl'));
        if (! in_array($encryption, ['ssl', 'tls', 'null', ''], true)) {
            $encryption = 'ssl';
        }
        if ($encryption === 'null' || $encryption === '') {
            $encryption = null;
        }

        Config::set('mail.default', 'smtp');
        Config::set('mail.mailers.smtp.transport', 'smtp');
        Config::set('mail.mailers.smtp.host', $host);
        Config::set('mail.mailers.smtp.port', $port);
        Config::set('mail.mailers.smtp.encryption', $encryption);
        Config::set('mail.mailers.smtp.username', $user);
        Config::set('mail.mailers.smtp.password', $pass);

        $from = trim((string) ($email['smtp_from_address'] ?? $user));
        $fromName = trim((string) ($email['smtp_from_name'] ?? 'Che Pizza!'));
        if ($from !== '') {
            Config::set('mail.from.address', $from);
            Config::set('mail.from.name', $fromName !== '' ? $fromName : 'Che Pizza!');
        }
    }

    /**
     * @return list<string>
     */
    public static function parseEmailList(mixed $raw): array
    {
        if (is_array($raw)) {
            $parts = $raw;
        } else {
            $parts = preg_split('/[\s,;]+/', (string) $raw) ?: [];
        }

        $out = [];
        foreach ($parts as $part) {
            $email = strtolower(trim((string) $part));
            if ($email !== '' && filter_var($email, FILTER_VALIDATE_EMAIL)) {
                $out[$email] = $email;
            }
        }

        return array_values($out);
    }

    /**
     * Admin recipients for new-order notifications.
     *
     * @return list<string>
     */
    public static function orderAdminEmails(): array
    {
        $emailCfg = RestaurantSetting::getValue('email', []);
        $emailCfg = is_array($emailCfg) ? $emailCfg : [];
        $list = self::parseEmailList($emailCfg['order_notify_admin_emails'] ?? '');

        if ($list !== []) {
            return $list;
        }

        $restaurant = RestaurantSetting::getValue('restaurant', []);
        $restaurant = is_array($restaurant) ? $restaurant : [];
        $fallback = trim((string) ($restaurant['email'] ?? ''));
        if ($fallback !== '' && filter_var($fallback, FILTER_VALIDATE_EMAIL)) {
            return [strtolower($fallback)];
        }

        $from = trim((string) ($emailCfg['smtp_from_address'] ?? $emailCfg['smtp_username'] ?? ''));
        if ($from !== '' && filter_var($from, FILTER_VALIDATE_EMAIL)) {
            return [strtolower($from)];
        }

        return ['info@chepizzact.it'];
    }

    /**
     * Kitchen / pizzaiolo recipients. Falls back to admin list when empty.
     *
     * @return list<string>
     */
    public static function orderKitchenEmails(): array
    {
        $emailCfg = RestaurantSetting::getValue('email', []);
        $emailCfg = is_array($emailCfg) ? $emailCfg : [];
        $list = self::parseEmailList($emailCfg['order_notify_kitchen_emails'] ?? '');

        return $list !== [] ? $list : self::orderAdminEmails();
    }
}

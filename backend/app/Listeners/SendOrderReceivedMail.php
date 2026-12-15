<?php

namespace App\Listeners;

use App\Events\OrderPlaced;
use App\Mail\OrderAdminMail;
use App\Mail\OrderCustomerMail;
use App\Mail\OrderKitchenMail;
use App\Support\SmtpFromSettings;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

/**
 * Sends customer / admin / kitchen mails synchronously so delivery does not
 * depend on a queue worker (QUEUE_CONNECTION=database without queue:work).
 */
class SendOrderReceivedMail
{
    public function handle(OrderPlaced $event): void
    {
        $order = $event->order->loadMissing(['items', 'user', 'deliveryZone']);

        SmtpFromSettings::apply();

        $customerEmail = $order->guest_email ?: $order->user?->email;
        if ($customerEmail && filter_var($customerEmail, FILTER_VALIDATE_EMAIL)) {
            $this->sendSafe(
                fn () => Mail::to($customerEmail)->send(new OrderCustomerMail($order)),
                'Order customer mail failed',
                $order->number,
                $customerEmail
            );
        }

        $adminEmails = SmtpFromSettings::orderAdminEmails();
        if ($adminEmails !== []) {
            $this->sendSafe(
                fn () => Mail::to($adminEmails)->send(new OrderAdminMail($order)),
                'Order admin mail failed',
                $order->number,
                $adminEmails
            );
        }

        $kitchenEmails = SmtpFromSettings::orderKitchenEmails();
        if ($kitchenEmails !== []) {
            $this->sendSafe(
                fn () => Mail::to($kitchenEmails)->send(new OrderKitchenMail($order)),
                'Order kitchen mail failed',
                $order->number,
                $kitchenEmails
            );
        }
    }

    /**
     * @param  callable(): mixed  $send
     * @param  string|list<string>  $to
     */
    private function sendSafe(callable $send, string $label, string $orderNumber, string|array $to): void
    {
        try {
            $send();
        } catch (Throwable $e) {
            Log::error($label, [
                'order' => $orderNumber,
                'to' => $to,
                'message' => $e->getMessage(),
            ]);
        }
    }
}

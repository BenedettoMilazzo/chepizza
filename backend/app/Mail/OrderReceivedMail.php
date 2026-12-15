<?php

namespace App\Mail;

use App\Models\Order;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class OrderReceivedMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public Order $order)
    {
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'Ordine ricevuto '.$this->order->number.' — Che Pizza',
        );
    }

    public function content(): Content
    {
        return new Content(
            htmlString: $this->buildHtml(),
        );
    }

    protected function buildHtml(): string
    {
        $order = $this->order->loadMissing(['items']);
        $rows = '';
        foreach ($order->items as $item) {
            $rows .= '<tr><td>'.e($item->product_name).' × '.$item->quantity
                .'</td><td>'.e(number_format((float) $item->line_total, 2, ',', '.')).' €</td></tr>';
        }

        return '<h1>Ordine '.e($order->number).'</h1>'
            .'<p>Grazie '.e($order->guest_name ?: 'cliente').', abbiamo ricevuto il tuo ordine.</p>'
            .'<p>Stato: '.e($order->status->value).' — Totale: '
            .e(number_format((float) $order->total, 2, ',', '.')).' €</p>'
            .'<table>'.$rows.'</table>';
    }
}

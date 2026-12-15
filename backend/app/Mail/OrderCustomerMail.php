<?php

namespace App\Mail;

use App\Models\Order;
use App\Services\Order\OrderDocumentService;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class OrderCustomerMail extends Mailable
{
    use Queueable, SerializesModels;

    /** @var array<string, mixed> */
    private array $docData;

    public function __construct(public Order $order)
    {
        $this->docData = app(OrderDocumentService::class)->documentData($order);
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
            view: 'emails.orders.customer',
            with: $this->docData,
        );
    }

    /**
     * @return array<int, Attachment>
     */
    public function attachments(): array
    {
        $pdf = app(OrderDocumentService::class)->proformaPdf($this->order);

        return [
            Attachment::fromData(fn () => $pdf, 'proforma-'.$this->order->number.'.pdf')
                ->withMime('application/pdf'),
        ];
    }
}

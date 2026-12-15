<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class ContactMessageMail extends Mailable
{
    use Queueable, SerializesModels;

    /**
     * @param  array{name:string,email:string,phone:?string,subject:string,message:string}  $payload
     */
    public function __construct(public array $payload)
    {
    }

    public function envelope(): Envelope
    {
        $fromEmail = $this->payload['email'];
        $fromName = $this->payload['name'];

        return new Envelope(
            subject: 'Contatto sito: '.$this->payload['subject'],
            replyTo: [new Address($fromEmail, $fromName)],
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
        $p = $this->payload;
        $phone = trim((string) ($p['phone'] ?? ''));

        return '<h1>Nuovo messaggio dal sito</h1>'
            .'<p><strong>Nome:</strong> '.e($p['name']).'</p>'
            .'<p><strong>Email:</strong> '.e($p['email']).'</p>'
            .($phone !== '' ? '<p><strong>Telefono:</strong> '.e($phone).'</p>' : '')
            .'<p><strong>Oggetto:</strong> '.e($p['subject']).'</p>'
            .'<hr>'
            .'<p>'.nl2br(e($p['message'])).'</p>';
    }
}

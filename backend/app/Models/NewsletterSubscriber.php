<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class NewsletterSubscriber extends Model
{
    use HasFactory;

    protected $fillable = [
        'email',
        'source',
        'consent_at',
        'meta',
        'synced_getresponse_at',
        'synced_mailchimp_at',
    ];

    protected $casts = [
        'consent_at' => 'datetime',
        'meta' => 'array',
        'synced_getresponse_at' => 'datetime',
        'synced_mailchimp_at' => 'datetime',
    ];
}

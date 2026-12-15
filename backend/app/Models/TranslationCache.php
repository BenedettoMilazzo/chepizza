<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TranslationCache extends Model
{
    protected $table = 'translation_cache';

    protected $fillable = [
        'source_hash',
        'source_lang',
        'target_lang',
        'source_text',
        'translated_text',
    ];
}

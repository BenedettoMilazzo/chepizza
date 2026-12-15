<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class SpecialClosure extends Model
{
    use HasFactory;

    protected $fillable = [
        'date',
        'reason',
        'is_full_day',
        'opens_at',
        'closes_at',
    ];

    protected $casts = [
        'date' => 'date',
        'is_full_day' => 'boolean',
    ];
}

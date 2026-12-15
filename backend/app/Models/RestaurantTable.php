<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class RestaurantTable extends Model
{
    protected $fillable = [
        'number',
        'label',
        'seats',
        'pos_x',
        'pos_y',
        'token',
        'qr_path',
        'is_active',
    ];

    protected $casts = [
        'number' => 'integer',
        'seats' => 'integer',
        'pos_x' => 'float',
        'pos_y' => 'float',
        'is_active' => 'boolean',
    ];

    protected $appends = ['qr_url'];

    public static function makeToken(): string
    {
        return Str::lower(Str::random(16));
    }

    public function getQrUrlAttribute(): ?string
    {
        if (! $this->qr_path) {
            return null;
        }

        return '/storage/'.$this->qr_path;
    }

    public function publicMenuUrl(): string
    {
        $base = rtrim((string) (config('app.frontend_url') ?: config('app.url') ?: 'https://chepizzact.com'), '/');

        return $base.'/menu?tavolo='.$this->number.'&t='.$this->token;
    }

    public function deleteQrFile(): void
    {
        if ($this->qr_path && Storage::disk('public')->exists($this->qr_path)) {
            Storage::disk('public')->delete($this->qr_path);
        }
    }
}

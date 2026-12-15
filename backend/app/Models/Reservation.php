<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Collection;

class Reservation extends Model
{
    public const STATUSES = ['pending', 'confirmed', 'cancelled', 'completed'];

    /** Statuses that hold a table for a slot. */
    public const ACTIVE_STATUSES = ['pending', 'confirmed'];

    /**
     * Bookable dinner slots (stored as start time H:i).
     *
     * @var array<string, string>
     */
    public const SLOTS = [
        '19:00' => '19:00 – 21:00',
        '21:00' => '21:00 – 23:00',
    ];

    protected $fillable = [
        'name',
        'email',
        'phone',
        'date',
        'time',
        'guests',
        'table_id',
        'notes',
        'status',
        'admin_notes',
    ];

    protected $casts = [
        'date' => 'date:Y-m-d',
        'guests' => 'integer',
        'table_id' => 'integer',
    ];

    public function table(): BelongsTo
    {
        return $this->belongsTo(RestaurantTable::class, 'table_id');
    }

    public static function slotKeys(): array
    {
        return array_keys(self::SLOTS);
    }

    public static function slotLabel(?string $time): string
    {
        $key = self::normalizeSlot($time);
        if ($key && isset(self::SLOTS[$key])) {
            return self::SLOTS[$key];
        }

        return $time ? substr((string) $time, 0, 5) : '—';
    }

    /**
     * Map a stored time to a slot key (19:00 / 21:00), or null if outside dinner slots.
     */
    public static function normalizeSlot(?string $time): ?string
    {
        if ($time === null || $time === '') {
            return null;
        }
        $hm = substr((string) $time, 0, 5);
        if (isset(self::SLOTS[$hm])) {
            return $hm;
        }
        $hour = (int) substr($hm, 0, 2);
        if ($hour >= 19 && $hour < 21) {
            return '19:00';
        }
        if ($hour >= 21 && $hour < 23) {
            return '21:00';
        }

        return null;
    }

    /**
     * Table IDs already held for the given date + slot (pending/confirmed).
     *
     * @return list<int>
     */
    public static function bookedTableIds(string $date, string $slotStart): array
    {
        $slot = self::normalizeSlot($slotStart);
        if (! $slot) {
            return [];
        }

        $endHour = $slot === '19:00' ? 21 : 23;

        return self::query()
            ->whereDate('date', $date)
            ->whereIn('status', self::ACTIVE_STATUSES)
            ->whereNotNull('table_id')
            ->where(function ($q) use ($slot, $endHour) {
                $q->whereTime('time', '=', $slot)
                    ->orWhere(function ($q2) use ($slot, $endHour) {
                        $startHour = (int) substr($slot, 0, 2);
                        $q2->whereRaw('HOUR(time) >= ?', [$startHour])
                            ->whereRaw('HOUR(time) < ?', [$endHour]);
                    });
            })
            ->pluck('table_id')
            ->map(fn ($id) => (int) $id)
            ->unique()
            ->values()
            ->all();
    }

    public static function isTableBooked(string $date, string $slotStart, int $tableId): bool
    {
        return in_array($tableId, self::bookedTableIds($date, $slotStart), true);
    }

    /**
     * @return Collection<int, array{value: string, label: string}>
     */
    public static function slotOptions(): Collection
    {
        return collect(self::SLOTS)->map(fn (string $label, string $value) => [
            'value' => $value,
            'label' => $label,
        ])->values();
    }
}

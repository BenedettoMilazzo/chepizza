<?php

namespace App\Services\Delivery;

use App\Models\DeliveryTimeSlot;
use App\Models\DeliveryZone;
use App\Models\OpeningHour;
use App\Models\SpecialClosure;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

class DeliveryService
{
    public function findZoneByPostalCode(string $postalCode): ?DeliveryZone
    {
        $postalCode = trim($postalCode);

        return DeliveryZone::query()
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->get()
            ->first(function (DeliveryZone $zone) use ($postalCode) {
                $codes = $zone->postal_codes ?? [];

                return in_array($postalCode, array_map('strval', $codes), true);
            });
    }

    /**
     * @return array{serviceable: bool, zone: array<string, mixed>|null, delivery_fee: string|null, min_order_amount: string|null, message: string|null}
     */
    public function checkAddress(string $postalCode): array
    {
        $zone = $this->findZoneByPostalCode($postalCode);

        if (! $zone) {
            return [
                'serviceable' => false,
                'zone' => null,
                'delivery_fee' => null,
                'min_order_amount' => null,
                'message' => 'CAP non coperto dal servizio di consegna.',
            ];
        }

        return [
            'serviceable' => true,
            'zone' => $this->sanitizeZone($zone),
            'delivery_fee' => number_format((float) $zone->delivery_fee, 2, '.', ''),
            'min_order_amount' => number_format((float) $zone->min_order_amount, 2, '.', ''),
            'message' => null,
        ];
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function listActiveZones(): array
    {
        return DeliveryZone::query()
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->get()
            ->map(fn (DeliveryZone $z) => $this->sanitizeZone($z))
            ->values()
            ->all();
    }

    /**
     * @return array<string, mixed>
     */
    public function sanitizeZone(DeliveryZone $zone): array
    {
        return [
            'id' => $zone->id,
            'name' => $zone->name,
            'postal_codes' => $zone->postal_codes ?? [],
            'min_order_amount' => number_format((float) $zone->min_order_amount, 2, '.', ''),
            'delivery_fee' => number_format((float) $zone->delivery_fee, 2, '.', ''),
            'sort_order' => $zone->sort_order,
        ];
    }

    public function assertOpenAt(Carbon $at): void
    {
        $date = $at->copy()->startOfDay();
        $closure = SpecialClosure::query()->whereDate('date', $date)->first();

        if ($closure) {
            if ($closure->is_full_day) {
                throw ValidationException::withMessages([
                    'scheduled_for' => ['Il ristorante è chiuso in questa data ('.$closure->reason.').'],
                ]);
            }

            if ($closure->opens_at && $closure->closes_at) {
                $opens = Carbon::parse($date->toDateString().' '.$closure->opens_at);
                $closes = Carbon::parse($date->toDateString().' '.$closure->closes_at);
                if ($closes->lte($opens)) {
                    $closes->addDay();
                }
                if ($at->lt($opens) || $at->gte($closes)) {
                    throw ValidationException::withMessages([
                        'scheduled_for' => ['Orario fuori dalla fascia di apertura speciale.'],
                    ]);
                }

                return;
            }
        }

        $dow = (int) $at->dayOfWeek; // 0=Sun … 6=Sat
        $hour = OpeningHour::query()->where('day_of_week', $dow)->first();

        if (! $hour || $hour->is_closed || ! $hour->opens_at || ! $hour->closes_at) {
            throw ValidationException::withMessages([
                'scheduled_for' => ['Il ristorante è chiuso in questo giorno.'],
            ]);
        }

        $opens = Carbon::parse($date->toDateString().' '.$hour->opens_at);
        $closes = Carbon::parse($date->toDateString().' '.$hour->closes_at);
        if ($closes->lte($opens)) {
            $closes->addDay();
        }

        if ($at->lt($opens) || $at->gte($closes)) {
            throw ValidationException::withMessages([
                'scheduled_for' => ['Orario fuori dagli orari di apertura.'],
            ]);
        }
    }

    public function assertSlotCapacity(Carbon $at): void
    {
        $slots = $this->matchingSlots($at);

        if ($slots->isEmpty()) {
            return;
        }

        $available = $slots->first(fn (DeliveryTimeSlot $s) => $s->booked_count < $s->capacity);

        if (! $available) {
            throw ValidationException::withMessages([
                'scheduled_for' => ['Slot orario al completo. Scegli un altro orario.'],
            ]);
        }
    }

    public function incrementSlotBooking(Carbon $at): void
    {
        $slot = $this->matchingSlots($at)
            ->first(fn (DeliveryTimeSlot $s) => $s->booked_count < $s->capacity);

        if ($slot) {
            $slot->increment('booked_count');
        }
    }

    /**
     * @return Collection<int, DeliveryTimeSlot>
     */
    protected function matchingSlots(Carbon $at): Collection
    {
        $time = $at->format('H:i:s');
        $date = $at->toDateString();
        $dow = (int) $at->dayOfWeek;

        return DeliveryTimeSlot::query()
            ->where('is_active', true)
            ->where(function ($q) use ($date, $dow) {
                $q->whereDate('date', $date)
                    ->orWhere(function ($q2) use ($dow) {
                        $q2->whereNull('date')->where('day_of_week', $dow);
                    });
            })
            ->where('starts_at', '<=', $time)
            ->where('ends_at', '>', $time)
            ->orderByDesc('date')
            ->get();
    }

    /**
     * @return array{date: string, method: string|null, windows: list<array<string, mixed>>, slots: list<array<string, mixed>>}
     */
    public function availability(?string $date, ?string $method = null): array
    {
        $day = $date ? Carbon::parse($date)->startOfDay() : Carbon::today();
        $dow = (int) $day->dayOfWeek;

        $windows = [];
        $closure = SpecialClosure::query()->whereDate('date', $day)->first();

        if ($closure && $closure->is_full_day) {
            return [
                'date' => $day->toDateString(),
                'method' => $method,
                'windows' => [],
                'slots' => [],
                'closed' => true,
                'reason' => $closure->reason,
            ];
        }

        if ($closure && $closure->opens_at && $closure->closes_at) {
            $windows[] = [
                'opens_at' => substr((string) $closure->opens_at, 0, 5),
                'closes_at' => substr((string) $closure->closes_at, 0, 5),
            ];
        } else {
            $hour = OpeningHour::query()->where('day_of_week', $dow)->first();
            if ($hour && ! $hour->is_closed && $hour->opens_at && $hour->closes_at) {
                $windows[] = [
                    'opens_at' => substr((string) $hour->opens_at, 0, 5),
                    'closes_at' => substr((string) $hour->closes_at, 0, 5),
                ];
            }
        }

        $slots = DeliveryTimeSlot::query()
            ->where('is_active', true)
            ->where(function ($q) use ($day, $dow) {
                $q->whereDate('date', $day->toDateString())
                    ->orWhere(function ($q2) use ($dow) {
                        $q2->whereNull('date')->where('day_of_week', $dow);
                    });
            })
            ->orderBy('starts_at')
            ->get()
            ->map(fn (DeliveryTimeSlot $s) => [
                'id' => $s->id,
                'starts_at' => substr((string) $s->starts_at, 0, 5),
                'ends_at' => substr((string) $s->ends_at, 0, 5),
                'capacity' => $s->capacity,
                'booked_count' => $s->booked_count,
                'remaining' => max(0, $s->capacity - $s->booked_count),
            ])
            ->values()
            ->all();

        return [
            'date' => $day->toDateString(),
            'method' => $method,
            'windows' => $windows,
            'slots' => $slots,
            'closed' => empty($windows),
            'reason' => null,
        ];
    }
}

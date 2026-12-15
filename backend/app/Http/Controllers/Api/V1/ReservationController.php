<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Traits\ApiResponse;
use App\Models\Reservation;
use App\Models\RestaurantTable;
use App\Services\Security\RecaptchaVerifier;
use App\Support\SmtpFromSettings;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;
use Throwable;

class ReservationController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly RecaptchaVerifier $recaptcha
    ) {}

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['nullable', 'email', 'max:190'],
            'phone' => ['required', 'string', 'max:40'],
            'date' => ['required', 'date', 'after_or_equal:today'],
            'time' => ['required', 'string', Rule::in(Reservation::slotKeys())],
            'guests' => ['required', 'integer', 'min:1', 'max:20'],
            'table_id' => [
                'required',
                'integer',
                Rule::exists('restaurant_tables', 'id')->where(fn ($q) => $q->where('is_active', true)),
            ],
            'notes' => ['nullable', 'string', 'max:1000'],
            'privacy' => ['accepted'],
            'recaptcha_token' => ['nullable', 'string'],
        ]);

        $this->recaptcha->assertValid(
            isset($data['recaptcha_token']) ? (string) $data['recaptcha_token'] : null,
            'reservation'
        );

        $slot = Reservation::normalizeSlot($data['time']);
        if (! $slot) {
            return $this->error('Fascia oraria non valida.', ['time' => ['Scegli 19:00 – 21:00 oppure 21:00 – 23:00.']], 422);
        }

        $tableId = (int) $data['table_id'];
        $table = RestaurantTable::query()
            ->where('id', $tableId)
            ->where('is_active', true)
            ->whereNotNull('pos_x')
            ->whereNotNull('pos_y')
            ->first();
        if (! $table) {
            return $this->error('Tavolo non disponibile sulla cartina.', ['table_id' => ['Tavolo non valido.']], 422);
        }

        if (Reservation::isTableBooked($data['date'], $slot, $tableId)) {
            return $this->error(
                'Questo tavolo è già prenotato per la fascia scelta.',
                ['table_id' => ['Tavolo non disponibile per questa data e fascia oraria.']],
                422
            );
        }

        $guests = (int) $data['guests'];
        $seats = (int) ($table->seats ?? 2);
        if ($guests > $seats) {
            return $this->error(
                'Questo tavolo non ha posti sufficienti per i coperti richiesti.',
                ['guests' => ['Il tavolo ha '.$seats.' posti: riduci i coperti o scegli un tavolo più grande.']],
                422
            );
        }

        $reservation = Reservation::query()->create([
            'name' => trim($data['name']),
            'email' => isset($data['email']) ? strtolower(trim((string) $data['email'])) : null,
            'phone' => trim($data['phone']),
            'date' => $data['date'],
            'time' => $slot,
            'guests' => $guests,
            'table_id' => $tableId,
            'notes' => isset($data['notes']) ? trim((string) $data['notes']) : null,
            'status' => 'pending',
        ]);

        $reservation->load('table');
        $this->notifyAdmin($reservation);

        return $this->success(
            $this->payload($reservation),
            'Prenotazione inviata. Ti confermeremo al più presto.',
            201
        );
    }

    private function notifyAdmin(Reservation $reservation): void
    {
        try {
            SmtpFromSettings::apply();
            $admins = SmtpFromSettings::orderAdminEmails();
            $to = $admins[0] ?? null;
            if (! $to) {
                return;
            }
            $tableLabel = $reservation->table
                ? ('Tavolo '.$reservation->table->number.($reservation->table->label ? ' ('.$reservation->table->label.')' : ''))
                : 'Nessun tavolo';
            $body = sprintf(
                "Nuova prenotazione #%d\n%s — %s fascia %s\n%d coperti\n%s\nTel: %s\nEmail: %s\nNote: %s",
                $reservation->id,
                $reservation->name,
                $reservation->date?->format('d/m/Y'),
                Reservation::slotLabel($reservation->time),
                $reservation->guests,
                $tableLabel,
                $reservation->phone,
                $reservation->email ?: '—',
                $reservation->notes ?: '—'
            );
            Mail::raw($body, function ($message) use ($to, $reservation) {
                $message->to($to)
                    ->subject('Nuova prenotazione tavolo #'.$reservation->id.' — Che Pizza!');
            });
        } catch (Throwable $e) {
            Log::warning('Reservation admin mail failed', ['message' => $e->getMessage()]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function payload(Reservation $r): array
    {
        return [
            'id' => $r->id,
            'name' => $r->name,
            'email' => $r->email,
            'phone' => $r->phone,
            'date' => $r->date?->format('Y-m-d'),
            'time' => Reservation::normalizeSlot((string) $r->time) ?: substr((string) $r->time, 0, 5),
            'slot_label' => Reservation::slotLabel($r->time),
            'guests' => $r->guests,
            'notes' => $r->notes,
            'status' => $r->status,
            'table_id' => $r->table_id,
            'table' => $r->relationLoaded('table') && $r->table
                ? [
                    'id' => $r->table->id,
                    'number' => $r->table->number,
                    'label' => $r->table->label,
                    'seats' => (int) ($r->table->seats ?? 2),
                ]
                : null,
        ];
    }
}

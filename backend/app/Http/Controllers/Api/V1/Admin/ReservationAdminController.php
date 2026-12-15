<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Traits\ApiResponse;
use App\Models\Reservation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ReservationAdminController extends Controller
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        $q = Reservation::query()->with('table')->orderByDesc('date')->orderByDesc('time');

        if ($status = $request->query('status')) {
            $q->where('status', $status);
        }
        if ($from = $request->query('from')) {
            $q->whereDate('date', '>=', $from);
        }
        if ($to = $request->query('to')) {
            $q->whereDate('date', '<=', $to);
        }

        $rows = $q->limit(200)->get()->map(fn (Reservation $r) => $this->payload($r))->values()->all();

        return $this->success($rows);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $reservation = Reservation::query()->findOrFail($id);
        $data = $request->validate([
            'status' => ['sometimes', Rule::in(Reservation::STATUSES)],
            'admin_notes' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'table_id' => ['sometimes', 'nullable', 'integer', 'exists:restaurant_tables,id'],
            'guests' => ['sometimes', 'integer', 'min:1', 'max:20'],
        ]);

        $reservation->fill($data);
        $reservation->save();

        return $this->success($this->payload($reservation->fresh()->load('table')), 'Prenotazione aggiornata.');
    }

    public function destroy(int $id): JsonResponse
    {
        $reservation = Reservation::query()->findOrFail($id);
        $reservation->delete();

        return $this->success(null, 'Prenotazione eliminata.');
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
            'admin_notes' => $r->admin_notes,
            'status' => $r->status,
            'table_id' => $r->table_id,
            'table' => $r->relationLoaded('table') && $r->table
                ? ['id' => $r->table->id, 'number' => $r->table->number, 'label' => $r->table->label]
                : null,
            'created_at' => optional($r->created_at)?->toIso8601String(),
        ];
    }
}

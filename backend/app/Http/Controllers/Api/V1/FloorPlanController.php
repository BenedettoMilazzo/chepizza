<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Traits\ApiResponse;
use App\Models\Reservation;
use App\Models\RestaurantTable;
use App\Services\Qr\QrCodeService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FloorPlanController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly QrCodeService $qr)
    {
    }

    /**
     * Public read-only floor plan + placed tables (no QR tokens).
     * Optional date + time (slot start) mark which tables are already booked.
     */
    public function show(Request $request): JsonResponse
    {
        $date = $request->query('date');
        $time = $request->query('time');
        $slot = is_string($time) ? Reservation::normalizeSlot($time) : null;
        $booked = [];
        if (is_string($date) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) && $slot) {
            $booked = Reservation::bookedTableIds($date, $slot);
        }
        $bookedSet = array_fill_keys($booked, true);

        $floor = $this->qr->floorPlanPath();

        $tables = RestaurantTable::query()
            ->where('is_active', true)
            ->whereNotNull('pos_x')
            ->whereNotNull('pos_y')
            ->orderBy('number')
            ->get()
            ->map(function (RestaurantTable $t) use ($bookedSet, $slot) {
                $id = (int) $t->id;
                $available = $slot ? ! isset($bookedSet[$id]) : true;

                return [
                    'id' => $id,
                    'number' => $t->number,
                    'label' => $t->label,
                    'seats' => (int) ($t->seats ?? 2),
                    'pos_x' => (float) $t->pos_x,
                    'pos_y' => (float) $t->pos_y,
                    'available' => $available,
                ];
            })
            ->values()
            ->all();

        return $this->success([
            'floor_plan_url' => $floor ? '/storage/'.$floor.'?v='.time() : null,
            'slots' => Reservation::slotOptions()->all(),
            'date' => is_string($date) ? $date : null,
            'time' => $slot,
            'booked_table_ids' => $booked,
            'tables' => $tables,
        ]);
    }
}

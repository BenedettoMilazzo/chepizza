<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Traits\ApiResponse;
use App\Models\RestaurantTable;
use App\Services\Qr\QrCodeService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class QrTablesAdminController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly QrCodeService $qr)
    {
    }

    public function show(): JsonResponse
    {
        $this->qr->ensureMenuQrStored();
        $tables = RestaurantTable::query()
            ->where('is_active', true)
            ->orderBy('number')
            ->get()
            ->map(fn (RestaurantTable $t) => $this->tablePayload($t))
            ->values()
            ->all();

        $floor = $this->qr->floorPlanPath();

        return $this->success([
            'menu_url' => $this->qr->menuUrl(),
            'menu_qr_url' => $this->qr->menuQrPublicUrl().'?v='.time(),
            'floor_plan_path' => $floor,
            'floor_plan_url' => $floor ? '/storage/'.$floor.'?v='.time() : null,
            'tables_count' => count($tables),
            'tables' => $tables,
        ]);
    }

    public function syncTables(Request $request): JsonResponse
    {
        $data = $request->validate([
            'tables_count' => ['required', 'integer', 'min:0', 'max:80'],
        ]);

        $tables = $this->qr->syncTables((int) $data['tables_count']);

        return $this->success([
            'tables_count' => count($tables),
            'tables' => array_map(fn (RestaurantTable $t) => $this->tablePayload($t), $tables),
        ], 'QR tavoli aggiornati.');
    }

    public function uploadFloorPlan(Request $request): JsonResponse
    {
        $request->validate([
            'image' => ['required', 'file', 'image', 'max:8192'],
        ]);

        $prev = $this->qr->floorPlanPath();
        if ($prev && Storage::disk('public')->exists($prev)) {
            Storage::disk('public')->delete($prev);
        }

        $path = $request->file('image')->store('qr/floor-plan', 'public');
        $this->qr->setFloorPlanPath($path);

        return $this->success([
            'floor_plan_path' => $path,
            'floor_plan_url' => '/storage/'.$path.'?v='.time(),
        ], 'Cartina caricata.');
    }

    public function deleteFloorPlan(): JsonResponse
    {
        $prev = $this->qr->floorPlanPath();
        if ($prev && Storage::disk('public')->exists($prev)) {
            Storage::disk('public')->delete($prev);
        }
        $this->qr->setFloorPlanPath(null);

        return $this->success(['floor_plan_path' => null, 'floor_plan_url' => null], 'Cartina rimossa.');
    }

    public function downloadMenuQr(): StreamedResponse
    {
        $path = $this->qr->ensureMenuQrStored();
        $bytes = Storage::disk('public')->get($path);

        return response()->streamDownload(function () use ($bytes) {
            echo $bytes;
        }, 'che-pizza-menu-qr.png', [
            'Content-Type' => 'image/png',
        ]);
    }

    public function downloadTableQr(int $number): Response
    {
        $table = RestaurantTable::query()
            ->where('number', $number)
            ->where('is_active', true)
            ->firstOrFail();

        if (! $table->qr_path || ! Storage::disk('public')->exists($table->qr_path)) {
            $this->qr->storeTableQr($table);
        }

        $bytes = Storage::disk('public')->get($table->qr_path);

        return response()->streamDownload(function () use ($bytes) {
            echo $bytes;
        }, 'tavolo-'.$table->number.'-qr.png', [
            'Content-Type' => 'image/png',
        ]);
    }

    public function downloadTablesZip(): StreamedResponse
    {
        $bytes = $this->qr->tablesZipBytes();

        return response()->streamDownload(function () use ($bytes) {
            echo $bytes;
        }, 'che-pizza-qr-tavoli.zip', [
            'Content-Type' => 'application/zip',
        ]);
    }

    public function placeTable(Request $request): JsonResponse
    {
        $data = $request->validate([
            'pos_x' => ['required', 'numeric', 'min:0', 'max:100'],
            'pos_y' => ['required', 'numeric', 'min:0', 'max:100'],
            'seats' => ['nullable', 'integer', 'min:1', 'max:20'],
            'label' => ['nullable', 'string', 'max:80'],
        ]);

        try {
            $table = $this->qr->placeTable(
                (float) $data['pos_x'],
                (float) $data['pos_y'],
                (int) ($data['seats'] ?? 2),
                $data['label'] ?? null
            );
        } catch (\RuntimeException $e) {
            return $this->error($e->getMessage(), null, 422);
        }

        return $this->success($this->tablePayload($table), 'Tavolo fissato sulla cartina.', 201);
    }

    public function updateTable(Request $request, int $id): JsonResponse
    {
        $table = RestaurantTable::query()->where('id', $id)->where('is_active', true)->firstOrFail();

        $data = $request->validate([
            'seats' => ['sometimes', 'integer', 'min:1', 'max:20'],
            'label' => ['sometimes', 'nullable', 'string', 'max:80'],
            'pos_x' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:100'],
            'pos_y' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:100'],
        ]);

        $table = $this->qr->updateTableLayout($table, $data);

        return $this->success($this->tablePayload($table), 'Tavolo aggiornato.');
    }

    public function deactivateTable(int $id): JsonResponse
    {
        $table = RestaurantTable::query()->where('id', $id)->where('is_active', true)->firstOrFail();
        $table->is_active = false;
        $table->pos_x = null;
        $table->pos_y = null;
        $table->deleteQrFile();
        $table->qr_path = null;
        $table->save();

        return $this->success(['id' => $table->id], 'Tavolo rimosso dalla cartina.');
    }

    /**
     * @return array<string, mixed>
     */
    private function tablePayload(RestaurantTable $t): array
    {
        return [
            'id' => $t->id,
            'number' => $t->number,
            'label' => $t->label,
            'seats' => (int) ($t->seats ?? 2),
            'pos_x' => $t->pos_x !== null ? (float) $t->pos_x : null,
            'pos_y' => $t->pos_y !== null ? (float) $t->pos_y : null,
            'token' => $t->token,
            'qr_path' => $t->qr_path,
            'qr_url' => $t->qr_url ? $t->qr_url.'?v='.optional($t->updated_at)?->timestamp : null,
            'menu_url' => $t->publicMenuUrl(),
            'is_active' => $t->is_active,
        ];
    }
}

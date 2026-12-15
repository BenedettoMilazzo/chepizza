<?php

namespace App\Services\Qr;

use App\Models\RestaurantSetting;
use App\Models\RestaurantTable;
use Endroid\QrCode\Builder\Builder;
use Endroid\QrCode\Encoding\Encoding;
use Endroid\QrCode\ErrorCorrectionLevel;
use Endroid\QrCode\RoundBlockSizeMode;
use Endroid\QrCode\Writer\PngWriter;
use Illuminate\Support\Facades\Storage;
use ZipArchive;

class QrCodeService
{
    public function frontendBaseUrl(): string
    {
        $fromEnv = trim((string) config('app.frontend_url', ''));
        if ($fromEnv !== '') {
            return rtrim($fromEnv, '/');
        }

        return rtrim((string) config('app.url', 'https://chepizzact.com'), '/');
    }

    public function menuUrl(): string
    {
        return $this->frontendBaseUrl().'/menu';
    }

    public function pngBytes(string $data, int $size = 400, ?string $label = null): string
    {
        $args = [
            'writer' => new PngWriter(),
            'writerOptions' => [],
            'validateResult' => false,
            'data' => $data,
            'encoding' => new Encoding('UTF-8'),
            'errorCorrectionLevel' => ErrorCorrectionLevel::Medium,
            'size' => $size,
            'margin' => 12,
            'roundBlockSizeMode' => RoundBlockSizeMode::Margin,
        ];
        if ($label !== null && trim($label) !== '') {
            $args['labelText'] = trim($label);
        }

        $builder = new Builder(...$args);

        return $builder->build()->getString();
    }

    public function ensureMenuQrStored(): string
    {
        $path = 'qr/menu.png';
        $bytes = $this->pngBytes($this->menuUrl(), 480);
        Storage::disk('public')->put($path, $bytes);

        return $path;
    }

    public function menuQrPublicUrl(): string
    {
        $path = $this->ensureMenuQrStored();

        return '/storage/'.$path;
    }

    /**
     * Sync active tables 1..N and regenerate QR files.
     *
     * @return list<RestaurantTable>
     */
    public function syncTables(int $count): array
    {
        $count = max(0, min(80, $count));

        if ($count === 0) {
            RestaurantTable::query()->each(function (RestaurantTable $t) {
                $t->deleteQrFile();
                $t->delete();
            });

            return [];
        }

        $existing = RestaurantTable::query()->orderBy('number')->get()->keyBy('number');

        for ($n = 1; $n <= $count; $n++) {
            /** @var RestaurantTable|null $table */
            $table = $existing->get($n);
            if (! $table) {
                $table = RestaurantTable::query()->create([
                    'number' => $n,
                    'label' => 'Tavolo '.$n,
                    'seats' => 2,
                    'token' => RestaurantTable::makeToken(),
                    'is_active' => true,
                ]);
            } else {
                $table->is_active = true;
                if (! $table->token) {
                    $table->token = RestaurantTable::makeToken();
                }
                if (! $table->label) {
                    $table->label = 'Tavolo '.$n;
                }
                $table->save();
            }
            $this->storeTableQr($table);
        }

        RestaurantTable::query()
            ->where('number', '>', $count)
            ->each(function (RestaurantTable $t) {
                $t->is_active = false;
                $t->deleteQrFile();
                $t->qr_path = null;
                $t->save();
            });

        return RestaurantTable::query()
            ->where('is_active', true)
            ->orderBy('number')
            ->get()
            ->all();
    }

    public function storeTableQr(RestaurantTable $table): string
    {
        $path = 'qr/tables/tavolo-'.$table->number.'.png';
        $label = 'Tavolo '.$table->number;
        $bytes = $this->pngBytes($table->publicMenuUrl(), 420, $label);
        Storage::disk('public')->put($path, $bytes);
        $table->qr_path = $path;
        $table->save();

        return $path;
    }

    /**
     * Place a new active table at % coordinates on the floor plan (or reuse inactive slot).
     */
    public function placeTable(float $posX, float $posY, int $seats = 2, ?string $label = null): RestaurantTable
    {
        $posX = max(0, min(100, round($posX, 2)));
        $posY = max(0, min(100, round($posY, 2)));
        $seats = max(1, min(20, $seats));

        $inactive = RestaurantTable::query()
            ->where('is_active', false)
            ->orderBy('number')
            ->first();

        if ($inactive) {
            $inactive->is_active = true;
            $inactive->seats = $seats;
            $inactive->pos_x = $posX;
            $inactive->pos_y = $posY;
            if ($label !== null && trim($label) !== '') {
                $inactive->label = trim($label);
            } elseif (! $inactive->label) {
                $inactive->label = 'Tavolo '.$inactive->number;
            }
            if (! $inactive->token) {
                $inactive->token = RestaurantTable::makeToken();
            }
            $inactive->save();
            $this->storeTableQr($inactive);

            return $inactive->fresh();
        }

        $max = (int) RestaurantTable::query()->max('number');
        $number = $max + 1;
        if ($number > 80) {
            throw new \RuntimeException('Limite di 80 tavoli raggiunto.');
        }

        $table = RestaurantTable::query()->create([
            'number' => $number,
            'label' => $label && trim($label) !== '' ? trim($label) : 'Tavolo '.$number,
            'seats' => $seats,
            'pos_x' => $posX,
            'pos_y' => $posY,
            'token' => RestaurantTable::makeToken(),
            'is_active' => true,
        ]);
        $this->storeTableQr($table);

        return $table->fresh();
    }

    /**
     * @param  array{seats?: int, label?: string|null, pos_x?: float|null, pos_y?: float|null}  $data
     */
    public function updateTableLayout(RestaurantTable $table, array $data): RestaurantTable
    {
        if (array_key_exists('seats', $data) && $data['seats'] !== null) {
            $table->seats = max(1, min(20, (int) $data['seats']));
        }
        if (array_key_exists('label', $data)) {
            $label = $data['label'];
            $table->label = $label !== null && trim((string) $label) !== ''
                ? trim((string) $label)
                : 'Tavolo '.$table->number;
        }
        if (array_key_exists('pos_x', $data)) {
            $table->pos_x = $data['pos_x'] === null
                ? null
                : max(0, min(100, round((float) $data['pos_x'], 2)));
        }
        if (array_key_exists('pos_y', $data)) {
            $table->pos_y = $data['pos_y'] === null
                ? null
                : max(0, min(100, round((float) $data['pos_y'], 2)));
        }
        $table->save();

        return $table->fresh();
    }

    public function floorPlanPath(): ?string
    {
        $qr = RestaurantSetting::getValue('qr_tables', []);
        $qr = is_array($qr) ? $qr : [];
        $path = trim((string) ($qr['floor_plan_path'] ?? ''));

        return $path !== '' ? $path : null;
    }

    public function setFloorPlanPath(?string $path): void
    {
        $qr = RestaurantSetting::getValue('qr_tables', []);
        $qr = is_array($qr) ? $qr : [];
        if ($path === null) {
            unset($qr['floor_plan_path']);
        } else {
            $qr['floor_plan_path'] = $path;
        }
        RestaurantSetting::setValue('qr_tables', $qr);
    }

    public function tablesZipBytes(): string
    {
        $tables = RestaurantTable::query()
            ->where('is_active', true)
            ->orderBy('number')
            ->get();

        $tmp = tempnam(sys_get_temp_dir(), 'qrzip');
        if ($tmp === false) {
            throw new \RuntimeException('Impossibile creare ZIP temporaneo.');
        }
        $zipPath = $tmp.'.zip';
        @unlink($tmp);

        $zip = new ZipArchive();
        if ($zip->open($zipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            throw new \RuntimeException('Impossibile aprire ZIP.');
        }

        foreach ($tables as $table) {
            if (! $table->qr_path || ! Storage::disk('public')->exists($table->qr_path)) {
                $this->storeTableQr($table);
            }
            $contents = Storage::disk('public')->get($table->qr_path);
            $zip->addFromString('tavolo-'.$table->number.'.png', $contents);
        }
        $zip->close();

        $bytes = (string) file_get_contents($zipPath);
        @unlink($zipPath);

        return $bytes;
    }
}

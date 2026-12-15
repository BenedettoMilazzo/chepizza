<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Traits\ApiResponse;
use App\Models\Supplement;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class SupplementAdminController extends Controller
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        $query = Supplement::query()->orderBy('sort_order')->orderBy('name');

        if ($request->filled('q')) {
            $q = $request->string('q');
            $query->where(function ($builder) use ($q) {
                $builder->where('name', 'like', "%{$q}%")
                    ->orWhere('description', 'like', "%{$q}%");
            });
        }

        if ($request->has('is_active')) {
            $query->where('is_active', $request->boolean('is_active'));
        }

        $perPage = min((int) $request->input('per_page', 100), 500);
        $items = $query->paginate($perPage);

        return $this->success($items->items(), null, 200, [
            'current_page' => $items->currentPage(),
            'last_page' => $items->lastPage(),
            'per_page' => $items->perPage(),
            'total' => $items->total(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validateSupplement($request);
        if (empty($data['slug'])) {
            $data['slug'] = Str::slug($data['name']);
        }
        $item = Supplement::query()->create($data);

        return $this->success($item, 'Supplemento creato.', 201);
    }

    public function show(int $id): JsonResponse
    {
        return $this->success(Supplement::query()->findOrFail($id));
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $item = Supplement::query()->findOrFail($id);
        $data = $this->validateSupplement($request, $item->id);
        if (array_key_exists('slug', $data) && empty($data['slug']) && isset($data['name'])) {
            $data['slug'] = Str::slug($data['name']);
        }
        $item->update($data);

        return $this->success($item->fresh(), 'Supplemento aggiornato.');
    }

    public function destroy(int $id): JsonResponse
    {
        Supplement::query()->findOrFail($id)->delete();

        return $this->success(null, 'Supplemento eliminato.');
    }

    public function bulkDestroy(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer'],
        ]);
        $deleted = Supplement::query()->whereIn('id', $data['ids'])->delete();

        return $this->success(['deleted' => $deleted], "Eliminati {$deleted} supplementi.");
    }

    /**
     * @return array<string, mixed>
     */
    protected function validateSupplement(Request $request, ?int $ignoreId = null): array
    {
        return $request->validate([
            'name' => [
                $ignoreId ? 'sometimes' : 'required',
                'string',
                'max:160',
                Rule::unique('supplements', 'name')->ignore($ignoreId),
            ],
            'slug' => [
                'nullable',
                'string',
                'max:180',
                Rule::unique('supplements', 'slug')->ignore($ignoreId),
            ],
            'description' => ['nullable', 'string', 'max:255'],
            'price' => [$ignoreId ? 'sometimes' : 'required', 'numeric', 'min:0'],
            'is_active' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'external_id' => ['nullable', 'integer', 'min:0'],
        ]);
    }
}

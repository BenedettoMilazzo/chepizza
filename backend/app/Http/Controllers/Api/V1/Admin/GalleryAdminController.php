<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Traits\ApiResponse;
use App\Models\Gallery;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class GalleryAdminController extends Controller
{
    use ApiResponse;

    private function transform(Gallery $item): array
    {
        return [
            'id' => $item->id,
            'title' => $item->title,
            'alt' => $item->alt,
            'path' => $item->path,
            'url' => $this->publicUrl($item->path),
            'sort_order' => $item->sort_order,
            'is_visible' => $item->is_visible,
            'created_at' => optional($item->created_at)?->toIso8601String(),
        ];
    }

    private function publicUrl(string $path): string
    {
        if (str_starts_with($path, 'http://') || str_starts_with($path, 'https://')) {
            return $path;
        }

        return asset('storage/'.$path);
    }

    public function index(): JsonResponse
    {
        $items = Gallery::query()
            ->orderBy('sort_order')
            ->orderByDesc('id')
            ->get()
            ->map(fn (Gallery $g) => $this->transform($g))
            ->values()
            ->all();

        return $this->success($items);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'image' => ['required', 'image', 'max:5120'],
            'title' => ['nullable', 'string', 'max:160'],
            'alt' => ['nullable', 'string', 'max:160'],
            'is_visible' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
        ]);

        $path = $request->file('image')->store('gallery', 'public');
        $maxSort = (int) Gallery::query()->max('sort_order');

        $item = Gallery::query()->create([
            'title' => $data['title'] ?? null,
            'alt' => $data['alt'] ?? null,
            'path' => $path,
            'is_visible' => $data['is_visible'] ?? true,
            'sort_order' => $data['sort_order'] ?? ($maxSort + 1),
        ]);

        return $this->success($this->transform($item), 'Immagine caricata.', 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $item = Gallery::query()->findOrFail($id);
        $data = $request->validate([
            'title' => ['nullable', 'string', 'max:160'],
            'alt' => ['nullable', 'string', 'max:160'],
            'is_visible' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
            'image' => ['sometimes', 'image', 'max:5120'],
        ]);

        if ($request->hasFile('image')) {
            if ($item->path && Storage::disk('public')->exists($item->path)) {
                Storage::disk('public')->delete($item->path);
            }
            $data['path'] = $request->file('image')->store('gallery', 'public');
        }
        unset($data['image']);
        $item->update($data);

        return $this->success($this->transform($item->fresh()), 'Immagine aggiornata.');
    }

    public function destroy(int $id): JsonResponse
    {
        $item = Gallery::query()->findOrFail($id);
        if ($item->path && Storage::disk('public')->exists($item->path)) {
            Storage::disk('public')->delete($item->path);
        }
        $item->delete();

        return $this->success(null, 'Immagine eliminata.');
    }

    public function bulkDestroy(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer'],
        ]);

        $items = Gallery::query()->whereIn('id', $data['ids'])->get();
        $deleted = 0;
        foreach ($items as $item) {
            if ($item->path && Storage::disk('public')->exists($item->path)) {
                Storage::disk('public')->delete($item->path);
            }
            $item->delete();
            $deleted++;
        }

        return $this->success(['deleted' => $deleted], "Eliminate {$deleted} immagini.");
    }
}

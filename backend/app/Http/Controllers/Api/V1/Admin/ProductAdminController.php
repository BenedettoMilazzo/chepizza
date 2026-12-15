<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Traits\ApiResponse;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\ProductOption;
use App\Models\ProductOptionGroup;
use App\Services\Catalog\ElencomenuProductPushService;
use App\Services\Catalog\ProductSupplementSync;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class ProductAdminController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly ElencomenuProductPushService $elencomenuPush
    ) {}

    public function index(Request $request): JsonResponse
    {
        $query = Product::query()
            ->with(['category:id,name,slug', 'images'])
            ->orderBy('sort_order')
            ->orderBy('name');

        if ($request->boolean('trashed')) {
            $query->withTrashed();
        }

        if ($request->filled('category_id')) {
            $query->where('category_id', $request->integer('category_id'));
        }

        if ($request->filled('q')) {
            $q = $request->string('q');
            $query->where(function ($builder) use ($q) {
                $builder->where('name', 'like', "%{$q}%")
                    ->orWhere('slug', 'like', "%{$q}%")
                    ->orWhere('short_description', 'like', "%{$q}%");
            });
        }

        if ($request->has('is_available')) {
            $query->where('is_available', $request->boolean('is_available'));
        }

        if ($request->has('is_featured')) {
            $query->where('is_featured', $request->boolean('is_featured'));
        }

        $perPage = min((int) $request->input('per_page', 20), 100);
        $products = $query->paginate($perPage);

        return $this->success($products->items(), null, 200, [
            'current_page' => $products->currentPage(),
            'last_page' => $products->lastPage(),
            'per_page' => $products->perPage(),
            'total' => $products->total(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validateProduct($request);
        $relations = $this->extractRelations($data);

        if (empty($data['slug'])) {
            $data['slug'] = Str::slug($data['name']);
        }

        $product = DB::transaction(function () use ($data, $relations) {
            $product = Product::query()->create($data);
            $this->applyRelations($product, $relations);

            return $product;
        });

        $push = $this->elencomenuPush->pushCreated($product->fresh(['category', 'ingredients', 'allergens']));
        $message = 'Prodotto creato.';
        if (! ($push['ok'] ?? true) && empty($push['skipped'])) {
            $message .= ' Attenzione sync elencomenu: '.($push['message'] ?? 'errore');
        }

        return $this->success(
            $product->fresh()->load(['category', 'images', 'optionGroups.options', 'allergens', 'ingredients', 'supplements']),
            $message,
            201,
            ['elencomenu_push' => $push]
        );
    }

    public function show(int $id): JsonResponse
    {
        $product = Product::query()
            ->withTrashed()
            ->with(['category', 'images', 'optionGroups.options', 'allergens', 'ingredients', 'supplements'])
            ->findOrFail($id);

        return $this->success($product);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $product = Product::query()->findOrFail($id);
        $data = $this->validateProduct($request, $product->id);
        $relations = $this->extractRelations($data);

        if (array_key_exists('slug', $data) && empty($data['slug']) && isset($data['name'])) {
            $data['slug'] = Str::slug($data['name']);
        }

        DB::transaction(function () use ($product, $data, $relations) {
            $product->update($data);
            $this->applyRelations($product, $relations);
        });

        $fresh = $product->fresh(['category', 'ingredients', 'allergens']);
        $push = $this->elencomenuPush->pushUpdated($fresh);
        $message = 'Prodotto aggiornato.';
        if (! ($push['ok'] ?? true) && empty($push['skipped'])) {
            $message .= ' Attenzione sync elencomenu: '.($push['message'] ?? 'errore');
        }

        return $this->success(
            $fresh->load(['category', 'images', 'optionGroups.options', 'allergens', 'ingredients', 'supplements']),
            $message,
            200,
            ['elencomenu_push' => $push]
        );
    }

    public function destroy(int $id): JsonResponse
    {
        $product = Product::query()->findOrFail($id);
        $externalId = $product->external_source === 'elencomenu'
            ? (int) ($product->external_id ?? 0)
            : 0;
        $product->delete();
        $push = $this->elencomenuPush->pushDeleted($product, $externalId > 0 ? $externalId : null);

        $message = 'Prodotto eliminato.';
        if (! ($push['ok'] ?? true) && empty($push['skipped'])) {
            $message .= ' Attenzione sync elencomenu: '.($push['message'] ?? 'errore');
        }

        return $this->success(null, $message, 200, ['elencomenu_push' => $push]);
    }

    public function bulkDestroy(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer'],
        ]);

        $products = Product::query()->whereIn('id', $data['ids'])->get(['id', 'external_id', 'external_source']);
        $deleted = Product::query()->whereIn('id', $data['ids'])->delete();

        $pushResults = [];
        foreach ($products as $product) {
            $externalId = $product->external_source === 'elencomenu'
                ? (int) ($product->external_id ?? 0)
                : 0;
            $pushResults[] = $this->elencomenuPush->pushDeleted($product, $externalId > 0 ? $externalId : null);
        }

        $failed = collect($pushResults)->filter(fn ($r) => ! ($r['ok'] ?? true) && empty($r['skipped']))->count();
        $message = "Eliminati {$deleted} prodotti.";
        if ($failed > 0) {
            $message .= " Attenzione: {$failed} sync elencomenu non riuscite.";
        }

        return $this->success(
            ['deleted' => $deleted],
            $message,
            200,
            ['elencomenu_push' => ['ok' => $failed === 0, 'results' => $pushResults]]
        );
    }

    public function bulkDiscount(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer'],
            'discount_percent' => ['required', 'integer', 'min:0', 'max:90'],
        ]);

        $updated = Product::query()
            ->whereIn('id', $data['ids'])
            ->update(['discount_percent' => (int) $data['discount_percent']]);

        return $this->success(
            ['updated' => $updated, 'discount_percent' => (int) $data['discount_percent']],
            $data['discount_percent'] > 0
                ? "Sconto {$data['discount_percent']}% applicato a {$updated} prodotti."
                : "Sconto rimosso da {$updated} prodotti."
        );
    }

    public function storeImage(Request $request, int $id): JsonResponse
    {
        $product = Product::query()->findOrFail($id);

        $data = $request->validate([
            'image' => ['nullable', 'file', 'image', 'mimes:jpeg,jpg,png,webp,gif', 'max:5120'],
            'path' => ['nullable', 'string', 'max:500'],
            'alt' => ['nullable', 'string', 'max:255'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'is_primary' => ['nullable', 'boolean'],
        ]);

        if (! $request->hasFile('image') && empty($data['path'])) {
            return $this->error('Fornire un file image oppure path URL.', [
                'image' => ['Required without path.'],
            ], 422);
        }

        $path = $data['path'] ?? null;
        if ($request->hasFile('image')) {
            $path = $request->file('image')->store('products/'.$product->id, 'public');
        }

        if ($request->boolean('is_primary')) {
            ProductImage::query()
                ->where('product_id', $product->id)
                ->update(['is_primary' => false]);
        }

        $image = ProductImage::query()->create([
            'product_id' => $product->id,
            'path' => $path,
            'alt' => $data['alt'] ?? $product->name,
            'sort_order' => $data['sort_order'] ?? 0,
            'is_primary' => $request->boolean('is_primary'),
        ]);

        return $this->success($image->fresh(), 'Immagine aggiunta.', 201);
    }

    public function destroyImage(int $id, int $imageId): JsonResponse
    {
        $product = Product::query()->findOrFail($id);
        $image = ProductImage::query()
            ->where('product_id', $product->id)
            ->where('id', $imageId)
            ->firstOrFail();

        $path = $image->path;
        $wasPrimary = $image->is_primary;
        $image->delete();

        if ($path && ! str_starts_with($path, 'http')) {
            \Illuminate\Support\Facades\Storage::disk('public')->delete($path);
        }

        if ($wasPrimary) {
            $next = ProductImage::query()
                ->where('product_id', $product->id)
                ->orderBy('sort_order')
                ->orderBy('id')
                ->first();
            if ($next) {
                $next->update(['is_primary' => true]);
            }
        }

        return $this->success(null, 'Immagine eliminata.');
    }

    public function setPrimaryImage(int $id, int $imageId): JsonResponse
    {
        $product = Product::query()->findOrFail($id);
        $image = ProductImage::query()
            ->where('product_id', $product->id)
            ->where('id', $imageId)
            ->firstOrFail();

        ProductImage::query()
            ->where('product_id', $product->id)
            ->update(['is_primary' => false]);
        $image->update(['is_primary' => true]);

        return $this->success($image->fresh(), 'Immagine principale aggiornata.');
    }

    /**
     * @return array<string, mixed>
     */
    protected function validateProduct(Request $request, ?int $ignoreId = null): array
    {
        return $request->validate([
            'category_id' => [$ignoreId ? 'sometimes' : 'required', 'integer', 'exists:categories,id'],
            'name' => [$ignoreId ? 'sometimes' : 'required', 'string', 'max:255'],
            'slug' => [
                'nullable',
                'string',
                'max:255',
                Rule::unique('products', 'slug')->ignore($ignoreId),
            ],
            'description' => [$ignoreId ? 'sometimes' : 'required', 'string'],
            'short_description' => ['nullable', 'string', 'max:500'],
            'base_price' => [$ignoreId ? 'sometimes' : 'required', 'numeric', 'min:0', 'decimal:0,2'],
            'discount_percent' => ['nullable', 'integer', 'min:0', 'max:90'],
            'is_available' => ['nullable', 'boolean'],
            'is_featured' => ['nullable', 'boolean'],
            'is_visible' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'prep_minutes' => ['nullable', 'integer', 'min:0'],
            'option_groups' => ['nullable', 'array'],
            'option_groups.*.id' => ['nullable', 'integer'],
            'option_groups.*.name' => ['required_with:option_groups', 'string', 'max:255'],
            'option_groups.*.min_select' => ['nullable', 'integer', 'min:0'],
            'option_groups.*.max_select' => ['nullable', 'integer', 'min:0'],
            'option_groups.*.is_required' => ['nullable', 'boolean'],
            'option_groups.*.sort_order' => ['nullable', 'integer', 'min:0'],
            'option_groups.*.options' => ['nullable', 'array'],
            'option_groups.*.options.*.id' => ['nullable', 'integer'],
            'option_groups.*.options.*.name' => ['required_with:option_groups.*.options', 'string', 'max:255'],
            'option_groups.*.options.*.price_delta' => ['nullable', 'numeric'],
            'option_groups.*.options.*.is_available' => ['nullable', 'boolean'],
            'option_groups.*.options.*.sort_order' => ['nullable', 'integer', 'min:0'],
            'supplement_ids' => ['nullable', 'array'],
            'supplement_ids.*' => ['integer', 'exists:supplements,id'],
            'allergen_ids' => ['nullable', 'array'],
            'allergen_ids.*' => ['integer', 'exists:allergens,id'],
            'ingredient_ids' => ['nullable', 'array'],
            'ingredient_ids.*' => ['integer', 'exists:ingredients,id'],
        ]);
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array{option_groups: mixed, supplement_ids: mixed, allergen_ids: mixed, ingredient_ids: mixed}
     */
    protected function extractRelations(array &$data): array
    {
        $relations = [
            'option_groups' => $data['option_groups'] ?? null,
            'supplement_ids' => $data['supplement_ids'] ?? null,
            'allergen_ids' => $data['allergen_ids'] ?? null,
            'ingredient_ids' => $data['ingredient_ids'] ?? null,
        ];
        unset(
            $data['option_groups'],
            $data['supplement_ids'],
            $data['allergen_ids'],
            $data['ingredient_ids']
        );

        return $relations;
    }

    /**
     * @param  array{option_groups: mixed, supplement_ids: mixed, allergen_ids: mixed, ingredient_ids: mixed}  $relations
     */
    protected function applyRelations(Product $product, array $relations): void
    {
        if (is_array($relations['option_groups'])) {
            $this->syncOptionGroups($product, $relations['option_groups']);
        }
        if (is_array($relations['allergen_ids'])) {
            $product->allergens()->sync($relations['allergen_ids']);
        }
        if (is_array($relations['ingredient_ids'])) {
            $sync = [];
            foreach ($relations['ingredient_ids'] as $id) {
                $sync[(int) $id] = ['is_removable' => true, 'is_default' => true];
            }
            $product->ingredients()->sync($sync);
        }
        if (is_array($relations['supplement_ids'])) {
            app(ProductSupplementSync::class)->sync($product, $relations['supplement_ids']);
        }
    }

    /**
     * Replace option groups for MVP sync (keeps ids when provided).
     *
     * @param  list<array<string, mixed>>  $groups
     */
    protected function syncOptionGroups(Product $product, array $groups): void
    {
        $keptGroupIds = [];

        foreach ($groups as $index => $groupData) {
            $groupId = $groupData['id'] ?? null;
            $attrs = [
                'name' => $groupData['name'],
                'min_select' => $groupData['min_select'] ?? 0,
                'max_select' => $groupData['max_select'] ?? 1,
                'is_required' => (bool) ($groupData['is_required'] ?? false),
                'sort_order' => $groupData['sort_order'] ?? $index,
            ];

            if ($groupId) {
                $group = ProductOptionGroup::query()
                    ->where('product_id', $product->id)
                    ->where('id', $groupId)
                    ->first();
                if ($group) {
                    $group->update($attrs);
                } else {
                    $group = $product->optionGroups()->create($attrs);
                }
            } else {
                $group = $product->optionGroups()->create($attrs);
            }

            $keptGroupIds[] = $group->id;
            $keptOptionIds = [];

            foreach ($groupData['options'] ?? [] as $optIndex => $optData) {
                $optId = $optData['id'] ?? null;
                $optAttrs = [
                    'name' => $optData['name'],
                    'price_delta' => $optData['price_delta'] ?? 0,
                    'is_available' => (bool) ($optData['is_available'] ?? true),
                    'sort_order' => $optData['sort_order'] ?? $optIndex,
                ];

                if ($optId) {
                    $option = ProductOption::query()
                        ->where('product_option_group_id', $group->id)
                        ->where('id', $optId)
                        ->first();
                    if ($option) {
                        $option->update($optAttrs);
                    } else {
                        $option = $group->options()->create($optAttrs);
                    }
                } else {
                    $option = $group->options()->create($optAttrs);
                }
                $keptOptionIds[] = $option->id;
            }

            ProductOption::query()
                ->where('product_option_group_id', $group->id)
                ->whereNotIn('id', $keptOptionIds)
                ->delete();
        }

        $toDelete = ProductOptionGroup::query()
            ->where('product_id', $product->id)
            ->whereNotIn('id', $keptGroupIds)
            ->get();

        foreach ($toDelete as $group) {
            $group->options()->delete();
            $group->delete();
        }
    }
}

<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Enums\CouponType;
use App\Http\Controllers\Controller;
use App\Http\Traits\ApiResponse;
use App\Models\Coupon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CouponAdminController extends Controller
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        $query = Coupon::query()->withCount('redemptions')->orderByDesc('created_at');

        if ($request->filled('q')) {
            $q = $request->string('q');
            $query->where(function ($builder) use ($q) {
                $builder->where('code', 'like', "%{$q}%")
                    ->orWhere('name', 'like', "%{$q}%");
            });
        }

        if ($request->has('is_active')) {
            $query->where('is_active', $request->boolean('is_active'));
        }

        $perPage = min((int) $request->input('per_page', 20), 100);
        $coupons = $query->paginate($perPage);

        return $this->success($coupons->items(), null, 200, [
            'current_page' => $coupons->currentPage(),
            'last_page' => $coupons->lastPage(),
            'per_page' => $coupons->perPage(),
            'total' => $coupons->total(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validateCoupon($request);
        $data['code'] = strtoupper($data['code']);

        $coupon = Coupon::query()->create($data);

        return $this->success($coupon, 'Coupon creato.', 201);
    }

    public function show(int $id): JsonResponse
    {
        $coupon = Coupon::query()->withCount('redemptions')->findOrFail($id);

        return $this->success($coupon);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $coupon = Coupon::query()->findOrFail($id);
        $data = $this->validateCoupon($request, $coupon->id);

        if (isset($data['code'])) {
            $data['code'] = strtoupper($data['code']);
        }

        $coupon->update($data);

        return $this->success($coupon->fresh()->loadCount('redemptions'), 'Coupon aggiornato.');
    }

    public function destroy(int $id): JsonResponse
    {
        $coupon = Coupon::query()->findOrFail($id);
        $coupon->delete();

        return $this->success(null, 'Coupon eliminato.');
    }

    public function bulkDestroy(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer'],
        ]);

        $deleted = Coupon::query()->whereIn('id', $data['ids'])->delete();

        return $this->success(['deleted' => $deleted], "Eliminati {$deleted} coupon.");
    }

    /**
     * @return array<string, mixed>
     */
    protected function validateCoupon(Request $request, ?int $ignoreId = null): array
    {
        return $request->validate([
            'code' => [
                $ignoreId ? 'sometimes' : 'required',
                'string',
                'max:50',
                Rule::unique('coupons', 'code')->ignore($ignoreId),
            ],
            'name' => [$ignoreId ? 'sometimes' : 'required', 'string', 'max:255'],
            'type' => [$ignoreId ? 'sometimes' : 'required', Rule::enum(CouponType::class)],
            'value' => [$ignoreId ? 'sometimes' : 'required', 'numeric', 'min:0'],
            'min_order_amount' => ['nullable', 'numeric', 'min:0'],
            'max_uses' => ['nullable', 'integer', 'min:1'],
            'max_uses_per_user' => ['nullable', 'integer', 'min:1'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
            'is_active' => ['nullable', 'boolean'],
        ]);
    }
}

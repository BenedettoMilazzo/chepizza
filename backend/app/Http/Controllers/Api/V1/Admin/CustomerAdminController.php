<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Http\Traits\ApiResponse;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CustomerAdminController extends Controller
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        $query = User::query()
            ->whereIn('role', UserRole::storeCustomerValues())
            ->withCount('orders')
            ->orderByDesc('created_at');

        if ($request->filled('q')) {
            $q = $request->string('q');
            $query->where(function ($builder) use ($q) {
                $builder->where('name', 'like', "%{$q}%")
                    ->orWhere('email', 'like', "%{$q}%")
                    ->orWhere('phone', 'like', "%{$q}%");
            });
        }

        $perPage = min((int) $request->input('per_page', 20), 100);
        $customers = $query->paginate($perPage);

        $items = collect($customers->items())->map(function (User $user) {
            $data = (new UserResource($user))->resolve();
            $data['orders_count'] = $user->orders_count;

            return $data;
        })->values()->all();

        return $this->success($items, null, 200, [
            'current_page' => $customers->currentPage(),
            'last_page' => $customers->lastPage(),
            'per_page' => $customers->perPage(),
            'total' => $customers->total(),
        ]);
    }

    public function show(int $id): JsonResponse
    {
        $user = User::query()
            ->whereIn('role', UserRole::storeCustomerValues())
            ->withCount('orders')
            ->with(['addresses', 'orders' => fn ($q) => $q->orderByDesc('created_at')->limit(20)])
            ->findOrFail($id);

        $data = (new UserResource($user))->resolve();
        $data['orders_count'] = $user->orders_count;
        $data['addresses'] = $user->addresses->map(fn ($a) => [
            'id' => $a->id,
            'label' => $a->label,
            'recipient_name' => $a->recipient_name,
            'phone' => $a->phone,
            'street' => $a->street,
            'street_number' => $a->street_number,
            'city' => $a->city,
            'province' => $a->province,
            'postal_code' => $a->postal_code,
            'notes' => $a->notes,
            'is_default' => (bool) $a->is_default,
        ])->values()->all();
        $data['orders'] = $user->orders->map(fn ($o) => [
            'id' => $o->id,
            'number' => $o->number,
            'status' => $o->status?->value ?? $o->status,
            'total' => number_format((float) $o->total, 2, '.', ''),
            'created_at' => optional($o->created_at)?->toIso8601String(),
        ])->values()->all();

        return $this->success($data);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $user = User::query()
            ->whereIn('role', UserRole::storeCustomerValues())
            ->findOrFail($id);

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'first_name' => ['nullable', 'string', 'max:80'],
            'last_name' => ['nullable', 'string', 'max:80'],
            'email' => ['sometimes', 'email', 'max:190', 'unique:users,email,'.$user->id],
            'phone' => ['nullable', 'string', 'max:40'],
            'phone_mobile' => ['nullable', 'string', 'max:40'],
            'codice_fiscale' => ['nullable', 'string', 'max:16'],
            'date_of_birth' => ['nullable', 'date'],
            'company_name' => ['nullable', 'string', 'max:160'],
            'vat_number' => ['nullable', 'string', 'max:32'],
            'pec' => ['nullable', 'email', 'max:190'],
            'sdi_code' => ['nullable', 'string', 'max:7'],
            'marketing_opt_in' => ['sometimes', 'boolean'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $user->fill($data);
        if (array_key_exists('first_name', $data) || array_key_exists('last_name', $data)) {
            $user->syncDisplayName();
        }
        $user->save();

        return $this->success((new UserResource($user->fresh()))->resolve(), 'Anagrafica aggiornata.');
    }
}

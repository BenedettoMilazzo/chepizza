<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Http\Traits\ApiResponse;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class UserAdminController extends Controller
{
    use ApiResponse;

    private function managedRoles(): array
    {
        return [
            UserRole::Admin->value,
            UserRole::Editor->value,
            UserRole::Rider->value,
            UserRole::Pizzaiolo->value,
            UserRole::User->value,
        ];
    }

    private function panelRoles(): array
    {
        return UserRole::panelValues();
    }

    public function index(Request $request): JsonResponse
    {
        $query = User::query()
            ->whereIn('role', $this->managedRoles())
            ->withCount('orders')
            ->orderBy('name');

        if ($request->filled('q')) {
            $q = $request->string('q');
            $query->where(function ($builder) use ($q) {
                $builder->where('name', 'like', "%{$q}%")
                    ->orWhere('email', 'like', "%{$q}%")
                    ->orWhere('phone', 'like', "%{$q}%")
                    ->orWhere('first_name', 'like', "%{$q}%")
                    ->orWhere('last_name', 'like', "%{$q}%")
                    ->orWhere('codice_fiscale', 'like', "%{$q}%");
            });
        }

        if ($request->filled('role')) {
            $query->where('role', $request->string('role'));
        }

        $users = $query->get()->map(function (User $u) {
            $data = (new UserResource($u))->resolve();
            $data['orders_count'] = $u->orders_count;

            return $data;
        })->values()->all();

        return $this->success($users);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['nullable', 'string', 'max:120'],
            'first_name' => ['nullable', 'string', 'max:80'],
            'last_name' => ['nullable', 'string', 'max:80'],
            'email' => ['required', 'email', 'max:190', 'unique:users,email'],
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
            'password' => ['required', 'confirmed', Password::defaults()],
            'role' => ['required', Rule::in($this->managedRoles())],
        ]);

        if (empty($data['name'])) {
            $data['name'] = trim(($data['first_name'] ?? '').' '.($data['last_name'] ?? '')) ?: $data['email'];
        }

        $user = User::query()->create($data);

        return $this->success((new UserResource($user))->resolve(), 'Utente creato.', 201);
    }

    public function show(int $id): JsonResponse
    {
        $user = User::query()
            ->whereIn('role', $this->managedRoles())
            ->withCount('orders')
            ->with(['addresses'])
            ->findOrFail($id);

        $data = (new UserResource($user))->resolve();
        $data['orders_count'] = $user->orders_count;
        $data['addresses'] = $user->addresses;

        return $this->success($data);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $user = User::query()
            ->whereIn('role', $this->managedRoles())
            ->findOrFail($id);

        $data = $request->validate([
            'name' => ['sometimes', 'nullable', 'string', 'max:120'],
            'first_name' => ['nullable', 'string', 'max:80'],
            'last_name' => ['nullable', 'string', 'max:80'],
            'email' => ['sometimes', 'required', 'email', 'max:190', Rule::unique('users', 'email')->ignore($user->id)],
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
            'password' => ['nullable', 'confirmed', Password::defaults()],
            'role' => ['sometimes', 'required', Rule::in($this->managedRoles())],
        ]);

        if (empty($data['password'])) {
            unset($data['password']);
        }

        if (
            isset($data['role'])
            && $user->role === UserRole::Admin
            && $data['role'] !== UserRole::Admin->value
        ) {
            $adminCount = User::query()->where('role', UserRole::Admin)->count();
            if ($adminCount <= 1) {
                return $this->error('Deve restare almeno un admin.', null, 422);
            }
        }

        $user->fill($data);
        if (array_key_exists('first_name', $data) || array_key_exists('last_name', $data)) {
            $user->syncDisplayName();
        }
        $user->save();

        return $this->success((new UserResource($user->fresh()))->resolve(), 'Utente aggiornato.');
    }

    public function destroy(int $id): JsonResponse
    {
        $user = User::query()
            ->whereIn('role', $this->managedRoles())
            ->findOrFail($id);

        if ($requestUser = request()->user()) {
            if ((int) $requestUser->id === (int) $user->id) {
                return $this->error('Non puoi eliminare il tuo account.', null, 422);
            }
        }

        if ($user->role === UserRole::Admin) {
            $adminCount = User::query()->where('role', UserRole::Admin)->count();
            if ($adminCount <= 1) {
                return $this->error('Deve restare almeno un admin.', null, 422);
            }
        }

        $user->delete();

        return $this->success(null, 'Utente eliminato.');
    }

    public function bulkDestroy(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer'],
        ]);

        $authId = (int) $request->user()->id;
        $ids = collect($data['ids'])->map(fn ($id) => (int) $id)->reject(fn ($id) => $id === $authId)->values();

        $users = User::query()
            ->whereIn('role', $this->managedRoles())
            ->whereIn('id', $ids)
            ->get();

        $adminIds = $users->where('role', UserRole::Admin)->pluck('id');
        $remainingAdmins = User::query()
            ->where('role', UserRole::Admin)
            ->whereNotIn('id', $adminIds)
            ->count();

        if ($adminIds->isNotEmpty() && $remainingAdmins < 1) {
            return $this->error('L’operazione rimuoverebbe tutti gli admin.', null, 422);
        }

        $deleted = 0;
        foreach ($users as $user) {
            $user->delete();
            $deleted++;
        }

        return $this->success(['deleted' => $deleted], "Eliminati {$deleted} utenti.");
    }
}

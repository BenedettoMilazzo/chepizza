<?php

namespace App\Models;

use App\Enums\UserRole;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable, SoftDeletes;

    protected $fillable = [
        'name',
        'first_name',
        'last_name',
        'email',
        'google_id',
        'password',
        'phone',
        'phone_mobile',
        'codice_fiscale',
        'date_of_birth',
        'company_name',
        'vat_number',
        'pec',
        'sdi_code',
        'marketing_opt_in',
        'notes',
        'role',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected $casts = [
        'email_verified_at' => 'datetime',
        'date_of_birth' => 'date',
        'marketing_opt_in' => 'boolean',
        'password' => 'hashed',
        'role' => UserRole::class,
    ];

    public function addresses(): HasMany
    {
        return $this->hasMany(CustomerAddress::class);
    }

    public function carts(): HasMany
    {
        return $this->hasMany(Cart::class);
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class);
    }

    public function couponRedemptions(): HasMany
    {
        return $this->hasMany(CouponRedemption::class);
    }

    public function wishlistItems(): HasMany
    {
        return $this->hasMany(WishlistItem::class);
    }

    public function isAdmin(): bool
    {
        return $this->role === UserRole::Admin;
    }

    public function isStaff(): bool
    {
        return $this->isPanelUser();
    }

    public function isPanelUser(): bool
    {
        return $this->role instanceof UserRole
            ? $this->role->isPanelRole()
            : in_array((string) $this->role, UserRole::panelValues(), true);
    }

    public function isStoreCustomer(): bool
    {
        return $this->role instanceof UserRole
            ? $this->role->isStoreCustomer()
            : in_array((string) $this->role, UserRole::storeCustomerValues(), true);
    }

    public function hasRole(UserRole|string|array $roles): bool
    {
        $roles = is_array($roles) ? $roles : [$roles];
        $values = array_map(
            fn ($r) => $r instanceof UserRole ? $r->value : $r,
            $roles
        );

        return in_array($this->role->value, $values, true);
    }

    public function syncDisplayName(): void
    {
        $parts = array_filter([$this->first_name, $this->last_name]);
        if ($parts) {
            $this->name = implode(' ', $parts);
        }
    }
}

<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'first_name' => $this->first_name,
            'last_name' => $this->last_name,
            'email' => $this->email,
            'phone' => $this->phone,
            'phone_mobile' => $this->phone_mobile,
            'codice_fiscale' => $this->codice_fiscale,
            'date_of_birth' => optional($this->date_of_birth)?->format('Y-m-d'),
            'company_name' => $this->company_name,
            'vat_number' => $this->vat_number,
            'pec' => $this->pec,
            'sdi_code' => $this->sdi_code,
            'marketing_opt_in' => (bool) $this->marketing_opt_in,
            'notes' => $this->notes,
            'role' => $this->role?->value ?? $this->role,
            'role_label' => $this->role?->label(),
            'email_verified_at' => $this->email_verified_at,
            'created_at' => $this->created_at,
        ];
    }
}

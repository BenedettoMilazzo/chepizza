<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CartResource extends JsonResource
{
    /** @var list<array<string, mixed>> */
    protected array $cartWarnings = [];

    /**
     * @param  list<array<string, mixed>>  $warnings
     */
    public function withWarnings(array $warnings): static
    {
        $this->cartWarnings = $warnings;

        return $this;
    }

    public function toArray(Request $request): array
    {
        $data = is_array($this->resource) ? $this->resource : [];

        if (! empty($this->cartWarnings)) {
            $data['warnings'] = $this->cartWarnings;
        }

        return $data;
    }
}

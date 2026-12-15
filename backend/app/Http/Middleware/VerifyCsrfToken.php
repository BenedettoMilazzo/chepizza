<?php

namespace App\Http\Middleware;

use Illuminate\Foundation\Http\Middleware\VerifyCsrfToken as Middleware;

class VerifyCsrfToken extends Middleware
{
    /**
     * The URIs that should be excluded from CSRF verification.
     *
     * @var array<int, string>
     */
    protected $except = [
        // Token auth (Bearer / X-Cart-Token) — SPA does not send X-XSRF-TOKEN.
        // Prevents 419 when Sanctum stateful middleware runs for localhost:4200.
        'api/*',
    ];
}

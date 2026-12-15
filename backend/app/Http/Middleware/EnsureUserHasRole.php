<?php

namespace App\Http\Middleware;

use App\Enums\UserRole;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserHasRole
{
    /**
     * @param  string  ...$roles
     */
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (! $user) {
            return response()->json([
                'data' => null,
                'meta' => null,
                'message' => 'Unauthenticated.',
                'errors' => null,
            ], 401);
        }

        $allowed = array_map(
            fn (string $role) => strtolower($role),
            $roles
        );

        $userRole = $user->role instanceof UserRole
            ? $user->role->value
            : (string) $user->role;

        if (! in_array(strtolower($userRole), $allowed, true)) {
            return response()->json([
                'data' => null,
                'meta' => null,
                'message' => 'Forbidden.',
                'errors' => null,
            ], 403);
        }

        return $next($request);
    }
}

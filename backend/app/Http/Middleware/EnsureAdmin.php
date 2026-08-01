<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (!$user || (int) $user->role_id !== 1) {
            return response()->json([
                'success' => false,
                'message' => 'Bạn không có quyền quản trị.',
            ], 403);
        }

        return $next($request);
    }
}

<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\LoginRequest;
use App\Models\User;
use Illuminate\Support\Facades\Hash;

class LoginController extends Controller
{
    public function login(LoginRequest $request)
    {
        $user = User::where('email', $request->email)->first();

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'Email không tồn tại',
            ], 401);
        }

        if (!Hash::check($request->password, $user->password)) {
            return response()->json([
                'success' => false,
                'message' => 'Mật khẩu không chính xác',
            ], 401);
        }

        if (method_exists($user, 'isActive') && !$user->isActive()) {
            return response()->json([
                'success' => false,
                'message' => 'Tài khoản này đã bị vô hiệu hóa',
            ], 403);
        }

        if (method_exists($user, 'clearToken')) {
            $user->clearToken();
        }

        $token = $user->generateToken();

        return response()->json([
            'success' => true,
            'message' => 'Đăng nhập thành công',

            'token' => $token,
            'access_token' => $token,
            'token_type' => 'Bearer',

            'data' => [
                'access_token' => $token,
                'token' => $token,
                'token_type' => 'Bearer',
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name ?? $user->full_name,
                    'email' => $user->email,
                    'avatar' => $user->avatar,
                    'role_id' => (int) $user->role_id,
                    'is_active' => (bool) $user->is_active,
                ],
            ],
        ]);
    }
}

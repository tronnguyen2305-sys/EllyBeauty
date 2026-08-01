<?php

namespace App\Http\Controllers;

use App\Mail\AdminResetPasswordMail;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Throwable;

class ResetPasswordController extends Controller
{
    /**
     * Admin chọn tài khoản và yêu cầu gửi email đặt lại mật khẩu.
     */
    public function initiateResetPassword(
        Request $request,
        int $userId
    ): JsonResponse {
        $user = User::findUserById($userId);

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'Tài khoản không tồn tại.',
            ], 404);
        }

        if (!$user->email) {
            return response()->json([
                'success' => false,
                'message' => 'Tài khoản chưa có email để nhận liên kết đặt lại mật khẩu.',
            ], 422);
        }

        $plainToken = Str::random(64);
        $expiresAt = now()->addMinutes(
            (int) config('auth.passwords.users.expire', 60)
        );

        try {
            $saved = User::saveResetToken(
                $user->id,
                Hash::make($plainToken),
                $expiresAt
            );

            if (!$saved) {
                throw new \RuntimeException('Không thể lưu token đặt lại mật khẩu.');
            }

            $query = http_build_query([
                'token' => $plainToken,
                'email' => $user->email,
            ]);

            $resetUrl = rtrim(
                (string) config('app.frontend_url'),
                '/'
            ) . '/reset-password?' . $query;

            Mail::to($user->email)->send(
                new AdminResetPasswordMail(
                    $user,
                    $resetUrl,
                    $expiresAt
                )
            );

            return response()->json([
                'success' => true,
                'message' => 'Đã gửi liên kết đặt lại mật khẩu đến ' . $user->email . '.',
                'expires_at' => $expiresAt->toIso8601String(),
            ]);
        } catch (Throwable $error) {
            User::deleteResetToken($user->email);

            Log::error('ADMIN RESET PASSWORD MAIL ERROR', [
                'user_id' => $user->id,
                'email' => $user->email,
                'message' => $error->getMessage(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Không thể gửi email đặt lại mật khẩu. Hãy kiểm tra cấu hình MAIL trong file .env.',
                'error' => config('app.debug') ? $error->getMessage() : null,
            ], 500);
        }
    }

    /**
     * User truy cập link trong email. Hệ thống kiểm tra token và hạn dùng.
     */
    public function validateResetLink(Request $request): JsonResponse
    {
        $email = trim((string) $request->query('email'));
        $token = trim((string) $request->query('token'));

        if (!$this->validateNotEmpty([$email, $token])) {
            return response()->json([
                'success' => false,
                'message' => 'Liên kết đặt lại mật khẩu không đầy đủ.',
            ], 422);
        }

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return response()->json([
                'success' => false,
                'message' => 'Email trong liên kết không hợp lệ.',
            ], 422);
        }

        if (!User::checkResetToken($email, $token)) {
            return response()->json([
                'success' => false,
                'message' => 'Liên kết không hợp lệ hoặc đã hết hạn.',
            ], 422);
        }

        $user = User::findUserByEmail($email);

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'Tài khoản không tồn tại.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'message' => 'Liên kết hợp lệ.',
            'data' => [
                'name' => $user->name,
                'email' => $user->email,
            ],
        ]);
    }

    /**
     * User nhập mật khẩu mới và xác nhận mật khẩu.
     */
    public function submitNewPassword(Request $request): JsonResponse
    {
        $email = trim((string) $request->input('email'));
        $token = trim((string) $request->input('token'));
        $newPassword = (string) $request->input(
            'newPassword',
            $request->input('password')
        );
        $confirmPassword = (string) $request->input(
            'confirmPassword',
            $request->input('password_confirmation')
        );

        // Rẽ nhánh 2: kiểm tra rỗng.
        if (!$this->validateNotEmpty([
            $email,
            $token,
            $newPassword,
            $confirmPassword,
        ])) {
            return response()->json([
                'success' => false,
                'message' => 'Vui lòng điền đầy đủ thông tin.',
            ], 422);
        }

        // Rẽ nhánh 3: kiểm tra mật khẩu và xác nhận có khớp không.
        if (!$this->validatePasswordMatch(
            $newPassword,
            $confirmPassword
        )) {
            return response()->json([
                'success' => false,
                'message' => 'Mật khẩu xác nhận không khớp.',
            ], 422);
        }

        // Rẽ nhánh 4: kiểm tra độ mạnh của mật khẩu mới.
        if (!$this->validatePasswordStrength($newPassword)) {
            return response()->json([
                'success' => false,
                'message' => 'Mật khẩu phải có ít nhất 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.',
            ], 422);
        }

        // Kiểm tra lại token ngay trước khi cập nhật mật khẩu.
        if (!User::checkResetToken($email, $token)) {
            return response()->json([
                'success' => false,
                'message' => 'Liên kết không hợp lệ hoặc đã hết hạn.',
            ], 422);
        }

        $user = User::findUserByEmail($email);

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'Tài khoản không tồn tại.',
            ], 404);
        }

        try {
            DB::transaction(function () use ($user, $email, $newPassword): void {
                // Bước 13: lưu mật khẩu mới vào CSDL.
                if (!$user->updatePassword($newPassword)) {
                    throw new \RuntimeException('Không thể cập nhật mật khẩu.');
                }

                // Bước 15: xóa toàn bộ phiên đăng nhập cũ.
                $user->deleteAllSessions();

                // Token chỉ được dùng một lần.
                User::deleteResetToken($email);
            });

            return response()->json([
                'success' => true,
                'message' => 'Đặt lại mật khẩu thành công.',
            ]);
        } catch (Throwable $error) {
            Log::error('RESET PASSWORD ERROR', [
                'user_id' => $user->id,
                'email' => $email,
                'message' => $error->getMessage(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Không thể đặt lại mật khẩu lúc này.',
                'error' => config('app.debug') ? $error->getMessage() : null,
            ], 500);
        }
    }

    private function validateNotEmpty(array $fields): bool
    {
        foreach ($fields as $field) {
            if ($field === null || trim((string) $field) === '') {
                return false;
            }
        }

        return true;
    }

    private function validatePasswordMatch(
        string $password,
        string $confirmPassword
    ): bool {
        return hash_equals($password, $confirmPassword);
    }

    private function validatePasswordStrength(string $password): bool
    {
        return strlen($password) >= 8
            && preg_match('/[A-Z]/', $password)
            && preg_match('/[a-z]/', $password)
            && preg_match('/[0-9]/', $password)
            && preg_match('/[\W_]/', $password);
    }
}

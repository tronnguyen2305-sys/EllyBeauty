<?php

namespace App\Http\Controllers;

use App\Mail\WelcomeMail;
use App\Models\Address;
use App\Models\User;
use App\Models\UserProfile;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

/**
 * ::C_DangKy / ::C_DangNhap / ::C_DoiMatKhau / ::C_CapNhat / ::C_DangXuat (Controller)
 *
 * Gộp chung các Controller trong sơ đồ tuần tự Đăng ký, Đăng nhập,
 * Đổi mật khẩu, Cập nhật tài khoản, Đăng xuất vào MỘT file Controller
 * (không tách riêng từng file theo sơ đồ). Tên phương thức được đặt
 * khớp 100% với tên bước gọi trong các sơ đồ tuần tự tương ứng.
 * Boundary (View) tương ứng ở phía React: Register.jsx, Login.jsx,
 * Profile.jsx. Entity tương ứng: App\Models\User (::E_TaiKhoan).
 */
class AuthController extends Controller
{
    // ==================================================================
    // ::C_DangKy — Sơ đồ "Đăng ký" (Trường hợp 1: Email và Mật khẩu)
    // ==================================================================

    /** Bước 4: submitRegistration(email, password, confirmPassword) */
    public function submitRegistration(Request $request): JsonResponse
    {
        $email = $request->input('email');
        $password = $request->input('password');
        $confirmPassword = $request->input('password_confirmation');
        $name = $request->input('name');

        // Bước 5: validateNotEmpty(email, password, confirmPassword)
        if (!$this->validateNotEmpty([$email, $password, $confirmPassword])) {
            // Bước 6: Lỗi "Vui lòng điền đầy đủ thông tin"
            return response()->json([
                'success' => false,
                'message' => 'Vui lòng điền đầy đủ thông tin',
            ], 422);
        }

        // Bước 8: validateEmailFormat(email)
        if (!$this->validateEmailFormat($email)) {
            // Bước 9: Lỗi "Email không đúng định dạng"
            return response()->json([
                'success' => false,
                'message' => 'Email không đúng định dạng',
            ], 422);
        }

        // Bước 11: validatePasswordStrength(password)
        if (!$this->validatePasswordStrength($password)) {
            // Bước 12: Lỗi "Mật khẩu chưa đủ mạnh"
            return response()->json([
                'success' => false,
                'message' => 'Mật khẩu chưa đủ mạnh',
            ], 422);
        }

        // Bước 14: validatePasswordMatch(password, confirmPassword)
        if (!$this->validatePasswordMatch($password, $confirmPassword)) {
            // Bước 15: Lỗi "Mật khẩu xác nhận không khớp"
            return response()->json([
                'success' => false,
                'message' => 'Mật khẩu xác nhận không khớp',
            ], 422);
        }

        // Bước 17: checkEmailExists(email) -> ::E_TaiKhoan
        if (User::checkEmailExists($email)) {
            // Bước 19: Lỗi "Email đã được sử dụng"
            return response()->json([
                'success' => false,
                'message' => 'Email đã được sử dụng',
            ], 422);
        }

        // Bước 21: encryptPassword(password)
        $hashedPassword = $this->encryptPassword($password);

        // Bước 22: createUser(email, hashedPassword) -> ::E_TaiKhoan
        $user = User::createUser($email, $hashedPassword, [
            'name' => $name ?: explode('@', $email)[0],
        ]);

        $token = $user->createSession();

        try {
            Mail::to($user->email)->send(new WelcomeMail($user));
        } catch (\Exception $e) {
            Log::error('MAIL ERROR: ' . $e->getMessage());
        }

        // Bước 25: Thông báo "Đăng ký thành công"
        return response()->json([
            'success' => true,
            'message' => 'Đăng ký thành công! Vui lòng kiểm tra email.',

            'token' => $token,
            'access_token' => $token,
            'token_type' => 'Bearer',

            'data' => [
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'role_id' => $user->role_id,
                    'is_active' => $user->is_active,
                    'avatar' => $user->avatar,
                ],
                'token' => $token,
                'access_token' => $token,
                'token_type' => 'Bearer',
            ],
        ], 201);
    }

    /** Bước 5: validateNotEmpty(email, password, confirmPassword) (self-call) */
    private function validateNotEmpty(array $fields): bool
    {
        foreach ($fields as $field) {
            if ($field === null || $field === '') {
                return false;
            }
        }
        return true;
    }

    /** Bước 8: validateEmailFormat(email) (self-call) */
    private function validateEmailFormat(string $email): bool
    {
        return filter_var($email, FILTER_VALIDATE_EMAIL) !== false;
    }

    /** Bước 11: validatePasswordStrength(password) (self-call) */
    private function validatePasswordStrength(string $password): bool
    {
        return strlen($password) >= 8
            && preg_match('/[A-Z]/', $password)
            && preg_match('/[a-z]/', $password)
            && preg_match('/[0-9]/', $password)
            && preg_match('/[\W_]/', $password);
    }

    /** Bước 14: validatePasswordMatch(password, confirmPassword) (self-call) */
    private function validatePasswordMatch(string $password, ?string $confirmPassword): bool
    {
        return $password === $confirmPassword;
    }

    /** Bước 21: encryptPassword(password) (self-call) */
    private function encryptPassword(string $password): string
    {
        return User::encryptPassword($password);
    }

    // ==================================================================
    // ::C_DangNhap — Sơ đồ "Đăng nhập" (Trường hợp 1: Email và Mật khẩu)
    // ==================================================================

    /** Bước 5: submitLogin(email, password) */
    public function submitLogin(Request $request): JsonResponse
    {
        $email = $request->input('email');
        $password = $request->input('password');

        // Bước 6: validateNotEmpty(email, password)
        if (!$this->validateNotEmpty([$email, $password])) {
            // Bước 7: Lỗi "Vui lòng điền đầy đủ thông tin"
            return response()->json([
                'success' => false,
                'message' => 'Vui lòng điền đầy đủ thông tin',
            ], 422);
        }

        // Bước 9: validateEmailFormat(email)
        if (!$this->validateEmailFormat($email)) {
            // Bước 10: Lỗi "Email không đúng định dạng"
            return response()->json([
                'success' => false,
                'message' => 'Email không đúng định dạng',
            ], 422);
        }

        // Bước 12: findUserByEmail(email) -> ::E_TaiKhoan
        $user = User::findUserByEmail($email);

        // Bước 13/14: return false -> Lỗi "Tài khoản không tồn tại"
        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'Tài khoản không tồn tại',
            ], 401);
        }

        // Bước 16: verifyPassword(password, hashedPassword) -> ::E_TaiKhoan (self-call của Entity)
        if (!$user->verifyPassword($password)) {
            // Bước 17/18: return false -> Lỗi "Mật khẩu không chính xác"
            return response()->json([
                'success' => false,
                'message' => 'Mật khẩu không chính xác',
            ], 401);
        }

        if (!$user->isActive()) {
            return response()->json([
                'success' => false,
                'message' => 'Tài khoản này đã bị vô hiệu hóa',
            ], 403);
        }

        $token = $user->createSession();

        $user->load(['profile', 'addresses']);

        $defaultAddress = $user->addresses->where('is_default', 1)->first()
            ?? $user->addresses->first();

        $avatar = $user->profile?->avatar_url ?: $user->avatar;

        // Bước 22: Thông báo "Đăng nhập thành công"
        return response()->json([
            'success' => true,
            'message' => 'Đăng nhập thành công',

            'token' => $token,
            'access_token' => $token,
            'token_type' => 'Bearer',

            'data' => [
                'user' => [
                    'id' => $user->id,
                    'name' => $user->profile?->full_name ?: $user->name,
                    'email' => $user->email,
                    'role_id' => (int) $user->role_id,
                    'is_active' => (bool) $user->is_active,

                    'avatar' => $avatar,
                    'full_name' => $user->profile?->full_name,
                    'phone' => $user->profile?->phone,
                    'gender' => $user->profile?->gender,
                    'birth_date' => $user->profile?->birth_date,

                    'address' => $defaultAddress?->address_line,
                    'receiver_name' => $defaultAddress?->receiver_name,
                ],
                'token' => $token,
                'access_token' => $token,
                'token_type' => 'Bearer',
            ],
        ], 200);
    }

    /** ::C_CapNhat — Bước 2: requestAccountPage() (đồng thời phục vụ /auth/me) */
    public function requestAccountPage(Request $request)
    {
        $user = $request->user();

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthenticated',
            ], 401);
        }

        // Bước 3: getUserInfo(userId) -> ::E_TaiKhoan
        $user = User::getUserInfo($user->id);

        $defaultAddress = $user->addresses->where('is_default', 1)->first()
            ?? $user->addresses->first();

        // Bước 6: Hiển thị thông tin tài khoản đã lưu
        return response()->json([
            'success' => true,
            'data' => [
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'avatar' => $user->profile?->avatar_url ?: $user->avatar,
                    'full_name' => $user->profile?->full_name,
                    'phone' => $user->profile?->phone,
                    'gender' => $user->profile?->gender,
                    'birth_date' => $user->profile?->birth_date,
                    'role_id' => (int) $user->role_id,
                    'is_active' => (bool) $user->is_active,
                    'address' => $defaultAddress?->address_line,
                    'receiver_name' => $defaultAddress?->receiver_name,
                ],
            ],
        ]);
    }

    // ==================================================================
    // ::C_DangXuat — Sơ đồ "Đăng xuất"
    // ==================================================================

    /** Bước 4: requestLogout() */
    public function requestLogout(Request $request): JsonResponse
    {
        $user = $request->user();

        // Bước 5: deleteSession(sessionId) -> ::E_TaiKhoan
        $user->deleteSession();

        // Bước 9: Thông báo "Đã đăng xuất"
        return response()->json([
            'success' => true,
            'message' => 'Đã đăng xuất',
        ]);
    }

    public function refreshToken(Request $request): JsonResponse
    {
        $user = $request->user();

        $user->clearToken();
        $token = $user->createSession();

        return response()->json([
            'success' => true,
            'message' => 'Làm mới token thành công',
            'data' => [
                'access_token' => $token,
                'token_type' => 'Bearer',
            ],
        ]);
    }

    // ==================================================================
    // ::C_CapNhat — Sơ đồ "Cập nhật tài khoản"
    // ==================================================================

    /** Bước 8: submitUpdateRequest(newInfo) */
    public function submitUpdateRequest(Request $request)
    {
        $user = $request->user();
        $newInfo = $request->all();

        // Bước 9: validateNotEmpty(newInfo) (self-call)
        if (!$this->validateNotEmpty([$request->name, $request->email])) {
            // Bước 10: Thông báo lỗi "Vui lòng điền đầy đủ thông tin"
            return response()->json([
                'success' => false,
                'message' => 'Vui lòng điền đầy đủ thông tin',
            ], 422);
        }

        // Bước 12: validateInfoFormat(newInfo) (self-call)
        if (!$this->validateInfoFormat($newInfo)) {
            // Bước 13: Thông báo lỗi "Thông tin không hợp lệ"
            return response()->json([
                'success' => false,
                'message' => 'Thông tin không hợp lệ',
            ], 422);
        }

        // Bước 15: checkEmailExists(newEmail, userId) -> ::E_TaiKhoan
        if (User::checkEmailExists($request->email, $user->id)) {
            // Bước 17: Thông báo lỗi "Email đã được sử dụng"
            return response()->json([
                'success' => false,
                'message' => 'Email đã được sử dụng',
            ], 422);
        }

        // Bước 20: updateUserInfo(userId, newInfo) -> ::E_TaiKhoan
        $user->updateUserInfo([
            'name' => $request->name,
            'email' => $request->email,
        ]);

        $profileData = [
            'full_name' => $request->full_name ?? $request->name,
            'phone' => $request->phone,
            'gender' => $request->gender,
            'birth_date' => $request->birth_date,
        ];

        if ($request->has('avatar') && !empty($request->avatar)) {
            $profileData['avatar_url'] = $request->avatar;
            $profileData['avatar_custom'] = true;
        }

        UserProfile::updateOrCreate(
            ['user_id' => $user->id],
            $profileData
        );

        Address::updateOrCreate(
            [
                'user_id' => $user->id,
                'is_default' => 1,
            ],
            [
                'receiver_name' => $request->receiver_name ?? $request->name,
                'phone' => $request->phone,
                'address_line' => $request->address,
                'is_default' => 1,
            ]
        );

        $user->load(['profile', 'addresses']);

        $defaultAddress = $user->addresses->where('is_default', 1)->first()
            ?? $user->addresses->first();

        // Bước 22: Thông báo "Cập nhật thành công"
        return response()->json([
            'success' => true,
            'message' => 'Cập nhật thành công',
            'data' => [
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'avatar' => $user->profile?->avatar_url ?: $user->avatar,
                    'full_name' => $user->profile?->full_name,
                    'phone' => $user->profile?->phone,
                    'gender' => $user->profile?->gender,
                    'birth_date' => $user->profile?->birth_date,

                    'address' => $defaultAddress?->address_line,
                    'receiver_name' => $defaultAddress?->receiver_name,
                ],
            ],
        ]);
    }

    /** Bước 12: validateInfoFormat(newInfo) (self-call) */
    private function validateInfoFormat(array $newInfo): bool
    {
        if (!empty($newInfo['email']) && !$this->validateEmailFormat($newInfo['email'])) {
            return false;
        }
        if (!empty($newInfo['phone']) && !preg_match('/^[0-9+\s()-]{8,20}$/', $newInfo['phone'])) {
            return false;
        }
        if (!empty($newInfo['gender']) && !in_array($newInfo['gender'], ['male', 'female', 'other'], true)) {
            return false;
        }
        if (!empty($newInfo['birth_date']) && strtotime($newInfo['birth_date']) === false) {
            return false;
        }
        return true;
    }

    // ==================================================================
    // ::C_DoiMatKhau — Sơ đồ "Đổi mật khẩu"
    // ==================================================================

    /** Bước 5: submitChangePassword(oldPwd, newPwd, confirmPwd) */
    public function submitChangePassword(Request $request)
    {
        $user = $request->user();
        $oldPwd = $request->input('current_password');
        $newPwd = $request->input('password');
        $confirmPwd = $request->input('password_confirmation');

        // Bước 6: validateNotEmpty(oldPwd, newPwd, confirmPwd) (self-call)
        if (!$this->validateNotEmpty([$oldPwd, $newPwd, $confirmPwd])) {
            // Bước 7: Thông báo lỗi "Vui lòng điền đầy đủ thông tin"
            return response()->json([
                'success' => false,
                'message' => 'Vui lòng điền đầy đủ thông tin',
            ], 422);
        }

        // Bước 9: validatePasswordMatch(newPwd, confirmPwd) (self-call)
        if (!$this->validatePasswordMatch($newPwd, $confirmPwd)) {
            // Bước 10: Thông báo lỗi "Xác nhận mật khẩu không khớp"
            return response()->json([
                'success' => false,
                'message' => 'Xác nhận mật khẩu không khớp',
            ], 422);
        }

        // Bước 12: verifyOldPassword(username, oldPwd) -> ::E_TaiKhoan
        if (!$user->verifyOldPassword($oldPwd)) {
            // Bước 14: Thông báo lỗi "Mật khẩu cũ không chính xác"
            return response()->json([
                'success' => false,
                'message' => 'Mật khẩu cũ không chính xác',
            ], 400);
        }

        // Bước 16: validateNewPassword(newPwd) (self-call)
        if (!$this->validateNewPassword($newPwd)) {
            // Bước 17: Thông báo lỗi "Mật khẩu mới không hợp lệ"
            return response()->json([
                'success' => false,
                'message' => 'Mật khẩu mới không hợp lệ',
            ], 422);
        }

        // Bước 19: updatePassword(username, newPwd) -> ::E_TaiKhoan
        $user->updatePassword($newPwd);

        // Bước 23: invalidateAllSessions(username) -> ::E_TaiKhoan
        $user->invalidateAllSessions();

        // Bước 21/25: Thông báo "Thay đổi thành công" + Hủy session
        return response()->json([
            'success' => true,
            'message' => 'Đổi mật khẩu thành công',
        ]);
    }

    /** Bước 16: validateNewPassword(newPwd) (self-call) */
    private function validateNewPassword(string $newPwd): bool
    {
        return $this->validatePasswordStrength($newPwd);
    }

    public function uploadAvatar(Request $request)
    {
        $request->validate([
            'avatar' => 'required|image|mimes:jpg,jpeg,png,webp|max:2048'
        ]);

        $user = $request->user();

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'User not authenticated'
            ], 401);
        }

        $path = $request->file('avatar')->store('avatars', 'public');
        $avatarUrl = asset('storage/' . $path);

        $profile = UserProfile::firstOrNew([
            'user_id' => $user->id
        ]);

        $profile->avatar_url = $avatarUrl;
        $profile->avatar_custom = 1;

        if (!$profile->full_name) {
            $profile->full_name = $user->name;
        }

        $profile->save();

        return response()->json([
            'success' => true,
            'avatar_url' => $avatarUrl,
            'avatar_custom' => $profile->avatar_custom,
        ]);
    }
}
